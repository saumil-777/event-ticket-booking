import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/events');
  }

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
      <nav className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link
            to="/events"
            className="text-lg font-bold tracking-tight text-indigo-600 hover:text-indigo-700"
          >
            EventBook
          </Link>
          <div className="flex items-center gap-4 text-sm font-medium">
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

        <div className="flex items-center gap-3 text-sm">
          {isAuthenticated && user ? (
            <>
              <span className="text-slate-600 hidden sm:inline">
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
      </nav>
    </header>
  );
}
