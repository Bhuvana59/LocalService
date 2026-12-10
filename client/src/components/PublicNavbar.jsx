import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth, getRedirectPathByRole } from '../context/AuthContext';

/**
 * Shared top navigation bar for public pages (Home, Services, FAQ, Contact).
 */
export default function PublicNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();

  const navLinks = [
    { to: '/', label: 'Home' },
    { to: '/services', label: 'Services' },
    { to: '/faq', label: 'FAQ' },
    { to: '/contact', label: 'Contact' },
  ];

  function handleLogout() {
    logout();
    setMobileOpen(false);
    navigate('/login');
  }

  return (
    <header className="sticky top-0 z-30 bg-light-surface-card border-b border-light-outline-variant">
      <div className="max-w-[1200px] mx-auto px-gutter-md sm:px-gutter-lg h-[72px] flex items-center justify-between gap-gutter-md">
        {/* Brand Logo */}
        <Link
          to="/"
          className="inline-flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-blue rounded"
        >
          <span className="w-10 h-10 rounded-md bg-deep-blue text-on-deep-blue flex items-center justify-center">
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              home_repair_service
            </span>
          </span>
          <span className="font-headline text-headline-md text-deep-blue">
            LocalFix
          </span>
        </Link>

        {/* Desktop Nav Links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-gutter-lg">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `font-label text-label-lg transition-colors duration-150 ${
                  isActive
                    ? 'text-deep-blue'
                    : 'text-light-on-surface-variant hover:text-deep-blue'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Auth CTA & Mobile Menu Toggle */}
        <div className="flex items-center gap-gutter-sm">
          {isAuthenticated && user ? (
            <div className="hidden sm:flex items-center gap-gutter-sm">
              <Link
                to={getRedirectPathByRole(user.role)}
                className="font-label text-label-md text-deep-blue hover:underline px-gutter-sm"
              >
                {user.full_name} ({user.role})
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center justify-center min-h-[44px] px-gutter-md py-gutter-sm rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-subtle font-label text-label-md"
              >
                Logout
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="hidden sm:inline-flex items-center justify-center min-h-[44px] px-gutter-lg py-gutter-sm rounded bg-deep-blue text-on-deep-blue hover:bg-light-on-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-blue focus-visible:ring-offset-2 transition-colors duration-150"
            >
              <span className="font-label text-label-lg">Login / Register</span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded text-light-on-surface hover:bg-light-surface-subtle"
          >
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              {mobileOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="md:hidden border-t border-light-outline-variant bg-light-surface-card px-gutter-md py-gutter-md flex flex-col gap-gutter-sm">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `min-h-[44px] px-gutter-md rounded flex items-center font-label text-label-lg ${
                  isActive
                    ? 'bg-deep-blue-tint text-deep-blue'
                    : 'text-light-on-surface-variant hover:bg-light-surface'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          {isAuthenticated && user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[44px] px-gutter-md rounded bg-light-surface-subtle text-light-on-surface font-label text-label-lg text-left"
            >
              Logout ({user.full_name})
            </button>
          ) : (
            <Link
              to="/login"
              onClick={() => setMobileOpen(false)}
              className="min-h-[44px] px-gutter-md rounded bg-deep-blue text-on-deep-blue font-label text-label-lg flex items-center justify-center"
            >
              Login / Register
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
