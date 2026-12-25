import { MockLanguageModelV4 } from 'ai/test';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAiModel } from '../../src/config/aiModel.js';
import { ScanResult } from '../../src/models/ScanResult.js';
import { createProject, createService, createUser } from '../helpers/api.js';
import { useTestDb } from '../helpers/testDb.js';

// Tests use a fake AI, so they are free and always give the same answer.
vi.mock('../../src/config/aiModel.js', () => ({ getAiModel: vi.fn() }));

useTestDb();

const CLUES = {
  project: 'shop',
  parts: [{ path: 'api', libraries: ['express', 'openai'], env: ['OPENAI_KEY'], hosts: [] }],
};
const ANSWER = {
  services: [{ name: 'api', why: 'express' }, { name: 'openai', why: 'openai' }],
  dependencies: [{ source: 'api', target: 'openai', type: 'soft', why: 'OPENAI_KEY' }],
};

function fakeAi(text) {
  const model = new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: 'text', text }],
      finishReason: { unified: 'stop', raw: undefined },
      usage: {
        inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined },
        outputTokens: { total: 5, text: 5, reasoning: undefined },
      },
      warnings: [],
    }),
  });
  getAiModel.mockReturnValue(model);
  return model;
}

describe('detecting services with AI', () => {
  let user, project;
  const detect = (clues = CLUES) => user.post(`${project.url}/import/detect`, clues);

  beforeEach(async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    user = await createUser();
    project = await createProject(user);
  });

  it('returns the services and links, and saves nothing in the project', async () => {
    fakeAi(JSON.stringify(ANSWER));
    const response = await detect();

    expect(response.status).toBe(200);
    expect(response.body).toEqual(ANSWER);
    expect((await user.get(project.url)).body.services).toEqual([]);
  });

  it('pays only once for the same project', async () => {
    const model = fakeAi(JSON.stringify(ANSWER));
    await detect();
    const second = await detect();

    expect(second.body).toEqual(ANSWER);
    expect(model.doGenerateCalls).toHaveLength(1);
  });

  it('asks again when the project has a new service', async () => {
    const model = fakeAi(JSON.stringify(ANSWER));
    await detect();
    await createService(user, project, 'redis');
    await detect();

    expect(model.doGenerateCalls).toHaveLength(2);
    expect(JSON.stringify(model.doGenerateCalls[1].prompt)).toContain('Already on the map: redis');
  });

  it('answers 503 when the AI returns something that is not usable', async () => {
    fakeAi('Sorry, I cannot do that');
    const response = await detect();

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('AI_UNAVAILABLE');
  });

  it('answers 503 when the server has no key', async () => {
    getAiModel.mockReturnValue(null);
    expect((await detect()).body.error.code).toBe('AI_NOT_CONFIGURED');
  });

  it('stops at the daily limit, and old scans do not count', async () => {
    const model = fakeAi(JSON.stringify(ANSWER));
    const scan = { user: user.id, inputHash: 'other' };
    const twoDaysAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
    await ScanResult.insertMany(Array(19).fill(scan));
    await ScanResult.insertMany(Array(5).fill({ ...scan, createdAt: twoDaysAgo }));

    expect((await detect()).status).toBe(200); // number 20
    const response = await detect({ ...CLUES, project: 'other' });
    expect(response.status).toBe(429);
    expect(response.body.error.code).toBe('SCAN_LIMIT');
    expect(model.doGenerateCalls).toHaveLength(1);
  });

  it('rejects clues that are too large before asking the AI', async () => {
    const model = fakeAi(JSON.stringify(ANSWER));
    const part = { path: 'api', libraries: Array(200).fill('x'.repeat(100)), env: [], hosts: [] };

    expect((await detect({ project: 'big', parts: [part] })).status).toBe(400);
    expect(model.doGenerateCalls).toHaveLength(0);
  });

  it('needs a login and an own project', async () => {
    fakeAi(JSON.stringify(ANSWER));
    const other = await createUser('ravi@example.com');
    expect((await other.post(`${project.url}/import/detect`, CLUES)).status).toBe(404);
  });
});
