import { expect, it } from 'vitest';
import { api, createLink, createProject, createService, createUser } from '../helpers/api.js';
import { useTestDb } from '../helpers/testDb.js';

useTestDb();

it('lists every project with its own graph and riskiest service', async () => {
  const user = await createUser();
  const shop = await createProject(user, 'Shop');
  const web = await createService(user, shop, 'web');
  const db = await createService(user, shop, 'db');
  const link = await createLink(user, shop, web, db);
  const blog = await createProject(user, 'Blog');

  const { body } = await user.get('/api/overview');

  expect(body.projects).toEqual([
    { id: blog.id, name: 'Blog', services: [], dependencies: [], riskiest: null },
    {
      id: shop.id,
      name: 'Shop',
      services: [{ id: db.id, name: 'db' }, { id: web.id, name: 'web' }],
      dependencies: [{ id: link.id, source: web.id, target: db.id, type: 'hard' }],
      riskiest: { serviceId: db.id, name: 'db', down: 1, degraded: 0 },
    },
  ]);
});

it('needs a login and never shows projects of another user', async () => {
  await createProject(await createUser());
  const stranger = await createUser('ravi@example.com');

  expect((await stranger.get('/api/overview')).body.projects).toEqual([]);
  expect((await api.get('/api/overview')).status).toBe(401);
});
