import bcrypt from 'bcrypt';
import { Dependency } from '../src/models/Dependency.js';
import { Project } from '../src/models/Project.js';
import { Service } from '../src/models/Service.js';
import { User } from '../src/models/User.js';

export const DEMO_EMAIL = 'demo@ripple.example';
export const DEMO_PASSWORD = 'ripple-demo';
const PROJECT_NAME = 'Online shop';

// [name, owner, criticality]
const SERVICES = [
  ['web', 'Storefront Team', 'high'],
  ['gateway', 'Platform Team', 'high'],
  ['auth', 'Identity Team', 'high'],
  ['catalog', 'Storefront Team', 'medium'],
  ['orders', 'Checkout Team', 'high'],
  ['payments', 'Payments Team', 'high'],
  ['notifications', 'Messaging Team', 'low'],
  ['postgres', 'Data Team', 'high'],
  ['redis', 'Platform Team', 'medium'],
  ['rabbitmq', 'Messaging Team', 'medium'],
];

// [source, target, type]: source depends on target
const LINKS = [
  ['web', 'gateway', 'hard'],
  ['gateway', 'auth', 'hard'],
  ['gateway', 'orders', 'hard'],
  ['gateway', 'catalog', 'soft'],
  ['auth', 'postgres', 'hard'],
  ['auth', 'redis', 'soft'],
  ['catalog', 'postgres', 'hard'],
  ['catalog', 'redis', 'soft'],
  ['orders', 'postgres', 'hard'],
  ['orders', 'payments', 'soft'],
  ['orders', 'rabbitmq', 'soft'],
  ['payments', 'postgres', 'hard'],
  ['notifications', 'rabbitmq', 'hard'],
];

// Finds a document, or creates it if it is missing. It never changes a document
// that exists, which is why the seed is safe to run again.
function findOrCreate(Model, key, otherFields = {}) {
  return Model.findOneAndUpdate(
    key,
    { $setOnInsert: otherFields },
    { upsert: true, returnDocument: 'after' },
  );
}

// Creates the demo user and project. Needs an open database connection.
export async function seedDemo() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const user = await findOrCreate(User, { email: DEMO_EMAIL }, { passwordHash });
  const project = await findOrCreate(Project, { name: PROJECT_NAME, user: user._id });

  const idByName = new Map();
  for (const [name, owner, criticality] of SERVICES) {
    const key = { project: project._id, name };
    const service = await findOrCreate(Service, key, { owner, criticality });
    idByName.set(name, service._id);
  }

  for (const [source, target, type] of LINKS) {
    const key = {
      project: project._id,
      source: idByName.get(source),
      target: idByName.get(target),
    };
    await findOrCreate(Dependency, key, { type });
  }
}
