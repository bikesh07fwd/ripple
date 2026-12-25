import { beforeEach, describe, expect, it } from 'vitest';
import { Dependency } from '../../src/models/Dependency.js';
import { Service } from '../../src/models/Service.js';
import { api, createLink, createProject, createService, createUser } from '../helpers/api.js';
import { useTestDb } from '../helpers/testDb.js';

useTestDb();

describe('projects', () => {
  let user;
  beforeEach(async () => {
    user = await createUser();
  });

  it('creates a project and lists it', async () => {
    const created = await user.post('/api/projects', { name: 'Shop' });
    const listed = await user.get('/api/projects');

    expect(created.status).toBe(201);
    expect(created.body.project).toEqual({ id: expect.any(String), name: 'Shop', user: user.id });
    expect(listed.body.projects).toEqual([created.body.project]);
  });

  it('rejects an empty name', async () => {
    const response = await user.post('/api/projects', { name: '  ' });

    expect(response.status).toBe(400);
  });

  it('returns a project with its services and links', async () => {
    const project = await createProject(user);
    const web = await createService(user, project, 'web');
    const db = await createService(user, project, 'db');
    const link = await createLink(user, project, web, db);

    const response = await user.get(project.url);

    expect(response.status).toBe(200);
    expect(response.body.project.name).toBe('Shop');
    expect(response.body.services).toEqual([db, web]); // sorted by name
    expect(response.body.dependencies).toEqual([link]);
  });

  it('deletes a project and its contents, but not other projects', async () => {
    const project = await createProject(user);
    const web = await createService(user, project, 'web');
    const db = await createService(user, project, 'db');
    await createLink(user, project, web, db);
    const otherProject = await createProject(user, 'Blog');
    await createService(user, otherProject, 'web');

    const response = await user.delete(project.url);

    expect(response.status).toBe(204);
    expect((await user.get(project.url)).status).toBe(404);
    expect(await Dependency.countDocuments()).toBe(0);
    expect(await Service.countDocuments()).toBe(1);
  });

  it('returns 400 for a badly formed id', async () => {
    const response = await user.get('/api/projects/not-an-id');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_ID');
  });
});

describe('access control', () => {
  // Every route that takes a project id. New routes should be added here.
  const routes = [
    ['get', ''],
    ['delete', ''],
    ['post', '/services'],
    ['patch', '/services/SERVICE_ID'],
    ['delete', '/services/SERVICE_ID'],
    ['post', '/dependencies'],
    ['delete', '/dependencies/LINK_ID'],
    ['post', '/import/preview'],
    ['post', '/import'],
    ['get', '/services/SERVICE_ID/impact'],
    ['get', '/risk-ranking'],
  ];
  let owner, project, web, db, link;

  beforeEach(async () => {
    owner = await createUser('owner@example.com');
    project = await createProject(owner);
    web = await createService(owner, project, 'web');
    db = await createService(owner, project, 'db');
    link = await createLink(owner, project, web, db);
  });

  const toUrl = (path) =>
    project.url + path.replace('SERVICE_ID', web.id).replace('LINK_ID', link.id);

  it.each(routes)('%s /:projectId%s returns 404 to another user', async (method, path) => {
    const stranger = await createUser('stranger@example.com');
    const before = await owner.get(project.url);

    const response = await stranger[method](toUrl(path), { name: 'hacked' });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('PROJECT_NOT_FOUND');
    expect((await owner.get(project.url)).body).toEqual(before.body); // nothing changed
  });

  it.each(routes)('%s /:projectId%s returns 401 without a token', async (method, path) => {
    const response = await api[method](toUrl(path));

    expect(response.status).toBe(401);
  });

  it("does not list another user's projects", async () => {
    const stranger = await createUser('stranger@example.com');

    const response = await stranger.get('/api/projects');

    expect(response.body.projects).toEqual([]);
  });
});
