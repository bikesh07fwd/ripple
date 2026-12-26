// The prompt for the AI summary, and the clean-up of its answer. No network here.
//
// The AI never calculates what fails: the impact engine does that, and the AI only
// explains it. So the numbers on the page are always right.
import { simulateOutage } from './impactEngine.js';

const MAX_OUTAGES = 6; // the worst ones are enough for a summary
const MAX_NAMES = 12; // in one line of the prompt
const MAX_ITEMS = 5; // risks or improvements

export const SUMMARY_INSTRUCTIONS = `You review the service map of a software project for its developer.
You get its services, their links, and the exact result of simulated outages.

Reply with JSON only, in this shape:
{"overview":"...","risks":[{"service":"postgres","problem":"..."}],"improvements":[{"title":"...","detail":"...","services":["postgres"]}]}

- overview: 2 or 3 sentences. What the system seems to do, how it is built, and its weakest point.
- risks: the 2 to 4 most serious services, worst first, only from the simulated outages. "problem" is 1 or 2 sentences: what users would notice and why it spreads. Use fewer if few outages affect others.
- improvements: 2 to 4 changes, the most useful first. Each one solves a different problem. Leave out weak ideas. "title" is a short instruction. "detail" is 1 or 2 sentences: how to do it for these services, and which outage it makes smaller. "services" lists the names it is about.

Rules:
- Use only the services, links and outages below, with exactly the same names. Do not guess the names of teams or products that are not there.
- Before you call a link hard or soft, check its type in the list.
- The map does not show copies, caches or fallbacks that may already exist. Do not say that they are missing.
- "hard" means the source stops without the target. "soft" means it still works, but worse.
- Good improvements fit the map: a backup copy or automatic failover for a shared database, a cache or timeout with a fallback that turns a hard link into a soft one, a queue between two services, a second provider for an outside product. For an outside product, the developer controls only their own side.
- Never suggest to skip or weaken a login, payment or security check during an outage.
- The map can be incomplete or a link can have the wrong type. If one looks wrong or a part seems to be missing, say so as an improvement.
- Do not write how many services are affected. The page shows the numbers.
- Write simple, direct English for a developer. No introduction, no praise, no markdown.`;

function listNames(names) {
  if (names.length === 0) return 'none';
  const shown = names.slice(0, MAX_NAMES).join(', ');
  return names.length > MAX_NAMES ? `${shown} and ${names.length - MAX_NAMES} more` : shown;
}

/**
 * `ranking` comes from rankServices(). Owners are not sent to the AI, because
 * they can be names of people.
 */
export function buildSummaryPrompt({ projectName, services, dependencies, ranking }) {
  // Always in the same order, so the same project gives the same prompt.
  const sorted = [...services].sort((a, b) => a.name.localeCompare(b.name));
  const targetsOf = (id, linkType) => {
    const targets = new Set(
      dependencies.filter(({ source, type }) => source === id && type === linkType).map(({ target }) => target),
    );
    return sorted.filter((service) => targets.has(service.id)).map(({ name }) => name);
  };

  const lines = [`Project: ${projectName}`, '', 'Services and what they depend on:'];
  for (const { id, name, criticality } of sorted) {
    const hard = targetsOf(id, 'hard');
    const soft = targetsOf(id, 'soft');
    const links = [
      hard.length > 0 && `hard: ${hard.join(', ')}`,
      soft.length > 0 && `soft: ${soft.join(', ')}`,
    ].filter(Boolean);
    lines.push(`- ${name} (${criticality} criticality) ${links.join('; ') || 'depends on nothing'}`);
  }

  lines.push('', 'Simulated outages, worst first:');
  const outages = ranking.filter(({ down, degraded }) => down + degraded > 0).slice(0, MAX_OUTAGES);
  for (const { serviceId, name } of outages) {
    const results = simulateOutage({ services, dependencies, failedServiceId: serviceId });
    const withStatus = (status) =>
      sorted
        .filter(({ id }) => id !== serviceId && results[id].status === status)
        .map((service) => service.name);
    lines.push(`- ${name} fails. Down: ${listNames(withStatus('down'))}. Degraded: ${listNames(withStatus('degraded'))}.`);
  }
  if (outages.length === 0) lines.push('- No outage affects another service.');
  return lines.join('\n');
}

const toText = (text, maxLength) => text.replace(/\s+/g, ' ').trim().slice(0, maxLength);

// Leaves out services that the AI made up, and anything that is empty.
export function cleanSummary(answer, serviceNames) {
  const known = new Set(serviceNames);
  const seen = new Set();

  return {
    overview: toText(answer.overview, 800),
    risks: answer.risks
      .filter(({ service }) => known.has(service) && !seen.has(service) && seen.add(service))
      .map(({ service, problem }) => ({ service, problem: toText(problem, 500) }))
      .slice(0, MAX_ITEMS),
    improvements: answer.improvements
      .map(({ title, detail, services }) => ({
        title: toText(title, 120),
        detail: toText(detail, 500),
        services: [...new Set(services)].filter((name) => known.has(name)),
      }))
      .filter(({ title }) => title)
      .slice(0, MAX_ITEMS),
  };
}
