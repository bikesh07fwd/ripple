import request from 'supertest';
import { app } from '../../src/app.js';

export const api = request(app);

// Registers a user and returns small functions that send their token.
export async function createUser(email = 'asha@example.com') {
  const { body } = await api.post('/api/auth/register').send({ email, password: 'password123' });
  const send = (method, path, data) =>
    api[method](path).set('Authorization', `Bearer ${body.token}`).send(data);

  return {
    id: body.user.id,
    get: (path) => send('get', path),
    post: (path, data) => send('post', path, data),
    patch: (path, data) => send('patch', path, data),
    delete: (path) => send('delete', path),
  };
}

export async function createProject(user, name = 'Shop') {
  const { body } = await user.post('/api/projects', { name });
  return { id: body.project.id, url: `/api/projects/${body.project.id}` };
}

export async function createService(user, project, name) {
  const data = { name, owner: 'Team A', criticality: 'medium' };
  const { body } = await user.post(`${project.url}/services`, data);
  return body.service;
}

export async function createLink(user, project, source, target, type = 'hard') {
  const data = { source: source.id, target: target.id, type };
  const { body } = await user.post(`${project.url}/dependencies`, data);
  return body.dependency;
}
