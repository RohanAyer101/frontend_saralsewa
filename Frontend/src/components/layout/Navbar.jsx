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
                Technician Portal 🛠️
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                className={`mode-btn rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${path.startsWith('/admin') ? 'active' : ''}`}
                onClick={() => go('/admin')}
              >
                Admin Panel 🔐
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
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>

          {user && (
            <button
              type="button"
              className={`icon-btn relative p-2 ${path === '/notifications' ? 'border-royal-900 text-royal-900' : ''}`}
              title="Notifications"
              aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
              onClick={() => go('/notifications')}
            >
              🔔
