import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  function handleLogout() {
    setIsMenuOpen(false);
    logout();
    navigate('/events');
  }

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
      <nav className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link
            to="/events"
            onClick={() => setIsMenuOpen(false)}
            className="text-lg font-bold tracking-tight text-indigo-600 hover:text-indigo-700"
          >
            EventBook
          </Link>
          <div className="hidden sm:flex items-center gap-4 text-sm font-medium">
            <Link to="/events" className="text-slate-700 hover:text-indigo-600">
              Events
            </Link>
            {isAuthenticated && (
              <Link to="/bookings" className="text-slate-700 hover:text-indigo-600">
                My Bookings
              </Link>
            )}
            {isAuthenticated && user?.role === 'ADMIN' && (
              <Link to="/admin/events" className="text-slate-700 hover:text-indigo-600">
                Admin Events
              </Link>
            )}
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-3 text-sm">
          {isAuthenticated && user ? (
            <>
              <span className="text-slate-600">
                {user.name}
                {user.role === 'ADMIN' && (
                  <span className="ml-1.5 inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
                    Admin
                  </span>
                )}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg px-3 py-1.5 font-medium text-slate-700 hover:text-indigo-600"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-700 transition-colors"
              >
                Register
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          aria-label="Toggle navigation menu"
          aria-expanded={isMenuOpen}
          aria-controls="mobile-nav"
          onClick={() => setIsMenuOpen((prev) => !prev)}
          className="sm:hidden rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          {isMenuOpen ? 'Close' : 'Menu'}
        </button>
      </nav>

      {isMenuOpen && (
        <div
          id="mobile-nav"
          className="sm:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-2 text-sm"
        >
          <Link
            to="/events"
            onClick={() => setIsMenuOpen(false)}
            className="block py-1.5 font-medium text-slate-700 hover:text-indigo-600"
          >
            Events
          </Link>
          {isAuthenticated && (
            <Link
              to="/bookings"
              onClick={() => setIsMenuOpen(false)}
              className="block py-1.5 font-medium text-slate-700 hover:text-indigo-600"
            >
              My Bookings
            </Link>
          )}
          {isAuthenticated && user?.role === 'ADMIN' && (
            <Link
              to="/admin/events"
              onClick={() => setIsMenuOpen(false)}
              className="block py-1.5 font-medium text-slate-700 hover:text-indigo-600"
            >
              Admin Events
            </Link>
          )}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
            {isAuthenticated && user ? (
              <>
                <span className="text-slate-600 font-medium">{user.name}</span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Logout
                </button>
              </>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  to="/login"
                  onClick={() => setIsMenuOpen(false)}
                  className="font-medium text-slate-700 hover:text-indigo-600"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  onClick={() => setIsMenuOpen(false)}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-700"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
