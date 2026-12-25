import { CORE_SCHEMA, load, mergeTag, realMapTag, YAMLException } from 'js-yaml';

export const MAX_SERVICES = 200;
// YAML aliases let a tiny file describe a huge number of links, so the file
// size limit is not enough. Ranking a very large graph would block the server.
export const MAX_LINKS = 1000;
const MAX_PROBLEMS = 20; // enough to be useful without a huge response
const VALID_NAME = /^[a-zA-Z0-9._-]{1,100}$/;

// realMapTag: load YAML mappings as Map, so a service can safely be called
//             "constructor" or "__proto__".
// mergeTag:   support "<<: *shared", which is common in Compose files.
const SCHEMA = CORE_SCHEMA.withTags(realMapTag, mergeTag);

// `problems` is a list of messages that are safe to show to the user.
export class ComposeError extends Error {
  constructor(message, problems = []) {
    super(message);
    this.problems = problems;
  }
}

function loadYaml(text) {
  try {
    return load(text, { schema: SCHEMA });
  } catch (error) {
    if (!(error instanceof YAMLException)) throw error;

    // error.mark.line counts from 0, but editors count from 1.
    const place = error.mark ? `Line ${error.mark.line + 1}: ` : '';
    throw new ComposeError('This is not valid YAML', [place + error.reason]);
  }
}

/**
 * Reads one depends_on value. Returns [{ target, type }], or null if the
 * value has the wrong shape.
 *
 *   List form:  [db, cache]                         -> always hard
 *   Map form:   { db: { required: false }, cache }  -> required: false is soft
 */
function readDependsOn(dependsOn) {
  if (dependsOn === undefined || dependsOn === null) return [];

  if (Array.isArray(dependsOn)) {
    return dependsOn.map((name) => ({ target: String(name), type: 'hard' }));
  }

  if (dependsOn instanceof Map) {
    return [...dependsOn].map(([name, options]) => {
      const isSoft = options instanceof Map && options.get('required') === false;
      return { target: String(name), type: isSoft ? 'soft' : 'hard' };
    });
  }

  return null;
}

/**
 * Turns docker-compose text into services and links.
 *
 * @returns {{ services: string[], dependencies: { source, target, type }[] }}
 *   Services are identified by name here, because they have no ids yet.
 * @throws {ComposeError}
 */
export function parseCompose(text) {
  const document = loadYaml(text);
  const serviceMap = document instanceof Map ? document.get('services') : undefined;

  if (!(serviceMap instanceof Map) || serviceMap.size === 0) {
    throw new ComposeError('The file needs a "services" section with at least one service');
  }
  if (serviceMap.size > MAX_SERVICES) {
    throw new ComposeError(`The file has ${serviceMap.size} services. The limit is ${MAX_SERVICES}`);
  }

  const services = [...serviceMap.keys()].map(String);
  const knownNames = new Set(services);
  const dependencies = [];
  const problems = [];

  for (const [key, config] of serviceMap) {
    const source = String(key);

    if (!VALID_NAME.test(source)) {
      problems.push(`"${source}" is not a valid service name`);
    }

    const links = readDependsOn(config instanceof Map ? config.get('depends_on') : undefined);
    if (links === null) {
      problems.push(`"${source}": depends_on must be a list or a map`);
      continue;
    }

    const seenTargets = new Set();
    for (const { target, type } of links) {
      if (!knownNames.has(target)) {
        problems.push(`"${source}" depends on "${target}", which is not in this file`);
      } else if (target === source) {
        problems.push(`"${source}" depends on itself`);
      } else if (seenTargets.has(target)) {
        problems.push(`"${source}" lists "${target}" more than once`);
      } else {
        dependencies.push({ source, target, type });
      }
      seenTargets.add(target);

      if (problems.length >= MAX_PROBLEMS) break;
    }

    if (problems.length >= MAX_PROBLEMS) break;
    if (dependencies.length > MAX_LINKS) {
      throw new ComposeError(`The file has too many depends_on links. The limit is ${MAX_LINKS}`);
    }
  }

  if (problems.length > 0) {
    throw new ComposeError('The file has problems that must be fixed first', problems);
  }
  return { services, dependencies };
}
