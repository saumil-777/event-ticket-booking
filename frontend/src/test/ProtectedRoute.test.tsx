import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { ProtectedRoute } from '../components/ProtectedRoute';

function renderWithAuthStorage(
  initialRoute: string,
  authState?: { token: string; user: { id: string; name: string; email: string; role: 'USER' | 'ADMIN' } }
) {
  if (authState) {
    localStorage.setItem('auth_token', authState.token);
    localStorage.setItem('auth_user', JSON.stringify(authState.user));
  }

  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<div>Login Page</div>} />
          <Route path="/events" element={<div>Events Page</div>} />
          <Route
            path="/bookings"
            element={
              <ProtectedRoute>
                <div>My Bookings Protected</div>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/events"
            element={
              <ProtectedRoute requiredRole="ADMIN">
                <div>Admin Events Protected</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('ProtectedRoute authorization', () => {
  it('redirects unauthenticated users to /login', () => {
    renderWithAuthStorage('/bookings');

    expect(screen.getByText('Login Page')).toBeInTheDocument();
    expect(screen.queryByText('My Bookings Protected')).not.toBeInTheDocument();
  });

  it('allows authenticated USER to access user-protected routes', () => {
    renderWithAuthStorage('/bookings', {
      token: 'user-jwt',
      user: { id: 'u1', name: 'Regular User', email: 'user@example.com', role: 'USER' }
    });

    expect(screen.getByText('My Bookings Protected')).toBeInTheDocument();
  });

  it('blocks authenticated USER from accessing admin-only routes', () => {
    renderWithAuthStorage('/admin/events', {
      token: 'user-jwt',
      user: { id: 'u1', name: 'Regular User', email: 'user@example.com', role: 'USER' }
    });

    expect(screen.queryByText('Admin Events Protected')).not.toBeInTheDocument();
    expect(screen.getByText(/access denied|events page/i)).toBeInTheDocument();
  });

  it('allows authenticated ADMIN to access admin-only routes', () => {
    renderWithAuthStorage('/admin/events', {
      token: 'admin-jwt',
      user: { id: 'a1', name: 'Admin User', email: 'admin@example.com', role: 'ADMIN' }
    });

    expect(screen.getByText('Admin Events Protected')).toBeInTheDocument();
  });
});
