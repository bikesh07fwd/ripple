import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAiModel } from '../../src/config/aiModel.js';
import { createLink, createProject, createService, createUser } from '../helpers/api.js';
import { createFakeModel } from '../helpers/fakeAi.js';
import { useTestDb } from '../helpers/testDb.js';

vi.mock('../../src/config/aiModel.js', () => ({ getAiModel: vi.fn() }));

useTestDb();

const ANSWER = {
  overview: 'A small shop. Its  database is the weakest point.',
  risks: [
    { service: 'db', problem: 'The shop stops.' },
    { service: 'invented', problem: 'This service does not exist.' },
  ],
  improvements: [{ title: 'Add a copy of db', detail: 'So one can fail.', services: ['db', 'invented'] }],
};

describe('AI summary', () => {
  let user, project, api, db, model;
  const summarize = () => user.post(`${project.url}/summary`);

  beforeEach(async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    model = createFakeModel(JSON.stringify(ANSWER));
    getAiModel.mockReturnValue(model);
    user = await createUser();
    project = await createProject(user);
    api = await createService(user, project, 'api');
    db = await createService(user, project, 'db');
    await createLink(user, project, api, db);
  });

  it('adds our own numbers and leaves out services that the AI invented', async () => {
    const response = await summarize();

    expect(response.status).toBe(200);
    expect(response.body.summary).toEqual({
      overview: 'A small shop. Its database is the weakest point.',
      risks: [{ serviceId: db.id, name: 'db', down: 1, degraded: 0, problem: 'The shop stops.' }],
      improvements: [{ title: 'Add a copy of db', detail: 'So one can fail.', services: ['db'] }],
    });
  });

  it('sends the simulated outages to the AI, but not the owners', async () => {
    await summarize();
    const prompt = JSON.stringify(model.doGenerateCalls[0].prompt);

    expect(prompt).toContain('api (medium criticality) hard: db');
    expect(prompt).toContain('db fails. Down: api. Degraded: none.');
    expect(prompt).not.toContain('Team A');
  });

  it('pays only once until the project changes', async () => {
    await summarize();
    await summarize();
    expect(model.doGenerateCalls).toHaveLength(1);

    await createService(user, project, 'redis');
    await summarize();
    expect(model.doGenerateCalls).toHaveLength(2);
  });

  it('gives a copy of the project its own ids', async () => {
    await summarize();
    const other = await createUser('ravi@example.com');
    const copy = await createProject(other);
    const otherApi = await createService(other, copy, 'api');
    const otherDb = await createService(other, copy, 'db');
    await createLink(other, copy, otherApi, otherDb);
    const { body } = await other.post(`${copy.url}/summary`);

    expect(model.doGenerateCalls).toHaveLength(1); // the same question
    expect(body.summary.risks[0].serviceId).toBe(otherDb.id);
  });

  it('refuses an empty project and a project of another user', async () => {
    const empty = await createProject(user, 'Empty');
    expect((await user.post(`${empty.url}/summary`)).body.error.code).toBe('NO_SERVICES');

    const other = await createUser('ravi@example.com');
    expect((await other.post(`${project.url}/summary`)).status).toBe(404);
    expect(model.doGenerateCalls).toHaveLength(0);
  });
});
