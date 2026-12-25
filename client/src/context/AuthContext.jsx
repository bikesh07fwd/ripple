import { createContext, useContext, useEffect, useState } from 'react';
import { SESSION_EXPIRED } from '../api/client.js';
import { clearSession, loadSession, saveSession } from '../api/session.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => loadSession()?.user ?? null);
  const [sessionExpired, setSessionExpired] = useState(false);

  // `session` is what the server returns: { token, user }.
  function logIn(session) {
    saveSession(session);
    setSessionExpired(false);
    setUser(session.user);
  }

  function logOut() {
    clearSession();
    setUser(null);
  }

  // Sent by api/client.js when the server rejects our token.
  useEffect(() => {
    function handleExpired() {
      clearSession();
      setSessionExpired(true);
      setUser(null);
    }
    window.addEventListener(SESSION_EXPIRED, handleExpired);
    return () => window.removeEventListener(SESSION_EXPIRED, handleExpired);
  }, []);

  return (
    <AuthContext.Provider value={{ user, sessionExpired, logIn, logOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
