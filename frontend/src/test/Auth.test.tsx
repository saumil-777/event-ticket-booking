import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { Navbar } from '../components/Navbar';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';

function renderAuthApp(initialRoute = '/login') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <AuthProvider>
        <Navbar />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/events" element={<div>Events Home</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('Authentication UI & Context', () => {
  it('validates login form fields client-side before submitting', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    renderAuthApp('/login');

    await user.click(screen.getByRole('button', { name: /sign in|login/i }));

    expect(screen.getByText(/valid email/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('logs in successfully, stores token, updates navbar user state, and logs out', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          token: 'jwt-abc-123',
          user: {
            id: 'user-1',
            name: 'Alice Johnson',
            email: 'alice@example.com',
            role: 'USER'
          }
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    renderAuthApp('/login');

    await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'StrongPass123!');
    await user.click(screen.getByRole('button', { name: /sign in|login/i }));

    expect(await screen.findByText('Events Home')).toBeInTheDocument();
    expect(screen.getByText(/alice johnson/i)).toBeInTheDocument();
    expect(localStorage.getItem('auth_token')).toBe('jwt-abc-123');

    const logoutButton = screen.getByRole('button', { name: /logout/i });
    await user.click(logoutButton);

    expect(localStorage.getItem('auth_token')).toBeNull();
    expect(screen.getByRole('link', { name: /login/i })).toBeInTheDocument();
  });

  it('displays backend error message on invalid login credentials', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: {
            code: 'UNAUTHORIZED',
            message: 'Invalid email or password'
          }
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      )
    );

    renderAuthApp('/login');

    await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'WrongPassword!');
    await user.click(screen.getByRole('button', { name: /sign in|login/i }));

    expect(await screen.findByText('Invalid email or password')).toBeInTheDocument();
  });

  it('validates registration form inputs and submits valid registration', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          user: {
            id: 'user-2',
            name: 'Bob Smith',
            email: 'bob@example.com',
            role: 'USER'
          }
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } }
      )
    );

    renderAuthApp('/register');

    await user.click(screen.getByRole('button', { name: /create account|register/i }));
    expect(screen.getByText(/name is required/i)).toBeInTheDocument();
    expect(screen.getByText(/valid email/i)).toBeInTheDocument();
    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/name/i), 'Bob Smith');
    await user.type(screen.getByLabelText(/email/i), 'bob@example.com');
    await user.type(screen.getByLabelText(/password/i), 'StrongPass123!');
    await user.click(screen.getByRole('button', { name: /create account|register/i }));

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('button', { name: /sign in|login/i })).toBeInTheDocument();
  });

  it('restores valid authentication state from localStorage on initial mount (page refresh)', () => {
    localStorage.setItem('auth_token', 'restored-jwt');
    localStorage.setItem(
      'auth_user',
      JSON.stringify({
        id: 'user-99',
        name: 'Restored User',
        email: 'restored@example.com',
        role: 'USER'
      })
    );

    renderAuthApp('/events');

    expect(screen.getByText(/restored user/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /logout/i })).toBeInTheDocument();
  });

  it('clears malformed or expired stored authentication data safely', () => {
    localStorage.setItem('auth_token', 'valid-token');
    localStorage.setItem('auth_user', '{corrupt-json');

    renderAuthApp('/events');

    expect(localStorage.getItem('auth_token')).toBeNull();
    expect(localStorage.getItem('auth_user')).toBeNull();
    expect(screen.getByRole('link', { name: /login/i })).toBeInTheDocument();

    // Also test expired JWT exp claim
    const expiredPayload = btoa(JSON.stringify({ userId: 'u1', role: 'USER', exp: 1000 }));
    localStorage.setItem('auth_token', `header.${expiredPayload}.sig`);
    localStorage.setItem(
      'auth_user',
      JSON.stringify({ id: 'u1', name: 'Expired User', email: 'e@example.com', role: 'USER' })
    );

    renderAuthApp('/events');
    expect(localStorage.getItem('auth_token')).toBeNull();
  });
});
