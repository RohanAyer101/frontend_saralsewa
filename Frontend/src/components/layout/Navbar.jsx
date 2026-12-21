import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext.jsx';
import { useModal } from '../../context/ModalContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { fetchNotifications } from '../../features/notifications/notificationsApi.js';
import { queryKeys } from '../../lib/queryKeys.js';
import { ROLE_LABELS } from '../../lib/constants.js';
import { initials } from '../../lib/formatters.js';
import {
  RiArrowDownSLine,
  RiChat3Line,
  RiFileList3Line,
  RiHomeLine,
  RiKeyLine,
  RiLogoutBoxRLine,
  RiMenuLine,
  RiMoonLine,
  RiNotification3Line,
  RiShieldKeyholeLine,
  RiSunLine,
  RiToolsLine,
  RiUserLine
} from 'react-icons/ri';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { openAuth, openHelp } = useModal();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuRef = useRef(null);

  const { data: notificationData } = useQuery({
    queryKey: queryKeys.notifications,
    queryFn: fetchNotifications,
    enabled: Boolean(user),
    refetchInterval: 45000
  });
  const unreadCount = notificationData?.unreadCount || 0;

  useEffect(() => {
    setMenuOpen(false);
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onPointerDown = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  const go = (path) => {
    setMenuOpen(false);
    setMobileOpen(false);
    navigate(path);
  };

  const handleLogout = async () => {
    await logout();
    setMenuOpen(false);
    setMobileOpen(false);
    showToast('You have been signed out.', 'info');
    navigate('/');
  };

  const path = location.pathname;
  const isAdmin = user?.role === 'ADMIN';
  const isProvider = user?.role === 'PROVIDER';
  const isCustomer = user?.role === 'CUSTOMER';

  const navLinkClass = ({ isActive }) =>
    `nav-link text-sm font-medium transition-colors ${isActive ? 'active text-royal-900 dark:text-blue-400 font-bold' : 'text-slate-600 dark:text-slate-300 hover:text-royal-900'}`;

  return (
    <nav className="navbar sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
      <div className="container nav-inner flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Link to="/" className="brand-logo-container flex select-none items-center gap-3" aria-label="Saral Sewa home">
          <img src="/assets/logo.png" className="brand-logo-img h-10 w-10 object-contain" alt="Saral Sewa Logo" />
          <div className="flex flex-col">
            <span className="font-heading text-xl font-black tracking-tight text-royal-900 dark:text-blue-400">
              Saral Sewa
              <span className="ml-1.5 text-xs font-normal text-slate-500 dark:text-slate-400">सरल सेवा</span>
            </span>
          </div>
        </Link>

        {user && (
          <div
            className="mode-switcher hide-mobile flex items-center gap-1 rounded-xl border border-slate-200/60 bg-slate-100 p-1 shadow-inner dark:border-slate-700/60 dark:bg-slate-800/90"
            role="group"
            aria-label="Portal views"
          >
            <button
              type="button"
              className={`mode-btn rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${!path.startsWith('/technician') && !path.startsWith('/admin') ? 'active' : ''}`}
              onClick={() => go('/')}
            >
              Customer View
            </button>
            {isProvider && (
              <button
                type="button"
                className={`mode-btn rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${path.startsWith('/technician') ? 'active' : ''}`}
                onClick={() => go('/technician')}
              >
                <RiToolsLine className="inline-icon" aria-hidden="true" /> Technician Portal
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                className={`mode-btn rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${path.startsWith('/admin') ? 'active' : ''}`}
                onClick={() => go('/admin')}
              >
                <RiShieldKeyholeLine className="inline-icon" aria-hidden="true" /> Admin Panel
              </button>
            )}
          </div>
        )}

        <ul className="nav-menu hide-mobile flex items-center gap-4">
          <li>
            <NavLink to="/" end className={navLinkClass}>
              Services &amp; Techs
            </NavLink>
          </li>
          {isCustomer && (
            <li>
              <NavLink to="/bookings" className={navLinkClass}>
                My Bookings
              </NavLink>
            </li>
          )}
          {isProvider && (
            <li>
              <NavLink to="/technician" className={navLinkClass}>
                Jobs Dashboard
              </NavLink>
            </li>
          )}
          {isAdmin && (
            <li>
              <NavLink to="/admin" className={navLinkClass}>
                Management Console
              </NavLink>
            </li>
          )}
        </ul>

        <div className="nav-right-controls flex items-center gap-2">
          <button
            type="button"
            className="icon-btn p-2"
            title="Toggle Light/Dark Theme"
            aria-label="Toggle light and dark theme"
            onClick={toggleTheme}
          >
            {theme === 'dark' ? (
              <RiSunLine className="h-5 w-5" aria-hidden="true" />
            ) : (
              <RiMoonLine className="h-5 w-5" aria-hidden="true" />
            )}
          </button>

          {user && (
            <button
              type="button"
              className={`icon-btn relative p-2 ${path === '/notifications' ? 'border-royal-900 text-royal-900' : ''}`}
              title="Notifications"
              aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
              onClick={() => go('/notifications')}
            >
              <RiNotification3Line className="inline-icon" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="notification-dot" aria-hidden="true">
                  {unreadCount > 9 ? '9+' : ''}
                </span>
              )}
            </button>
          )}

          {user ? (
            <div className="user-dropdown-wrapper relative" ref={menuRef}>
              <button
                type="button"
                className="user-avatar-badge flex items-center gap-2 rounded-full p-1.5"
                onClick={() => setMenuOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
              >
                <span className="avatar-circle">{initials(user.fullName)}</span>
                <span className="user-first-name hide-mobile">{user.fullName?.split(' ')[0]}</span>
                <RiArrowDownSLine className="h-4 w-4 text-slate-400" aria-hidden="true" />
              </button>
              <div className={`user-dropdown-menu ${menuOpen ? 'open' : ''}`} role="menu">
                <div className="dropdown-header">
                  <div className="font-bold text-slate-900 dark:text-white">{user.fullName}</div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{user.email}</div>
                  <span
                    className={`badge mt-2 inline-block ${user.role === 'ADMIN' ? 'badge-danger' : user.role === 'PROVIDER' ? 'badge-warning' : 'badge-info'}`}
                  >
                    {ROLE_LABELS[user.role] || user.role}
                  </span>
                </div>
                <div className="py-1">
                  <button type="button" className="dropdown-item w-full text-left" onClick={() => go('/profile')}>
                    <RiUserLine className="inline-icon" aria-hidden="true" /> Profile &amp; Settings
                  </button>
                  {isCustomer && (
                    <button type="button" className="dropdown-item w-full text-left" onClick={() => go('/bookings')}>
                      <RiFileList3Line className="inline-icon" aria-hidden="true" /> My Service Bookings
                    </button>
                  )}
                  {isProvider && (
                    <button type="button" className="dropdown-item w-full text-left" onClick={() => go('/technician')}>
                      <RiToolsLine className="inline-icon" aria-hidden="true" /> Technician Dashboard
                    </button>
                  )}
                  {isAdmin && (
                    <button type="button" className="dropdown-item w-full text-left" onClick={() => go('/admin')}>
                      <RiShieldKeyholeLine className="inline-icon" aria-hidden="true" /> Admin Console
                    </button>
                  )}
                  <button type="button" className="dropdown-item w-full text-left" onClick={() => go('/notifications')}>
                    <RiNotification3Line className="inline-icon" aria-hidden="true" /> Notifications ({unreadCount})
                  </button>
                  <button
                    type="button"
                    className="dropdown-item w-full text-left"
                    onClick={() => {
                      setMenuOpen(false);
                      openHelp();
                    }}
                  >
                    <RiChat3Line className="inline-icon" aria-hidden="true" /> 24/7 Helpline &amp; FAQ
                  </button>
                </div>
                <div className="dropdown-divider" />
                <button
                  type="button"
                  className="dropdown-item logout-link w-full text-left font-semibold text-red-600"
                  onClick={handleLogout}
                >
                  <RiLogoutBoxRLine className="inline-icon" aria-hidden="true" /> Sign Out
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-sm rounded-xl px-4 py-2 text-xs font-bold shadow-md"
              onClick={() => openAuth('LOGIN')}
            >
              <RiKeyLine className="inline-icon" aria-hidden="true" /> Sign In / Register
            </button>
          )}

          <button
            type="button"
            className="icon-btn show-mobile p-2 md:hidden"
            aria-label="Open navigation menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((open) => !open)}
          >
            <RiMenuLine className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="mobile-drawer open fade-in fixed inset-y-0 right-0 top-16 z-50 w-80 max-w-[85vw] overflow-y-auto border-l border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-5 flex items-center justify-between">
            <span className="text-lg font-bold text-slate-900 dark:text-white">Navigation Menu</span>
            <button type="button" className="modal-close" onClick={() => setMobileOpen(false)} aria-label="Close menu">
              ×
            </button>
          </div>
          <div className="flex flex-col gap-2">
            <button type="button" className="mobile-nav-link text-left" onClick={() => go('/')}>
              <RiHomeLine className="inline-icon" aria-hidden="true" /> Services &amp; Technicians
            </button>
            {isCustomer && (
              <button type="button" className="mobile-nav-link text-left" onClick={() => go('/bookings')}>
                <RiFileList3Line className="inline-icon" aria-hidden="true" /> My Bookings
              </button>
            )}
            {isProvider && (
              <button type="button" className="mobile-nav-link text-left" onClick={() => go('/technician')}>
                <RiToolsLine className="inline-icon" aria-hidden="true" /> Technician Portal
              </button>
            )}
            {isAdmin && (
              <button type="button" className="mobile-nav-link text-left" onClick={() => go('/admin')}>
                <RiShieldKeyholeLine className="inline-icon" aria-hidden="true" /> Admin Console
              </button>
            )}
            {user ? (
              <>
                <button type="button" className="mobile-nav-link text-left" onClick={() => go('/profile')}>
                  <RiUserLine className="inline-icon" aria-hidden="true" /> Profile &amp; Settings
                </button>
                <button type="button" className="mobile-nav-link text-left" onClick={() => go('/notifications')}>
                  <RiNotification3Line className="inline-icon" aria-hidden="true" /> Notifications ({unreadCount})
                </button>
                <button
                  type="button"
                  className="mobile-nav-link text-left"
                  onClick={() => {
                    setMobileOpen(false);
                    openHelp();
                  }}
                >
                  <RiChat3Line className="inline-icon" aria-hidden="true" /> Helpline &amp; FAQ
                </button>
                <button type="button" className="mobile-nav-link text-left font-semibold text-red-600" onClick={handleLogout}>
                  <RiLogoutBoxRLine className="inline-icon" aria-hidden="true" /> Sign Out
                </button>
              </>
            ) : (
              <button
                type="button"
                className="mobile-nav-link text-left font-bold text-royal-900 dark:text-blue-400"
                onClick={() => {
                  setMobileOpen(false);
                  openAuth('LOGIN');
                }}
              >
                <RiKeyLine className="inline-icon" aria-hidden="true" /> Sign In / Register
              </button>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
