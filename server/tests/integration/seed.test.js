import { expect, it } from 'vitest';
import { DEMO_EMAIL, DEMO_PASSWORD, seedDemo } from '../../scripts/seedDemo.js';
import { Dependency } from '../../src/models/Dependency.js';
import { Project } from '../../src/models/Project.js';
import { Service } from '../../src/models/Service.js';
import { User } from '../../src/models/User.js';
import { api } from '../helpers/api.js';
import { useTestDb } from '../helpers/testDb.js';

useTestDb();

const countAll = () =>
  Promise.all([User, Project, Service, Dependency].map((Model) => Model.countDocuments()));

it('creates a demo user who can log in', async () => {
  await seedDemo();

  const response = await api
    .post('/api/auth/login')
    .send({ email: DEMO_EMAIL, password: DEMO_PASSWORD });

  expect(response.status).toBe(200);
  expect(await countAll()).toEqual([1, 1, 10, 13]);
});

it('adds nothing and keeps edits when it runs again', async () => {
  await seedDemo();
  await Service.updateOne({ name: 'redis' }, { owner: 'New Team' });

  await seedDemo();

  expect(await countAll()).toEqual([1, 1, 10, 13]);
  expect((await Service.findOne({ name: 'redis' })).owner).toBe('New Team');
});
