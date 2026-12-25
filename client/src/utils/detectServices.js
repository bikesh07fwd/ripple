// Guesses the services of a project from its files. The result is docker-compose
// text, so the user can correct it and the normal import can check and save it.

// If an app uses one of these libraries, or an address such as "redis://" in
// .env.example, it depends on the service. Databases are guessed as hard links.
const BACKING_SERVICES = [
  { name: 'mongodb', type: 'hard', clues: ['mongodb', 'mongoose', 'pymongo', 'motor', 'mongoengine'] },
  {
    name: 'postgres',
    type: 'hard',
    clues: ['postgres', 'postgresql', 'pg', 'asyncpg', 'psycopg', 'psycopg2', 'psycopg2-binary'],
  },
  { name: 'mysql', type: 'hard', clues: ['mysql', 'mysql2', 'pymysql', 'mysqlclient'] },
  { name: 'redis', type: 'soft', clues: ['redis', 'rediss', 'ioredis'] },
  { name: 'rabbitmq', type: 'soft', clues: ['amqp', 'amqps', 'amqplib', 'pika'] },
  { name: 'kafka', type: 'soft', clues: ['kafkajs', 'kafka-python', 'confluent-kafka'] },
  { name: 'stripe', type: 'soft', clues: ['stripe'] },
  { name: 'email', type: 'soft', clues: ['nodemailer', 'resend', '@sendgrid/mail', 'sendgrid'] },
  { name: 'rss-feed', type: 'soft', clues: ['feedparser', 'rss-parser'] },
];

const API_LIBRARIES = ['express', 'fastify', 'koa', 'hono', '@nestjs/core', 'fastapi', 'flask', 'django'];
const UI_LIBRARIES = ['react', 'vue', 'svelte', 'preact', '@angular/core', 'next', 'nuxt'];

const isCompose = (file) => /^(docker-)?compose\.ya?ml$/.test(file.name);
const hasAny = (clues, wanted) => wanted.some((name) => clues.has(name));

function readPackageJson(text) {
  try {
    return JSON.parse(text) ?? {};
  } catch {
    return {}; // a broken file gives no clues
  }
}

// Returns the library names (or address types) that a file mentions.
function findClues({ name, text }) {
  if (name === 'package.json') return Object.keys(readPackageJson(text).dependencies ?? {});

  const withoutComments = text.replace(/#.*/g, '').toLowerCase();
  if (name === '.env.example') {
    // "postgresql+asyncpg://..." gives "postgresql"
    return [...withoutComments.matchAll(/([a-z]+)(\+[a-z0-9]+)?:\/\//g)].map((match) => match[1]);
  }
  // requirements.txt and pyproject.toml: every word, so "redis==5.0" gives "redis"
  return withoutComments.match(/[a-z0-9_-]+/g) ?? [];
}

// An app is a folder that has a list of libraries. Returns [{ folder, file, clues }].
function findApps(files) {
  const manifests = files.filter(({ name }) => name !== '.env.example' && !isCompose({ name }));
  const folders = [...new Set(manifests.map((file) => file.folder))].sort();

  return folders.flatMap((folder) => {
    const inFolder = files.filter((file) => file.folder === folder && !isCompose(file));
    const clues = new Set(inFolder.flatMap(findClues));
    const manifest = manifests.find((file) => file.folder === folder);
    const app = { folder, file: folder ? `${folder}/${manifest.name}` : manifest.name, clues };

    const isPython = inFolder.some(({ name }) => /\.(txt|toml)$/.test(name));
    if (isPython || hasAny(clues, [...API_LIBRARIES, ...UI_LIBRARIES])) return [app];

    // Other package.json files may be shared code, or a root that only starts the
    // apps inside it. Count one only if it can be started and has no apps inside.
    const { scripts = {} } = readPackageJson(manifest.text);
    const canStart = Boolean(scripts.start || scripts.dev);
    const hasInner = folders.some((other) => other !== folder && other.startsWith(folder && `${folder}/`));
    return canStart && !hasInner ? [app] : [];
  });
}

// Uses the folder name. If it is taken, uses the full path, then adds a number.
function chooseName(folder, projectName, usedNames) {
  const clean = (text) => text.replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 90);
  const path = clean(folder || projectName);
  let name = clean((folder || projectName).split('/').at(-1));
  if (usedNames.has(name)) name = path;
  for (let i = 2; usedNames.has(name); i += 1) name = `${path}-${i}`;
  usedNames.add(name);
  return name;
}

function toYaml(services) {
  const lines = ['services:'];
  for (const { name, comment, links } of services) {
    lines.push(`  ${name}: # ${comment}`);
    if (links.length > 0) lines.push('    depends_on:');
    for (const { target, type } of links) {
      lines.push(`      ${target}:`, `        required: ${type === 'hard'}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

/**
 * @param {string} projectName the name of the picked folder
 * @param {{ folder: string, name: string, text: string }[]} files
 * @returns {{ yaml: string, message: string } | null} null if nothing was found
 */
export function detectServices(projectName, files) {
  // A compose file with links is better than a guess. One without links often
  // only starts a database for development, so it does not describe the project.
  const compose = files
    .filter((file) => isCompose(file) && /^\s*depends_on:/m.test(file.text))
    .sort((a, b) => a.folder.length - b.folder.length)[0];
  if (compose) {
    const path = compose.folder ? `${compose.folder}/${compose.name}` : compose.name;
    return { yaml: compose.text, message: `Found ${path} and used it as it is.` };
  }

  const usedNames = new Set(BACKING_SERVICES.map(({ name }) => name));
  const apps = findApps(files).map((app) => ({
    ...app,
    name: chooseName(app.folder, projectName, usedNames),
    isApi: hasAny(app.clues, API_LIBRARIES),
    links: BACKING_SERVICES.filter(({ clues }) => hasAny(app.clues, clues)).map(({ name, type }) => ({
      target: name,
      type,
    })),
  }));
  if (apps.length === 0) return null;

  // A user interface needs its API. With several APIs we cannot know which one.
  const apis = apps.filter((app) => app.isApi);
  const interfaces = apps.filter((app) => !app.isApi && hasAny(app.clues, UI_LIBRARIES));
  if (apis.length === 1) {
    interfaces.forEach((app) => app.links.push({ target: apis[0].name, type: 'hard' }));
  }

  const backing = BACKING_SERVICES.filter(({ name }) =>
    apps.some((app) => app.links.some((link) => link.target === name)),
  );
  const services = [
    ...apps.map(({ name, file, links }) => ({ name, comment: `from ${file}`, links })),
    ...backing.map(({ name }) => ({ name, comment: 'guessed from a library or address', links: [] })),
  ];

  let message = `Guessed ${services.length} services from the libraries in your project. Check the links before you save.`;
  if (apis.length > 1 && interfaces.length > 0) {
    message += ` There are ${apis.length} APIs, so add the links from your user interface yourself.`;
  }
  return { yaml: toYaml(services), message };
}
