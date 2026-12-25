// Turns the files of a project into a short summary for the AI. It has names
// only: no code, and no values of environment variables.

const COMPOSE = /^(docker-)?compose\.ya?ml$/;
const MANIFEST = /^(package\.json|requirements\.txt|pyproject\.toml|go\.mod|pom\.xml|build\.gradle|Gemfile|composer\.json|Cargo\.toml)$/;

// process.env.NAME, import.meta.env.NAME, os.getenv("NAME"), ENV["NAME"] and similar
const ENV_IN_CODE =
  /(?:process\.env|import\.meta\.env)\.([A-Z][A-Z0-9_]+)|(?:[gG]etenv|environ|ENV|\benv)(?:\.get|\.fetch)?\s*[([]\s*['"]([A-Z][A-Z0-9_]+)/g;
// A line that is only a comment. Comments often have example addresses.
const COMMENT_LINE = /^\s*(\/\/|\/?\*|#).*$/gm;
const ENV_IN_EXAMPLE = /^\s*([A-Z][A-Z0-9_]*)\s*=/gm;
// The kind of address and its host: "https://api.stripe.com/v1", "redis://localhost"
const ADDRESS = /\b([a-z][a-z0-9+]*):\/\/(?:[^\s"'`/@]*@)?([a-z0-9.-]*)/gi;
// IP addresses, documentation, fonts and script downloads
const NOT_USEFUL =
  /^[\d.]+$|^fonts\.|(^|\.)(localhost|w3\.org|example\.(com|org)|github\.com|npmjs\.com|jsdelivr\.net|unpkg\.com)$/;

const MAX_PER_LIST = 60;
const MAX_CHARACTERS = 15_000; // the server allows 16,000

function getLibraries({ name, text }) {
  if (name === 'package.json' || name === 'composer.json') {
    try {
      const { dependencies, require: phpLibraries } = JSON.parse(text);
      return Object.keys(dependencies ?? phpLibraries ?? {});
    } catch {
      return []; // a broken file gives no clues
    }
  }
  // Other formats: every word that is not a comment, a version or an XML tag.
  const words = text.replace(/(#|\/\/ ).*|<[^>]*>/g, ' ').match(/[a-z@][\w./@-]{2,}/gi) ?? [];
  return words.map((word) => word.toLowerCase());
}

function getHosts(text) {
  return [...text.matchAll(ADDRESS)].flatMap(([, kind, host]) => {
    // For "postgresql+asyncpg://..." the kind is the clue, and the host may be private.
    if (!/^https?$/i.test(kind)) return [`${kind.toLowerCase()}://`];
    // The last 3 parts are enough: "my-account.openai.azure.com" becomes "openai.azure.com"
    const short = host.toLowerCase().split('.').slice(-3).join('.');
    return short.includes('.') && !NOT_USEFUL.test(short) ? [short] : [];
  });
}

const unique = (list) => [...new Set(list)].slice(0, MAX_PER_LIST).map((text) => text.slice(0, 100));

/**
 * @param {string} project the name of the picked folder
 * @param {{ folder: string, name: string, text: string }[]} files
 * @returns {{ project: string, parts: { path, libraries, env, hosts }[] } | null}
 *   One part for each folder that has a list of libraries.
 */
export function collectClues(project, files) {
  const folders = [...new Set(files.filter(({ name }) => MANIFEST.test(name)).map(({ folder }) => folder))];
  if (files.length > 0 && !folders.includes('')) folders.push('');
  folders.sort((a, b) => b.length - a.length); // the deepest folder first, for find() below

  const partByFolder = new Map(
    folders.map((path) => [path, { path, libraries: [], env: [], hosts: [] }]),
  );

  for (const file of files) {
    if (COMPOSE.test(file.name)) continue;
    // A file belongs to the closest folder above it that has a list of libraries.
    const owner = folders.find((path) => path === '' || `${file.folder}/`.startsWith(`${path}/`));
    const part = partByFolder.get(owner);

    if (MANIFEST.test(file.name)) {
      part.libraries.push(...getLibraries(file));
    } else {
      const text = file.text.replace(COMMENT_LINE, '');
      const pattern = file.name === '.env.example' ? ENV_IN_EXAMPLE : ENV_IN_CODE;
      part.env.push(...[...text.matchAll(pattern)].map((match) => match[1] ?? match[2]));
      part.hosts.push(...getHosts(text));
    }
  }

  const parts = [...partByFolder.values()]
    .reverse()
    .map(({ path, libraries, env, hosts }) => ({
      path,
      libraries: unique(libraries),
      env: unique(env),
      hosts: unique(hosts),
    }))
    .filter(({ libraries, env, hosts }) => libraries.length + env.length + hosts.length > 0)
    .slice(0, 40);

  // A very large project: leave out the deepest folders until it fits.
  while (JSON.stringify(parts).length > MAX_CHARACTERS) parts.pop();
  return parts.length > 0 ? { project: project.slice(0, 100), parts } : null;
}
