import { beforeEach, describe, expect, it } from 'vitest';
import { createLink, createProject, createService, createUser } from '../helpers/api.js';
import { useTestDb } from '../helpers/testDb.js';

useTestDb();

describe('simulation and ranking', () => {
  let user, project, web, api, db, reports;

  // web -> api -> db (hard), reports -> api (soft)
  beforeEach(async () => {
    user = await createUser();
    project = await createProject(user);
    web = await createService(user, project, 'web');
    api = await createService(user, project, 'api');
    db = await createService(user, project, 'db');
    reports = await createService(user, project, 'reports');
    await createLink(user, project, web, api);
    await createLink(user, project, api, db);
    await createLink(user, project, reports, api, 'soft');
    await user.patch(`${project.url}/services/${db.id}`, { owner: 'Data Team' });
  });

  it('returns statuses, paths, counts and affected owners', async () => {
    const response = await user.get(`${project.url}/services/${db.id}/impact`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      failedServiceId: db.id,
      results: {
        [db.id]: { status: 'down', path: [db.id] },
        [api.id]: { status: 'down', path: [db.id, api.id] },
        [web.id]: { status: 'down', path: [db.id, api.id, web.id] },
        [reports.id]: { status: 'degraded', path: [db.id, api.id, reports.id] },
      },
      counts: { down: 2, degraded: 1 },
      affectedOwners: [
        { owner: 'Data Team', services: ['db'] },
        { owner: 'Team A', services: ['api', 'reports', 'web'] },
      ],
    });
  });

  it('leaves out owners whose services are unaffected', async () => {
    const response = await user.get(`${project.url}/services/${web.id}/impact`);

    expect(response.body.counts).toEqual({ down: 0, degraded: 0 });
    expect(response.body.affectedOwners).toEqual([{ owner: 'Team A', services: ['web'] }]);
  });

  it('works on a cycle', async () => {
    await createLink(user, project, db, web);

    const response = await user.get(`${project.url}/services/${api.id}/impact`);

    expect(response.status).toBe(200);
    expect(response.body.counts).toEqual({ down: 2, degraded: 1 });
  });

  it('returns 404 for a service in another project', async () => {
    const otherProject = await createProject(user, 'Blog');
    const other = await createService(user, otherProject, 'web');

    const response = await user.get(`${project.url}/services/${other.id}/impact`);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('SERVICE_NOT_FOUND');
  });

  it('ranks services by impact, with ties by name', async () => {
    const response = await user.get(`${project.url}/risk-ranking`);

    expect(response.status).toBe(200);
    expect(response.body.ranking).toEqual([
      { serviceId: db.id, name: 'db', down: 2, degraded: 1 },
      { serviceId: api.id, name: 'api', down: 1, degraded: 1 },
      { serviceId: reports.id, name: 'reports', down: 0, degraded: 0 },
      { serviceId: web.id, name: 'web', down: 0, degraded: 0 },
    ]);
  });

  it('returns an empty ranking for an empty project', async () => {
    const empty = await createProject(user, 'Empty');

    expect((await user.get(`${empty.url}/risk-ranking`)).body).toEqual({ ranking: [] });
  });
});
