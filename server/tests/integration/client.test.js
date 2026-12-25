import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClientRoutes } from '../../src/routes/clientRoutes.js';

// A tiny fake build, so this test does not need the real one.
describe('serving the built client', () => {
  let folder, server;

  beforeAll(() => {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), 'ripple-client-'));
    fs.writeFileSync(path.join(folder, 'index.html'), '<title>Ripple</title>');
    fs.writeFileSync(path.join(folder, 'app.js'), 'console.log(1)');
    server = request(express().use(createClientRoutes(folder)));
  });

  afterAll(() => fs.rmSync(folder, { recursive: true }));

  it('serves files from the build', async () => {
    expect((await server.get('/app.js')).text).toBe('console.log(1)');
  });

  it.each(['/', '/projects/123/import'])('serves the React page for %s', async (url) => {
    const response = await server.get(url);

    expect(response.status).toBe(200);
    expect(response.text).toContain('<title>Ripple</title>');
  });
});
