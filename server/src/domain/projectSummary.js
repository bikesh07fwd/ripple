// The prompt for the AI summary, and the clean-up of its answer. No network here.
//
// The AI never calculates what fails: the impact engine does that, and the AI only
// explains it. So the numbers on the page are always right.
import { simulateOutage } from './impactEngine.js';

const MAX_OUTAGES = 4; // the worst ones are enough for a summary
const MAX_NAMES = 8; // in one list of the prompt
const MAX_ITEMS = 3; // risks or improvements

// Every word here and in the answer costs money, so both are short.
export const SUMMARY_INSTRUCTIONS = `Review a software project's service map for its developer. Reply with JSON only:
{"overview":"","risks":[{"service":"","problem":""}],"improvements":[{"title":"","detail":""}]}
overview: what the system does and its weakest point, max 35 words.
risks: max 3 from the outages, worst first. problem: what users notice and why, max 20 words.
improvements: 3, each for a different problem, the first one for the worst risk. For example failover for a shared database, a cache or timeout that makes a hard link soft, a queue, a second provider. title: an instruction of 4 to 8 words, like "Add failover for postgres". detail: how to do it here, max 25 words.
Rules: use only the given services and exact names. hard = stops without it, soft = works but worse. If a hard link looks wrong or a part seems missing, make that an improvement. The map does not show existing copies, caches or fallbacks, so do not call them missing. Never weaken a login, payment or security check. No counts. Simple English.`;

function listNames(names) {
  const shown = names.slice(0, MAX_NAMES).join(', ');
  return names.length > MAX_NAMES ? `${shown} +${names.length - MAX_NAMES} more` : shown;
}

/**
 * `ranking` comes from rankServices(). Owners are not sent to the AI, because
 * they can be names of people.
 */
export function buildSummaryPrompt({ projectName, services, dependencies, ranking }) {
  // Always in the same order, so the same project gives the same prompt.
  const sorted = [...services].sort((a, b) => a.name.localeCompare(b.name));
  const namesWhere = (test) => sorted.filter(test).map(({ name }) => name);
  const list = (label, names) => (names.length > 0 ? ` ${label}: ${names.join(', ')}.` : '');

  // Services that need nothing are not listed here: they are in the list of
  // the services that need them.
  const lines = [`Project: ${projectName}`, 'Needs:'];
  const linked = new Set(dependencies.flatMap(({ source, target }) => [source, target]));
  for (const { id, name } of sorted) {
    const needs = (type) =>
      namesWhere((other) =>
        dependencies.some((link) => link.source === id && link.target === other.id && link.type === type),
      );
    const line = list('hard', needs('hard')) + list('soft', needs('soft'));
    if (line) lines.push(`${name} -${line}`);
  }

  const alone = namesWhere(({ id }) => !linked.has(id));
  if (alone.length > 0) lines.push(`Not linked: ${alone.join(', ')}`);
  const important = namesWhere(({ criticality }) => criticality === 'high');
  if (important.length > 0) lines.push(`High criticality: ${important.join(', ')}`);

  // Services that break exactly the same others share one line.
  const outages = new Map(); // effect -> names of the services that cause it
  for (const { serviceId, name, down, degraded } of ranking) {
    if (down + degraded === 0) continue;
    const results = simulateOutage({ services, dependencies, failedServiceId: serviceId });
    const withStatus = (status) =>
      listNames(namesWhere(({ id }) => id !== serviceId && results[id].status === status));
    const effect = [
      down > 0 && `down: ${withStatus('down')}`,
      degraded > 0 && `degraded: ${withStatus('degraded')}`,
    ].filter(Boolean).join('; ');
    outages.set(effect, [...(outages.get(effect) ?? []), name]);
  }
  lines.push(outages.size > 0 ? 'Outages, worst first:' : 'No outage affects another service.');
  for (const [effect, names] of [...outages].slice(0, MAX_OUTAGES)) {
    lines.push(`${listNames(names)} -> ${effect}`);
  }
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
      .map(({ title, detail }) => ({ title: toText(title, 120), detail: toText(detail, 500) }))
      .filter(({ title }) => title)
      .slice(0, MAX_ITEMS),
  };
}
