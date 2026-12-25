import { beforeEach, describe, expect, it } from 'vitest';
import { createLink, createProject, createService, createUser } from '../helpers/api.js';
import { useTestDb } from '../helpers/testDb.js';

useTestDb();

const YAML = `services:
  web:
    depends_on: [api]
  api:
    depends_on:
      db:
        condition: service_healthy
      cache:
        condition: service_started
        required: false
  db: {}
  cache: {}
`;

describe('import', () => {
  let user, project;

  beforeEach(async () => {
    user = await createUser();
    project = await createProject(user);
  });

  const preview = (yaml) => user.post(`${project.url}/import/preview`, { yaml });
  const save = (yaml) => user.post(`${project.url}/import`, { yaml });
  const getDetails = async () => (await user.get(project.url)).body;

  it('previews without saving anything', async () => {
    const response = await preview(YAML);

    expect(response.status).toBe(200);
    expect(response.body.services).toEqual([
      { name: 'web', action: 'add' },
      { name: 'api', action: 'add' },
      { name: 'db', action: 'add' },
      { name: 'cache', action: 'add' },
    ]);
    expect(response.body.dependencies).toEqual([
      { source: 'web', target: 'api', type: 'hard', action: 'add' },
      { source: 'api', target: 'db', type: 'hard', action: 'add' },
      { source: 'api', target: 'cache', type: 'soft', action: 'add' },
    ]);
    expect((await getDetails()).services).toEqual([]);
  });

  it('saves services with default values, and their links', async () => {
    const response = await save(YAML);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ servicesAdded: 4, dependenciesAdded: 3 });

    const { services, dependencies } = await getDetails();
    expect(services.map((service) => service.name)).toEqual(['api', 'cache', 'db', 'web']);
    expect(services[0]).toMatchObject({ owner: 'unassigned', criticality: 'medium' });

    const nameOf = (id) => services.find((service) => service.id === id).name;
    const links = dependencies.map((link) => [nameOf(link.source), nameOf(link.target), link.type]);
    expect(links).toEqual(
      expect.arrayContaining([
        ['web', 'api', 'hard'],
        ['api', 'db', 'hard'],
        ['api', 'cache', 'soft'],
      ]),
    );
  });

  it('adds nothing when the same file is imported twice', async () => {
    await save(YAML);
    const before = await getDetails();

    const secondPreview = await preview(YAML);
    const secondSave = await save(YAML);

    const items = [...secondPreview.body.services, ...secondPreview.body.dependencies];
    expect(items.every((item) => item.action === 'skip')).toBe(true);
    expect(secondSave.body).toEqual({ servicesAdded: 0, dependenciesAdded: 0 });
    expect(await getDetails()).toEqual(before);
  });

  it('shows a hard/soft conflict and keeps the existing service and link', async () => {
    const api = await createService(user, project, 'api');
    const db = await createService(user, project, 'db');
    const link = await createLink(user, project, api, db, 'soft');

    const previewed = await preview(YAML);
    await save(YAML);

    expect(previewed.body.dependencies[1]).toEqual({
      source: 'api',
      target: 'db',
      type: 'hard',
      action: 'conflict',
      existingType: 'soft',
    });
    const { services, dependencies } = await getDetails();
    expect(services).toContainEqual(api); // owner and criticality not overwritten
    expect(dependencies).toContainEqual(link);
    expect(dependencies).toHaveLength(3);
  });

  it('imports a cycle', async () => {
    const response = await save('services:\n  a:\n    depends_on: [b]\n  b:\n    depends_on: [a]');

    expect(response.body).toEqual({ servicesAdded: 2, dependenciesAdded: 2 });
  });

  it.each([
    ['invalid YAML', 'services: [', 'This is not valid YAML'],
    ['a missing service', 'services:\n  web:\n    depends_on: [ghost]', /problems/],
  ])('returns 422 for %s and saves nothing', async (name, yaml, message) => {
    const previewed = await preview(yaml);
    const saved = await save(yaml);

    for (const response of [previewed, saved]) {
      expect(response.status).toBe(422);
      expect(response.body.error.code).toBe('INVALID_COMPOSE');
      expect(response.body.error.message).toMatch(message);
      expect(response.body.error.details).toHaveLength(1);
    }
    expect((await getDetails()).services).toEqual([]);
  });

  it('returns 400 for empty text', async () => {
    expect((await preview('  \n ')).status).toBe(400);
  });

  describe('size limits', () => {
    const LIMIT = 100 * 1024;
    // Short comment lines: every new line becomes 2 characters in JSON, so the
    // request body is well over 100 KB even when the YAML is under it.
    const yamlOfSize = (bytes) => {
      const filler = '#\n'.repeat(Math.ceil((bytes - YAML.length) / 2));
      return (YAML + filler).slice(0, bytes);
    };

    it('accepts YAML of exactly 100 KB on both routes', async () => {
      const yaml = yamlOfSize(LIMIT);
      expect(Buffer.byteLength(yaml)).toBe(LIMIT);
      expect(JSON.stringify({ yaml }).length).toBeGreaterThan(LIMIT * 1.4);

      expect((await preview(yaml)).status).toBe(200);
      expect((await save(yaml)).status).toBe(200);
    });

    it('rejects YAML one byte over 100 KB on both routes', async () => {
      const yaml = yamlOfSize(LIMIT + 1);

      for (const response of [await preview(yaml), await save(yaml)]) {
        expect(response.status).toBe(413);
        expect(response.body.error.code).toBe('YAML_TOO_LARGE');
      }
    });

    it('rejects a request body over 300 KB', async () => {
      const response = await preview('a'.repeat(400 * 1024));

      expect(response.status).toBe(413);
      expect(response.body.error.code).toBe('BODY_TOO_LARGE');
    });

    it('keeps the 100 KB body limit on other routes', async () => {
      const response = await user.post('/api/projects', { name: 'a'.repeat(LIMIT) });

      expect(response.status).toBe(413);
    });
  });
});
