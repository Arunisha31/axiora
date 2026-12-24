import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import Icon from '../components/dashboard/Icon';
import { ROLE_NAVIGATION } from '../config/navigation';
import { ROLE_LABELS, type ApplicationRole } from '../config/roles';

type Props = {
  role: ApplicationRole;
  employeeName?: string;
  onLogout: () => void;
  children: ReactNode;
};

export default function DashboardLayout({ role, employeeName, onLogout, children }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const items = ROLE_NAVIGATION[role];
  const active = [...items]
    .sort((a, b) => b.path.length - a.path.length)
    .find((item) => location.pathname === item.path || location.pathname.startsWith(`${item.path}/`));
  const basePath: Record<ApplicationRole, string> = {
    ORG_ADMIN: '/dashboard/admin',
    HR: '/dashboard/hr',
    RECEPTIONIST: '/dashboard/receptionist',
    DOCTOR: '/dashboard/doctor',
    NURSE: '/dashboard/nurse',
    MANAGER: '/dashboard/manager',
  };

  useEffect(() => setMobileOpen(false), [location.pathname]);

  return (
    <div className={`dashboard-shell${collapsed ? ' is-collapsed' : ''}`}>
      {mobileOpen && <button className="dashboard-backdrop" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <aside className={`dashboard-sidebar${mobileOpen ? ' is-mobile-open' : ''}`}>
        <div className="dashboard-brand">
          <img src="/favicon.svg" alt="" />
          <span>AXIORA</span>
        </div>
        <nav className="dashboard-nav" aria-label="Dashboard navigation">
          {items.map((item) => (
            <NavLink key={item.path} to={item.path} end={item.path === basePath[role]}>
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <button className="dashboard-sidebar-logout" type="button" onClick={onLogout}>
          <Icon name="settings" /><span>Sign out</span>
        </button>
      </aside>

      <div className="dashboard-workspace">
        <header className="dashboard-topbar">
          <button className="dashboard-menu-button" type="button" aria-label="Toggle sidebar" onClick={() => {
            if (window.matchMedia('(max-width: 820px)').matches) setMobileOpen((open) => !open);
            else setCollapsed((value) => !value);
          }}>☰</button>
          <div className="dashboard-page-heading">
            <div className="dashboard-breadcrumb"><span>Dashboard</span>{active && <><b>/</b><span>{active.label}</span></>}</div>
            <h1>{active?.label ?? `${ROLE_LABELS[role]} Dashboard`}</h1>
          </div>
          <label className="dashboard-search">
            <span aria-hidden="true">⌕</span>
            <input type="search" placeholder="Search" aria-label="Search" />
          </label>
          <button className="dashboard-notification" type="button" aria-label="Notifications">●</button>
          <div className="dashboard-profile">
            <button type="button" onClick={() => setProfileOpen((open) => !open)} aria-expanded={profileOpen}>
              <span className="dashboard-avatar">{(employeeName ?? 'AX').slice(0, 2).toUpperCase()}</span>
              <span className="dashboard-profile-copy"><strong>{employeeName || 'AXIORA Employee'}</strong><small>{ROLE_LABELS[role]}</small></span>
            </button>
            {profileOpen && (
              <div className="dashboard-profile-menu">
                <button type="button" onClick={() => navigate(location.pathname)}>Profile</button>
                <button type="button" onClick={onLogout}>Sign out</button>
              </div>
            )}
          </div>
        </header>
        <main className="dashboard-content">{children}</main>
      </div>
    </div>
  );
}
