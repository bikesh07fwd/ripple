import { describe, expect, it } from 'vitest';
import { ComposeError, parseCompose } from '../../src/domain/composeParser.js';

// Returns the error, so a test can check its message and problems.
function getError(yaml) {
  try {
    parseCompose(yaml);
  } catch (error) {
    expect(error).toBeInstanceOf(ComposeError);
    return error;
  }
  throw new Error('Expected parseCompose to fail');
}

describe('parseCompose', () => {
  it('reads the list form of depends_on as hard links', () => {
    const result = parseCompose(`
services:
  web:
    image: nginx
    depends_on:
      - api
      - cache
  api:
    image: node
  cache:
    image: redis
`);

    expect(result).toEqual({
      services: ['web', 'api', 'cache'],
      dependencies: [
        { source: 'web', target: 'api', type: 'hard' },
        { source: 'web', target: 'cache', type: 'hard' },
      ],
    });
  });

  it('reads the map form, where only "required: false" is soft', () => {
    const result = parseCompose(`
services:
  api:
    depends_on:
      db:
        condition: service_healthy
      queue:
        condition: service_started
        required: true
      cache:
        condition: service_started
        required: false
      mail:
  db: {}
  queue: {}
  cache: {}
  mail: {}
`);

    expect(result.dependencies).toEqual([
      { source: 'api', target: 'db', type: 'hard' },
      { source: 'api', target: 'queue', type: 'hard' },
      { source: 'api', target: 'cache', type: 'soft' },
      { source: 'api', target: 'mail', type: 'hard' },
    ]);
  });

  it('accepts service names that are special in JavaScript', () => {
    const result = parseCompose(`
services:
  constructor:
    depends_on: [__proto__]
  __proto__:
    depends_on: [toString]
  toString: {}
`);

    expect(result.services).toEqual(['constructor', '__proto__', 'toString']);
    expect(result.dependencies).toHaveLength(2);
  });

  it('does not treat a built-in name as an existing service', () => {
    const error = getError('services:\n  web:\n    depends_on: [constructor]');

    expect(error.problems).toEqual(['"web" depends on "constructor", which is not in this file']);
  });

  it('supports YAML merge keys', () => {
    const result = parseCompose(`
x-common: &common
  depends_on: [db]
services:
  api:
    <<: *common
    image: node
  db: {}
`);

    expect(result.dependencies).toEqual([{ source: 'api', target: 'db', type: 'hard' }]);
  });

  it('allows cycles', () => {
    const result = parseCompose('services:\n  a:\n    depends_on: [b]\n  b:\n    depends_on: [a]');

    expect(result.dependencies).toHaveLength(2);
  });

  it('gives the line number for invalid YAML', () => {
    const error = getError('services:\n  web:\n\timage: nginx');

    expect(error.message).toBe('This is not valid YAML');
    expect(error.problems[0]).toMatch(/^Line 3: /);
  });

  it.each([
    ['plain text', 'hello'],
    ['no services section', 'version: "3"'],
    ['an empty services section', 'services:'],
    ['services as a list', 'services: [web]'],
  ])('rejects %s', (name, yaml) => {
    expect(getError(yaml).message).toMatch(/"services" section/);
  });

  it('lists every problem at once', () => {
    const error = getError(`
services:
  web:
    depends_on: [web, ghost, db, db]
  api:
    depends_on: 5
  "bad name": {}
  db: {}
`);

    expect(error.problems).toEqual([
      '"web" depends on itself',
      '"web" depends on "ghost", which is not in this file',
      '"web" lists "db" more than once',
      '"api": depends_on must be a list or a map',
      '"bad name" is not a valid service name',
    ]);
  });

  it('allows 200 services but not 201', () => {
    const build = (count) =>
      `services:\n${Array.from({ length: count }, (_, i) => `  s${i}: {}`).join('\n')}`;

    expect(parseCompose(build(200)).services).toHaveLength(200);
    expect(getError(build(201)).message).toMatch(/limit is 200/);
  });

  it('allows 1,000 links but not 1,001, even in a very small file', () => {
    // 100 services share one list of 10 targets, so 1 KB of text makes 1,000 links.
    const targets = Array.from({ length: 10 }, (_, i) => `t${i}`);
    const sources = Array.from({ length: 100 }, (_, i) => `  s${i}: { depends_on: *all }`);
    const yaml = [
      `x-all: &all [${targets}]`,
      'services:',
      ...targets.map((name) => `  ${name}: {}`),
      ...sources,
    ].join('\n');

    expect(parseCompose(yaml).dependencies).toHaveLength(1000);
    expect(getError(`${yaml}\n  extra: { depends_on: [t0] }`).message).toMatch(/limit is 1000/);
  });
});
