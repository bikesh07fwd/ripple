// The prompt for the AI, and the clean-up of its answer. No network here.

// This part is the same for every scan, so the provider can cache it (cheaper).
export const INSTRUCTIONS = `You map the services of a software project, so that a tool can simulate outages.
You get clues from its files: folders, libraries, environment variable names and web hosts.

Reply with JSON only, in this shape:
{"services":[{"name":"web","why":"vue"},{"name":"api","why":"express"},{"name":"auth0","why":"@auth0/auth0-vue"}],"dependencies":[{"source":"web","target":"api","type":"hard","why":"VITE_API_URL"},{"source":"web","target":"auth0","type":"hard","why":"login library"}]}

What is a service:
- An app of this project that runs by itself: website, API, worker.
- A database, cache or queue it uses.
- An outside service it calls: AI, payments, email, login, maps, storage, data feeds.
What is not a service: libraries that only run inside an app, build and test tools, shared code, a root folder that only starts other apps, CDNs, documentation links, secrets such as JWT_SECRET, and the address where the project itself is hosted.

Rules:
- "source" depends on "target". Use "hard" if the source cannot do its main job without the target, and "soft" if it still works but worse. A main database is usually hard. Cache, email, analytics and data feeds are usually soft. If an app supports 3 or more products for the same job, such as several AI providers, each of them is soft.
- A website depends on its API, not on the API's database.
- Check every library, variable and host. A library or key for a login, AI, payment or other online product means that product is a service.
- Include something only if a clue shows it. Never invent.
- Several clues can mean one service. List it once, under the name of the real product.
- Names are short, lowercase, with hyphens: "postgres", "azure-speech". Name an app after its folder, or after the project if the folder is (root).
- Services that are already on the map keep exactly the same name. A website may link to an existing API. Do not link it to what that API uses.
- "why" names the clue in at most 6 words.`;

export function buildPrompt({ project, parts }, existingNames) {
  const lines = [`Project: ${project}`];
  if (existingNames.length > 0) lines.push(`Already on the map: ${existingNames.join(', ')}`);

  for (const { path, libraries, env, hosts } of parts) {
    lines.push('', `Folder: ${path || '(root)'}`);
    if (libraries.length > 0) lines.push(`Libraries: ${libraries.join(', ')}`);
    if (env.length > 0) lines.push(`Environment variables: ${env.join(', ')}`);
    if (hosts.length > 0) lines.push(`Hosts: ${hosts.join(', ')}`);
  }
  return lines.join('\n');
}

const toName = (text) =>
  text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
const toReason = (text) => text.replace(/\s+/g, ' ').trim().slice(0, 80);

/**
 * The AI can make mistakes, so we never use its answer directly. This makes the
 * names valid and leaves out anything that an import would reject.
 */
export function cleanAnswer(answer, existingNames) {
  const existingByName = new Map(existingNames.map((name) => [toName(name), name]));
  const fixName = (text) => existingByName.get(toName(text)) ?? toName(text);

  const services = new Map(); // name -> why
  for (const { name, why } of answer.services) {
    const fixed = fixName(name);
    if (fixed && !services.has(fixed)) services.set(fixed, toReason(why));
  }

  const dependencies = new Map(); // "source>target" -> link
  for (const link of answer.dependencies) {
    const source = fixName(link.source);
    const target = fixName(link.target);
    const isKnown = [source, target].every((name) => services.has(name) || existingNames.includes(name));
    const pair = `${source}>${target}`;
    if (!isKnown || source === target || dependencies.has(pair)) continue;

    dependencies.set(pair, { source, target, type: link.type, why: toReason(link.why) });
    // An import file must list both ends of a link.
    for (const name of [source, target]) {
      if (!services.has(name)) services.set(name, 'already in this project');
    }
  }

  return {
    services: [...services].map(([name, why]) => ({ name, why })),
    dependencies: [...dependencies.values()],
  };
}
