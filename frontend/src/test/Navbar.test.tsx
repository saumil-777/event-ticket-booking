import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { Navbar } from '../components/Navbar';

function renderNavbar(role?: 'USER' | 'ADMIN') {
  if (role) {
    localStorage.setItem('auth_token', `${role.toLowerCase()}-jwt`);
    localStorage.setItem(
      'auth_user',
      JSON.stringify({
        id: `${role.toLowerCase()}-1`,
        name: role === 'ADMIN' ? 'Admin User' : 'Regular User',
        email: `${role.toLowerCase()}@example.com`,
        role
      })
    );
  }

  return render(
    <MemoryRouter>
      <AuthProvider>
        <Navbar />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('Navbar accessibility & role navigation', () => {
  it('renders public links when unauthenticated', () => {
    renderNavbar();
    expect(screen.getByRole('link', { name: /events/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /login/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /register/i })).toBeInTheDocument();
  });

  it('hides Admin Events for USER and keeps My Bookings and Logout accessible', () => {
    renderNavbar('USER');
    expect(screen.getByRole('link', { name: /my bookings/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /logout/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /admin events/i })).not.toBeInTheDocument();
  });

  it('shows Admin Events for ADMIN', () => {
    renderNavbar('ADMIN');
    expect(screen.getByRole('link', { name: /admin events/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /my bookings/i })).toBeInTheDocument();
  });

  it('provides an accessible mobile menu toggle button that opens and closes mobile navigation', async () => {
    const user = userEvent.setup();
    renderNavbar('ADMIN');

    const toggleButton = screen.getByRole('button', { name: /toggle navigation menu/i });
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false');
    expect(toggleButton).toHaveAttribute('aria-controls', 'mobile-nav');

    await user.click(toggleButton);
    expect(toggleButton).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById('mobile-nav')).toBeInTheDocument();

    await user.click(toggleButton);
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById('mobile-nav')).not.toBeInTheDocument();
  });
});
