import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Activity, Armchair, CalendarDays, ChevronRight, ClipboardList, LayoutDashboard, LogOut, Menu, Shield, Ticket, UserCog, X } from 'lucide-react';
import clsx from 'clsx';
import { useAuthStore } from '../stores/authStore';
import type { Permission } from '../types';
import { Button } from './ui';

const navItems: Array<{ to: string; label: string; icon: typeof Ticket; permission?: Permission; any?: Permission[] }> = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/events', label: 'Browse events', icon: CalendarDays, permission: 'event:view' },
  { to: '/reservations', label: 'My reservations', icon: Ticket, permission: 'reservation:view_own' },
  { to: '/manager/events/new', label: 'Create event', icon: Armchair, permission: 'event:create' },
  { to: '/support/reservations', label: 'Reservation desk', icon: ClipboardList, permission: 'reservation:view_all' },
  { to: '/admin', label: 'Administration', icon: UserCog, permission: 'user:manage' },
  { to: '/analytics', label: 'Analytics', icon: Activity, permission: 'analytics:view' },
];

export default function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuthStore(useShallow((state) => ({ user: state.user, logout: state.logout })));
  const navigate = useNavigate();
  const visibleItems = navItems.filter((item) => !item.permission || (user?.permissions || []).includes(item.permission));
  const doLogout = () => { logout(); navigate('/login', { replace: true }); };

  const sidebar = <>
    <div className="brand-lockup"><div className="brand-mark"><Shield className="h-5 w-5" /></div><div><p className="brand-name">HyperReserve</p><p className="brand-subtitle">INVENTORY CONTROL</p></div></div>
    <div className="sidebar-section-label">WORKSPACE</div>
    <nav className="sidebar-nav" aria-label="Main navigation">
      {visibleItems.map((item) => <NavLink key={item.to} to={item.to} onClick={() => setMobileOpen(false)} className={({ isActive }) => clsx('nav-link', isActive && 'nav-link-active')}>
        <item.icon className="h-[18px] w-[18px]" /><span>{item.label}</span><ChevronRight className="nav-chevron" />
      </NavLink>)}
    </nav>
    <div className="sidebar-bottom"><div className="profile-mini"><div className="avatar">{user?.name?.slice(0, 1).toUpperCase() || 'U'}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-white">{user?.name}</p><p className="truncate text-xs text-slate-400">{(user?.roles || []).join(' · ')}</p></div></div><button className="logout-link" onClick={doLogout}><LogOut className="h-4 w-4" />Sign out</button></div>
  </>;

  return <div className="app-shell">
    <aside className="sidebar-desktop">{sidebar}</aside>
    {mobileOpen && <div className="mobile-sidebar-overlay" onClick={() => setMobileOpen(false)}><aside className="sidebar-mobile" onClick={(event) => event.stopPropagation()}><button className="mobile-sidebar-close" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><X /></button>{sidebar}</aside></div>}
    <div className="app-main">
      <header className="topbar"><div className="flex items-center gap-3"><Button variant="ghost" className="mobile-menu-button" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu /></Button><div className="topbar-context"><span className="text-slate-400">Workspace</span><span className="mx-2 text-slate-300">/</span><span className="font-semibold text-ink-900">HyperReserve</span></div></div><div className="topbar-user"><span className="hidden text-sm text-slate-500 sm:inline">Signed in as</span><span className="topbar-user-name">{user?.name}</span><div className="avatar avatar-light">{user?.name?.slice(0, 1).toUpperCase()}</div></div></header>
      <main className="page-content"><Outlet /></main>
      <footer className="app-footer"><span>HyperReserve · Flash-sale inventory</span><span>Secure reservation workspace</span></footer>
    </div>
  </div>;
}
