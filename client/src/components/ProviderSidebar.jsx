import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * Shared sidebar layout navigation for the Provider Portal.
 */
export default function ProviderSidebar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const links = [
    { to: '/provider/dashboard', label: 'Dashboard', icon: 'dashboard' },
    { to: '/provider/services', label: 'Services', icon: 'handyman' },
    { to: '/provider/requests', label: 'Job Requests', icon: 'work_history' },
    { to: '/provider/profile', label: 'Profile', icon: 'person' },
  ];

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <>
      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-light-surface-card border-b border-light-outline-variant px-gutter-md h-16 flex items-center justify-between gap-gutter-md">
        <Link to="/" className="inline-flex items-center gap-gutter-sm">
          <span className="w-9 h-9 rounded-md bg-deep-blue text-on-deep-blue flex items-center justify-center">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              home_repair_service
            </span>
          </span>
          <span className="font-headline text-headline-md text-deep-blue">LocalFix</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Open provider menu"
          aria-expanded={mobileOpen}
          className="inline-flex items-center justify-center w-11 h-11 rounded text-light-on-surface hover:bg-light-surface-subtle"
        >
          <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
            {mobileOpen ? 'close' : 'menu'}
          </span>
        </button>
      </header>

      {/* Sidebar */}
      <aside
        className={`${
          mobileOpen ? 'flex' : 'hidden'
        } lg:flex lg:w-64 shrink-0 lg:min-h-screen bg-light-surface-card border-r border-light-outline-variant p-gutter-lg flex-col justify-between gap-gutter-xl`}
      >
        <div className="flex flex-col gap-gutter-xl">
          <Link to="/" className="hidden lg:inline-flex items-center gap-gutter-sm">
            <span className="w-10 h-10 rounded-md bg-deep-blue text-on-deep-blue flex items-center justify-center">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                home_repair_service
              </span>
            </span>
            <div className="flex flex-col">
              <span className="font-headline text-headline-md text-deep-blue leading-none">
                LocalFix
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Provider Portal
              </span>
            </div>
          </Link>

          <nav aria-label="Provider navigation" className="flex flex-col gap-gutter-xs">
            {links.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `min-h-[44px] px-gutter-md py-gutter-sm rounded font-label text-label-lg inline-flex items-center gap-gutter-sm transition-colors duration-150 ${
                    isActive
                      ? 'bg-deep-blue-tint text-deep-blue'
                      : 'text-light-on-surface-variant hover:bg-light-surface hover:text-deep-blue'
                  }`
                }
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Provider Identity & Logout */}
        <div className="pt-gutter-md border-t border-light-outline-variant flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            {user?.photo_path ? (
              <img
                src={`${(import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '')}/${user.photo_path}`}
                alt=""
                className="w-10 h-10 rounded-full object-cover border border-light-outline-variant shrink-0"
              />
            ) : (
              <span className="w-10 h-10 rounded-full bg-deep-blue-tint text-deep-blue flex items-center justify-center font-label text-label-md shrink-0">
                {user?.full_name ? (
                  user.full_name.slice(0, 2).toUpperCase()
                ) : (
                  <span className="material-symbols-outlined" aria-hidden="true">
                    person
                  </span>
                )}
              </span>
            )}
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-md text-light-on-surface truncate">
                {user?.full_name || 'Name not provided'}
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant truncate">
                {user?.provider?.skills || 'Skills not listed'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[40px] px-gutter-md rounded border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface font-label text-label-md inline-flex items-center justify-center gap-gutter-xs"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              logout
            </span>
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
}
