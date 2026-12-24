import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import Icon from '../components/dashboard/Icon';
import { flattenNavigation, ROLE_NAVIGATION, type NavItem } from '../config/navigation';
import { ROLE_LABELS, type ApplicationRole } from '../config/roles';

type Props = {
  role: ApplicationRole;
  permissions: readonly string[];
  employeeName?: string;
  onLogout: () => void;
  children: ReactNode;
};

const basePaths: Record<ApplicationRole, string> = {
  ORG_ADMIN: '/dashboard/admin', HR: '/dashboard/hr', RECEPTIONIST: '/dashboard/receptionist',
  DOCTOR: '/dashboard/doctor', NURSE: '/dashboard/nurse', MANAGER: '/dashboard/manager',
};

export default function DashboardLayout({ role, permissions, employeeName, onLogout, children }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const location = useLocation();
  const navigate = useNavigate();
  const base = basePaths[role];
  const personalItems: NavItem[] = [
    { id: `${role}-profile`, label: 'Profile', path: `${base}/profile`, icon: 'people', order: 90 },
    { id: `${role}-settings`, label: 'Personal Settings', path: `${base}/settings`, icon: 'settings', order: 91 },
  ];
  const items = useMemo(() => {
    const hasPermission = (nav: NavItem) =>
      !nav.requiredPermissions?.length ||
      nav.requiredPermissions.every((permission) => permissions.includes(permission));
    const filter = (nav: NavItem): NavItem | null => {
      const children = nav.children?.map(filter).filter((child): child is NavItem => !!child);
      if (children?.length) return { ...nav, children };
      if (hasPermission(nav)) return { ...nav, children: undefined };
      return null;
    };
    return [
      ...ROLE_NAVIGATION[role].map(filter).filter((nav): nav is NavItem => !!nav),
      ...personalItems,
    ].sort((a, b) => a.order - b.order);
  }, [role, permissions]);
  const allItems = flattenNavigation(items);
  const active = [...allItems].sort((a, b) => b.path.length - a.path.length)
    .find((item) => location.pathname === item.path || location.pathname.startsWith(`${item.path}/`));

  useEffect(() => setMobileOpen(false), [location.pathname]);

  const renderNav = (nav: NavItem, nested = false) => (
    <div className={nested ? 'dashboard-nav-child' : 'dashboard-nav-group'} key={nav.id}>
      {nav.children?.length ? (
        <>
          <button type="button" className="dashboard-nav-group-button" onClick={() => setOpenGroups((open) => ({ ...open, [nav.id]: !open[nav.id] }))}>
            <Icon name={nav.icon} /><span>{nav.label}</span><b>{openGroups[nav.id] ? '⌃' : '⌄'}</b>
          </button>
          {openGroups[nav.id] && <div>{nav.children.map((child) => renderNav(child, true))}</div>}
        </>
      ) : (
        <NavLink to={nav.path} end={nav.path === base}>
          <Icon name={nav.icon} /><span>{nav.label}</span>
        </NavLink>
      )}
    </div>
  );

  return (
    <div className={`dashboard-shell${collapsed ? ' is-collapsed' : ''}`}>
      {mobileOpen && <button className="dashboard-backdrop" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <aside className={`dashboard-sidebar${mobileOpen ? ' is-mobile-open' : ''}`}>
        <div className="dashboard-brand"><img src="/favicon.svg" alt="" /><span>AXIORA</span></div>
        <nav className="dashboard-nav" aria-label="Dashboard navigation">{items.map((nav) => renderNav(nav))}</nav>
        <button className="dashboard-sidebar-logout" type="button" onClick={onLogout}><Icon name="settings" /><span>Sign out</span></button>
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
          <label className="dashboard-search"><span aria-hidden="true">⌕</span><input type="search" placeholder="Search" aria-label="Search" /></label>
          <button className="dashboard-notification" type="button" aria-label="Notifications">●</button>
          <div className="dashboard-profile">
            <button type="button" onClick={() => setProfileOpen((open) => !open)} aria-expanded={profileOpen}>
              <span className="dashboard-avatar">{(employeeName ?? 'AX').slice(0, 2).toUpperCase()}</span>
              <span className="dashboard-profile-copy"><strong>{employeeName || 'AXIORA Employee'}</strong><small>{ROLE_LABELS[role]}</small></span>
            </button>
            {profileOpen && <div className="dashboard-profile-menu">
              <button type="button" onClick={() => navigate(`${base}/profile`)}>Profile</button>
              <button type="button" onClick={() => navigate(`${base}/settings`)}>Personal settings</button>
              <button type="button" onClick={onLogout}>Sign out</button>
            </div>}
          </div>
        </header>
        <main className="dashboard-content">{children}</main>
      </div>
    </div>
  );
}
