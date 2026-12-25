import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveSession } from '../src/api/session.js';
import { App } from '../src/App.jsx';
import { AuthProvider } from '../src/context/AuthContext.jsx';

const user = { id: 'u1', email: 'asha@example.com' };

function openApp() {
  render(
    <MemoryRouter initialEntries={['/projects']}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

// The fake server rejects every request with 401.
beforeEach(() => {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    Response.json({ error: { code: 'ANY', message: 'Server says no', details: [] } }, { status: 401 }),
  );
});

describe('when the server answers 401', () => {
  it('shows the login page if the token has expired', async () => {
    saveSession({ token: 'expired', user });
    openApp();

    expect(await screen.findByText(/session has expired/)).toBeTruthy();
    expect(screen.getByLabelText('Password')).toBeTruthy();
  });

  it('shows the login page if there is no token, such as after logging out in another tab', async () => {
    saveSession({ user });
    openApp();

    expect(await screen.findByText(/session has expired/)).toBeTruthy();
    expect(screen.getByLabelText('Password')).toBeTruthy();
  });

  it('shows the normal error, not "expired", for a wrong password', async () => {
    openApp();
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: user.email } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong' } });
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Server says no')).toBeTruthy();
    expect(screen.queryByText(/session has expired/)).toBeNull();
  });
});
