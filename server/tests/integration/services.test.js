import { beforeEach, describe, expect, it } from 'vitest';
import { createLink, createProject, createService, createUser } from '../helpers/api.js';
import { useTestDb } from '../helpers/testDb.js';

useTestDb();

describe('services', () => {
  const data = { name: 'web', owner: 'Team A', criticality: 'high' };
  let user, project;

  beforeEach(async () => {
    user = await createUser();
    project = await createProject(user);
  });

  it('adds a service', async () => {
    const response = await user.post(`${project.url}/services`, data);

    expect(response.status).toBe(201);
    expect(response.body.service).toEqual({ id: expect.any(String), project: project.id, ...data });
  });

  it('rejects an unknown criticality', async () => {
    const response = await user.post(`${project.url}/services`, { ...data, criticality: 'huge' });

    expect(response.status).toBe(400);
    expect(response.body.error.details[0].field).toBe('criticality');
  });

  it('rejects a name already used in this project, but allows it in another', async () => {
    const otherProject = await createProject(user, 'Blog');
    await user.post(`${project.url}/services`, data);

    const sameProject = await user.post(`${project.url}/services`, data);
    const differentProject = await user.post(`${otherProject.url}/services`, data);

    expect(sameProject.status).toBe(409);
    expect(sameProject.body.error.code).toBe('SERVICE_NAME_TAKEN');
    expect(differentProject.status).toBe(201);
  });

  it('changes only the fields that are sent', async () => {
    const web = await createService(user, project, 'web');

    const response = await user.patch(`${project.url}/services/${web.id}`, { criticality: 'low' });

    expect(response.status).toBe(200);
    expect(response.body.service).toEqual({ ...web, criticality: 'low' });
  });

  it('rejects renaming to a name that is taken', async () => {
    const web = await createService(user, project, 'web');
    await createService(user, project, 'db');

    const response = await user.patch(`${project.url}/services/${web.id}`, { name: 'db' });

    expect(response.status).toBe(409);
  });

  it('cannot move a service to another project', async () => {
    const web = await createService(user, project, 'web');
    const otherProject = await createProject(user, 'Blog');

    // `project` is an unknown field, so it is dropped and nothing is left to change.
    const response = await user.patch(`${project.url}/services/${web.id}`, {
      project: otherProject.id,
    });

    expect(response.status).toBe(400);
  });

  it('deletes a service and its links in both directions, and keeps other links', async () => {
    const web = await createService(user, project, 'web');
    const apiService = await createService(user, project, 'api');
    const db = await createService(user, project, 'db');
    await createLink(user, project, web, apiService);
    await createLink(user, project, apiService, db);
    const unrelated = await createLink(user, project, web, db);

    const response = await user.delete(`${project.url}/services/${apiService.id}`);

    expect(response.status).toBe(204);
    const { body } = await user.get(project.url);
    expect(body.services).toEqual([db, web]);
    expect(body.dependencies).toEqual([unrelated]);
  });

  it('returns 404 for a service in another project of the same user', async () => {
    const otherProject = await createProject(user, 'Blog');
    const other = await createService(user, otherProject, 'web');
    const url = `${project.url}/services/${other.id}`;

    expect((await user.patch(url, { name: 'x' })).status).toBe(404);
    expect((await user.delete(url)).status).toBe(404);
  });
});
