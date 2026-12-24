import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { flattenNavigation, ROLE_NAVIGATION } from '../config/navigation';
import type { ApplicationRole } from '../config/roles';
import { useAuth } from '../App';

export default function PermissionGuard({ role, children }: { role: ApplicationRole; children: ReactNode }) {
  const auth = useAuth();
  const location = useLocation();
  const nav = flattenNavigation(ROLE_NAVIGATION[role]).find((entry) =>
    location.pathname === entry.path || location.pathname.startsWith(`${entry.path}/`),
  );
  if (!nav) {
    if (/\/(profile|settings)$/.test(location.pathname)) return <>{children}</>;
    return <Navigate to="/access-denied" replace />;
  }
  if (!nav?.requiredPermissions?.length) return <>{children}</>;
  if (nav.requiredPermissions.every((permission) => auth.permissions.includes(permission))) return <>{children}</>;
  return <Navigate to="/access-denied" replace />;
}
