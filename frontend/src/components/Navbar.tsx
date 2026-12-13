import { Calendar, LogOut, Menu, ShieldCheck, Ticket, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/login');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-2 border-b-2 px-3 py-5 text-sm font-medium transition-colors ${
      isActive
        ? 'border-violet-600 text-violet-700'
        : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
    }`;

  const mobileLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-violet-50 text-violet-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'U';

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          to={isAuthenticated ? '/' : '/login'}
          className="flex items-center gap-2.5 text-slate-900 font-bold text-lg tracking-tight"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600 text-white shadow-sm shadow-violet-200">
            <Ticket className="h-4 w-4" />
          </span>
          <span>Eventora</span>
        </Link>

        {isAuthenticated ? (
          <>
            <nav className="hidden md:flex items-center gap-2" aria-label="Main navigation">
              <NavLink to="/" end className={navLinkClass}>
                <Calendar className="h-4 w-4" />
                Discover Events
              </NavLink>
              <NavLink to="/my-bookings" className={navLinkClass}>
                <Ticket className="h-4 w-4" />
                My Bookings
              </NavLink>
              {isAdmin && (
                <NavLink to="/admin" className={navLinkClass}>
                  <ShieldCheck className="h-4 w-4" />
                  Admin Dashboard
                </NavLink>
              )}
            </nav>

            <div className="hidden md:flex items-center gap-3">
              <div className="flex items-center gap-2.5 rounded-full border border-slate-200 bg-slate-50/80 py-1 pl-1.5 pr-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-violet-100 text-xs font-semibold text-violet-700">
                  {initials}
                </span>
                <div className="text-left">
                  <p className="text-xs font-semibold text-slate-900 leading-none">{user?.name}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-none">{user?.role}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="md:hidden inline-flex items-center justify-center rounded-xl p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </>
        ) : (
          <div className="flex items-center gap-2.5">
            <Link
              to="/login"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-medium text-white shadow-sm shadow-violet-200 hover:bg-violet-700 transition-colors"
            >
              Create account
            </Link>
          </div>
        )}
      </div>

      {isAuthenticated && mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          <NavLink to="/" end className={mobileLinkClass} onClick={() => setMobileOpen(false)}>
            <Calendar className="h-4 w-4" />
            Discover Events
          </NavLink>
          <NavLink
            to="/my-bookings"
            className={mobileLinkClass}
            onClick={() => setMobileOpen(false)}
          >
            <Ticket className="h-4 w-4" />
            My Bookings
          </NavLink>
          {isAdmin && (
            <NavLink to="/admin" className={mobileLinkClass} onClick={() => setMobileOpen(false)}>
              <ShieldCheck className="h-4 w-4" />
              Admin Dashboard
            </NavLink>
          )}
          <div className="pt-3 mt-2 border-t border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-100 text-xs font-semibold text-violet-700">
                {initials}
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900">{user?.name}</p>
                <p className="text-xs text-slate-500">{user?.role}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
