import { useState } from 'react';
import { api } from '../api/client.js';
import { ErrorMessage } from '../components/ErrorMessage.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useAction } from '../hooks/useAction.js';

const TEXT = {
  login: { submit: 'Log in', question: 'New to Ripple?', switchTo: 'Create an account' },
  register: { submit: 'Create account', question: 'Already registered?', switchTo: 'Log in' },
};

export function LoginPage() {
  const { logIn, sessionExpired } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' or 'register', same as the API paths
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const text = TEXT[mode];

  const { run, isPending, error } = useAction(async () => {
    logIn(await api.post(`/auth/${mode}`, { email, password }));
  });

  function handleSubmit(event) {
    event.preventDefault();
    run();
  }

  return (
    <main className="login">
      <h1 className="brand">Ripple</h1>
      <p className="muted">See what else breaks when one service goes down.</p>

      <form className="card" onSubmit={handleSubmit}>
        {sessionExpired && !error && (
          <div className="message message-warning" role="alert">
            Your session has expired. Please log in again.
          </div>
        )}
        <label>
          Email
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={mode === 'register' ? 8 : undefined}
            required
          />
          {mode === 'register' && <span className="muted small">At least 8 characters</span>}
        </label>
        <ErrorMessage error={error} />
        <button type="submit" className="button-primary" disabled={isPending}>
          {isPending ? 'Please wait…' : text.submit}
        </button>
      </form>

      <p>
        {text.question}{' '}
        <button
          type="button"
          className="button-link"
          onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
        >
          {text.switchTo}
        </button>
      </p>
    </main>
  );
}
