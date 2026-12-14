import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * Shared dark-blue sidebar navigation for the Admin Console.
 */
export default function AdminSidebar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const links = [
    { to: '/admin/dashboard', label: 'Dashboard', icon: 'analytics' },
    { to: '/admin/users', label: 'Manage Users', icon: 'group' },
    { to: '/admin/complaints', label: 'Complaints & Refunds', icon: 'flag' },
  ];

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <>
      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-deep-blue text-on-deep-blue px-gutter-md h-16 flex items-center justify-between gap-gutter-md">
        <Link to="/" className="inline-flex items-center gap-gutter-sm">
          <span className="w-9 h-9 shrink-0 rounded-md bg-white flex items-center justify-center">
            <img src="/images/localfix-mark.png" alt="" className="w-full h-full object-contain" />
          </span>
          <span className="flex flex-col">
            <span className="font-headline text-headline-md text-on-deep-blue leading-none">
              Local<span className="text-orange-400">Fix</span>
            </span>
            <span className="font-label text-label-sm text-deep-blue-tint">Admin Console</span>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Open admin menu"
          aria-expanded={mobileOpen}
          className="inline-flex items-center justify-center w-11 h-11 rounded text-on-deep-blue hover:bg-light-on-primary-container"
        >
          <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
            {mobileOpen ? 'close' : 'menu'}
          </span>
        </button>
      </header>

      {/* Dark Blue Left Sidebar */}
      <aside
        className={`${
          mobileOpen ? 'flex' : 'hidden'
        } lg:flex lg:w-64 shrink-0 lg:min-h-screen bg-deep-blue text-on-deep-blue p-gutter-lg flex-col justify-between gap-gutter-xl`}
      >
        <div className="flex flex-col gap-gutter-xl">
          <Link to="/" className="hidden lg:inline-flex items-center gap-gutter-sm">
            <span className="w-10 h-10 shrink-0 rounded-md bg-white flex items-center justify-center">
              <img src="/images/localfix-mark.png" alt="" className="w-full h-full object-contain" />
            </span>
            <span className="flex flex-col">
              <span className="font-headline text-headline-md text-on-deep-blue leading-none">
                Local<span className="text-orange-400">Fix</span>
              </span>
              <span className="font-label text-label-sm text-deep-blue-tint">Admin Console</span>
            </span>
          </Link>

          <nav aria-label="Admin navigation" className="flex flex-col gap-gutter-xs">
            {links.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `min-h-[44px] px-gutter-md py-gutter-sm rounded font-label text-label-lg inline-flex items-center gap-gutter-sm transition-colors duration-150 ${
                    isActive
                      ? 'bg-light-on-primary-container text-on-deep-blue'
                      : 'text-deep-blue-tint hover:bg-light-on-primary-container hover:text-on-deep-blue'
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

        {/* Admin Identity & Logout */}
        <div className="pt-gutter-md border-t border-light-on-primary-container flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="w-10 h-10 rounded-full bg-light-on-primary-container text-on-deep-blue flex items-center justify-center font-label text-label-md shrink-0">
              {user?.full_name ? (
                user.full_name.slice(0, 2).toUpperCase()
              ) : (
                <span className="material-symbols-outlined" aria-hidden="true">
                  person
                </span>
              )}
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-md text-on-deep-blue truncate">
                {user?.full_name || 'Name not provided'}
              </span>
              <span className="font-label text-label-sm text-deep-blue-tint truncate">
                Administrator
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[40px] px-gutter-md rounded border border-deep-blue-tint/40 text-deep-blue-tint hover:bg-light-on-primary-container font-label text-label-md inline-flex items-center justify-center gap-gutter-xs"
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
