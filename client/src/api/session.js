// The token and user are kept in localStorage, so a page refresh stays logged in.
const KEY = 'ripple-session';

export function loadSession() {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null; // the stored value was damaged, so treat it as logged out
  }
}

export function saveSession(session) {
  localStorage.setItem(KEY, JSON.stringify(session));
}

export function clearSession() {
  localStorage.removeItem(KEY);
}
