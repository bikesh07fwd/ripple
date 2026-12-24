import { beforeEach, describe, expect, it } from 'vitest';
import { createLink, createProject, createService, createUser } from '../helpers/api.js';
import { useTestDb } from '../helpers/testDb.js';

useTestDb();

describe('dependencies', () => {
  let user, project, web, db;

  beforeEach(async () => {
    user = await createUser();
    project = await createProject(user);
    web = await createService(user, project, 'web');
    db = await createService(user, project, 'db');
  });

  const addLink = (source, target, type = 'hard') =>
    user.post(`${project.url}/dependencies`, { source, target, type });

  it('adds a link', async () => {
    const response = await addLink(web.id, db.id, 'soft');

    expect(response.status).toBe(201);
    expect(response.body.dependency).toEqual({
      id: expect.any(String),
      project: project.id,
      source: web.id,
      target: db.id,
      type: 'soft',
    });
  });

  it('rejects a self-link, even if the id is written in a different case', async () => {
    const same = await addLink(web.id, web.id);
    const differentCase = await addLink(web.id, web.id.toUpperCase());

    expect(same.status).toBe(400);
    expect(same.body.error.code).toBe('SELF_LINK');
    expect(differentCase.body.error.code).toBe('SELF_LINK');
  });

  it('rejects a duplicate, even with a different type', async () => {
    await addLink(web.id, db.id, 'hard');

    const response = await addLink(web.id, db.id, 'soft');

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('DUPLICATE_LINK');
  });

  it('saves only one link when the same request arrives twice at once', async () => {
    const responses = await Promise.all([addLink(web.id, db.id), addLink(web.id, db.id)]);

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
  });

  it('allows a cycle', async () => {
    expect((await addLink(web.id, db.id)).status).toBe(201);
    expect((await addLink(db.id, web.id)).status).toBe(201);
  });

  it('rejects a link to a service in another project', async () => {
    const otherProject = await createProject(user, 'Blog');
    const other = await createService(user, otherProject, 'cache');

    const asTarget = await addLink(web.id, other.id);
    const asSource = await addLink(other.id, web.id);

    expect(asTarget.status).toBe(404);
    expect(asTarget.body.error.code).toBe('SERVICE_NOT_FOUND');
    expect(asSource.status).toBe(404);
  });

  it('rejects an unknown type and a badly formed id', async () => {
    const response = await addLink('not-an-id', db.id, 'medium');

    expect(response.status).toBe(400);
    expect(response.body.error.details.map((detail) => detail.field)).toEqual(['source', 'type']);
  });

  it('deletes a link, then returns 404 for it', async () => {
    const link = await createLink(user, project, web, db);
    const url = `${project.url}/dependencies/${link.id}`;

    expect((await user.delete(url)).status).toBe(204);
    expect((await user.delete(url)).status).toBe(404);
  });
});
