import { loadSession } from './session.js';

export const SESSION_EXPIRED = 'ripple:session-expired';

// Has the same fields as the server's error format.
export class ApiError extends Error {
  constructor(message, details = []) {
    super(message);
    this.details = details;
  }
}

// The only place in the app that calls our own server.
async function request(method, path, body) {
  const token = loadSession()?.token;
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(`/api${path}`, { method, headers, body: body && JSON.stringify(body) });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.');
  }

  if (response.status === 204) return null;

  // If Express is not running, the Vite proxy replies with something that is not JSON.
  const data = await response.json().catch(() => null);
  if (!data) throw new ApiError('Cannot reach the server. Is it running?');

  if (!response.ok) {
    // A 401 means we are not logged in any more: the token expired, or the user
    // logged out in another tab. AuthContext listens for this event and shows the
    // login page. For /auth routes a 401 only means a wrong password.
    if (response.status === 401 && !path.startsWith('/auth/')) {
      window.dispatchEvent(new Event(SESSION_EXPIRED));
    }
    throw new ApiError(data.error.message, data.error.details);
  }
  return data;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body),
  patch: (path, body) => request('PATCH', path, body),
  delete: (path) => request('DELETE', path),
};
