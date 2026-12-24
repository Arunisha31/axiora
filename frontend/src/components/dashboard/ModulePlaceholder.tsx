import { useLocation } from 'react-router-dom';
import { flattenNavigation, ROLE_NAVIGATION } from '../../config/navigation';
import type { ApplicationRole } from '../../config/roles';

export default function ModulePlaceholder({ role }: { role: ApplicationRole }) {
  const location = useLocation();
  const nav = [...flattenNavigation(ROLE_NAVIGATION[role])]
    .sort((a, b) => b.path.length - a.path.length)
    .find((entry) => location.pathname === entry.path || location.pathname.startsWith(`${entry.path}/`));
  const title = nav?.label ?? 'Module';
  return (
    <section className="dashboard-module-placeholder">
      <div className="dashboard-welcome">
        <div><span>Module placeholder</span><h2>{title}</h2><p>This module is reserved for a future Phase 3.4 implementation.</p></div>
        <span className="dashboard-status">In development</span>
      </div>
      <section className="dashboard-empty"><strong>{title}</strong><p>Business functionality will be available here in a later phase.</p></section>
    </section>
  );
}
