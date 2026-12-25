import { describe, expect, it } from 'vitest';
import { parseCompose } from '../../server/src/domain/composeParser.js';
import { detectServices } from '../src/utils/detectServices.js';

const file = (path, content) => ({
  folder: path.split('/').slice(0, -1).join('/'),
  name: path.split('/').at(-1),
  text: typeof content === 'string' ? content : JSON.stringify(content),
});
const nodeApp = (path, libraries, scripts = {}) =>
  file(`${path}package.json`, {
    scripts,
    dependencies: Object.fromEntries(libraries.map((name) => [name, '1.0.0'])),
  });

// Reads the guess with the server's real parser, so we know that it can be imported.
function detect(...files) {
  const { services, dependencies } = parseCompose(detectServices('My Shop', files).yaml);
  return {
    services,
    links: dependencies.map(({ source, target, type }) => `${source} > ${target} (${type})`),
  };
}

describe('detectServices', () => {
  it('finds a React client, an Express server and its database', () => {
    expect(detect(nodeApp('client/', ['react']), nodeApp('server/', ['express', 'mongoose', 'ioredis']))).toEqual({
      services: ['client', 'server', 'mongodb', 'redis'],
      links: ['client > server (hard)', 'server > mongodb (hard)', 'server > redis (soft)'],
    });
  });

  it('reads Python libraries, but not the comments', () => {
    const requirements = '# we do not use redis\nfastapi==0.115.0\nasyncpg==0.29.0  # not mysql\nfeedparser>=6\n';
    expect(detect(file('backend/requirements.txt', requirements))).toEqual({
      services: ['backend', 'postgres', 'rss-feed'],
      links: ['backend > postgres (hard)', 'backend > rss-feed (soft)'],
    });
  });

  it('finds a database from its address in .env.example', () => {
    const env = file('api/.env.example', 'DATABASE_URL=postgresql+asyncpg://user@host/db\n# redis://old\n');
    expect(detect(nodeApp('api/', ['express']), env).links).toEqual(['api > postgres (hard)']);
  });

  it('ignores a root that only starts the apps inside it, and shared code', () => {
    const root = nodeApp('', ['concurrently'], { dev: 'concurrently ...' });
    const shared = nodeApp('packages/utils/', ['lodash']);
    const worker = nodeApp('worker/', ['amqplib'], { start: 'node index.js' });
    expect(detect(root, shared, worker).services).toEqual(['worker', 'rabbitmq']);
  });

  it('uses the project name for an app in the root, and makes names valid', () => {
    expect(detect(nodeApp('', ['express'])).services).toEqual(['My-Shop']);
  });

  it('gives apps different names when folders share a name with something else', () => {
    const files = [nodeApp('a/web/', ['vue']), nodeApp('b/web/', ['vue']), nodeApp('redis/', ['express', 'redis'])];
    expect(detect(...files).services).toEqual(['web', 'b-web', 'redis-2', 'redis']);
  });

  it('does not guess which API a user interface uses when there are several', () => {
    const files = [nodeApp('web/', ['react']), nodeApp('users/', ['express']), nodeApp('orders/', ['express'])];
    expect(detect(...files).links).toEqual([]);
    expect(detectServices('Shop', files).message).toMatch(/2 APIs/);
  });

  it('prefers a compose file with links, but not one that only starts a database', () => {
    const app = nodeApp('', ['express']);
    const full = file('docker-compose.yml', 'services:\n  api:\n    depends_on: [db]\n  db: {}\n');
    const databaseOnly = file('docker-compose.yml', 'services:\n  mongo:\n    image: mongo:8\n');

    expect(detect(app, full).services).toEqual(['api', 'db']);
    expect(detect(app, databaseOnly).services).toEqual(['My-Shop']);
  });

  it('returns null when there is nothing to find, or package.json is broken', () => {
    expect(detectServices('Photos', [])).toBeNull();
    expect(detectServices('Broken', [file('package.json', '{ oops')])).toBeNull();
  });
});
