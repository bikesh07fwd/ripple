import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { User } from '../../src/models/User.js';
import { api, createUser } from '../helpers/api.js';
import { useTestDb } from '../helpers/testDb.js';

useTestDb();

const credentials = { email: 'asha@example.com', password: 'password123' };
const getProjects = (header) => api.get('/api/projects').set('Authorization', header);

describe('register', () => {
  it('creates a user and returns a token that works', async () => {
    const response = await api.post('/api/auth/register').send(credentials);

    expect(response.status).toBe(201);
    expect(response.body.user).toEqual({ id: expect.any(String), email: credentials.email });
    expect((await getProjects(`Bearer ${response.body.token}`)).status).toBe(200);
  });

  it('stores a bcrypt hash, not the password', async () => {
    await api.post('/api/auth/register').send(credentials);

    const user = await User.findOne({ email: credentials.email }).select('+passwordHash');
    expect(user.passwordHash).toMatch(/^\$2b\$10\$/);
  });

  it('rejects an email that is already used, ignoring upper and lower case', async () => {
    await api.post('/api/auth/register').send(credentials);

    const response = await api
      .post('/api/auth/register')
      .send({ ...credentials, email: 'ASHA@example.com' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('lists every invalid field', async () => {
    const response = await api.post('/api/auth/register').send({ email: 'nope', password: 'short' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.map((detail) => detail.field)).toEqual(['email', 'password']);
  });

  it('rejects a password longer than 72 bytes', async () => {
    const response = await api
      .post('/api/auth/register')
      .send({ ...credentials, password: 'a'.repeat(73) });

    expect(response.status).toBe(400);
  });
});

describe('login', () => {
  it('returns a token that lasts 1 day', async () => {
    await api.post('/api/auth/register').send(credentials);

    const response = await api.post('/api/auth/login').send(credentials);

    expect(response.status).toBe(200);
    const { iat, exp } = jwt.decode(response.body.token);
    expect(exp - iat).toBe(24 * 60 * 60);
  });

  it('gives the same error for a wrong password and an unknown email', async () => {
    await api.post('/api/auth/register').send(credentials);

    const wrongPassword = await api
      .post('/api/auth/login')
      .send({ ...credentials, password: 'wrong-password' });
    const unknownEmail = await api
      .post('/api/auth/login')
      .send({ ...credentials, email: 'nobody@example.com' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });

  it('rejects an object where a string is expected (NoSQL injection)', async () => {
    const response = await api
      .post('/api/auth/login')
      .send({ email: { $ne: null }, password: { $ne: null } });

    expect(response.status).toBe(400);
  });
});

describe('protected routes', () => {
  it('returns 401 without a token', async () => {
    const response = await api.get('/api/projects');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('NOT_AUTHENTICATED');
  });

  it('returns 401 for an expired token', async () => {
    const user = await createUser();
    const token = jwt.sign({}, process.env.JWT_SECRET, { subject: user.id, expiresIn: -10 });

    const response = await getProjects(`Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('TOKEN_EXPIRED');
  });

  it('returns 401 for a token signed with another secret', async () => {
    const user = await createUser();
    const token = jwt.sign({}, 'another-secret', { subject: user.id });

    const response = await getProjects(`Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_TOKEN');
  });
});

describe('error format', () => {
  it('returns a JSON 404 for an unknown route', async () => {
    const response = await api.get('/api/nothing-here');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'ROUTE_NOT_FOUND', message: expect.any(String), details: [] },
    });
  });

  it('returns 400 for broken JSON', async () => {
    const response = await api
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{ broken');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_JSON');
  });
});
