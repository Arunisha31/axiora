import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Keycloak from 'keycloak-js';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import Highlights from './components/Highlights';
import Features from './components/Features';
import Footer from './components/Footer';
import AboutSection from './components/AboutSection';
import AuthLoading from './components/AuthLoading';
import AccessDenied from './pages/AccessDenied';
import RoleRequest from './pages/RoleRequest';
import PlaceholderDashboard from './dashboards/PlaceholderDashboard';
import DashboardLayout from './layouts/DashboardLayout';
import PermissionGuard from './guards/PermissionGuard';
import ModulePlaceholder from './components/dashboard/ModulePlaceholder';
import HROverview from './modules/hr/pages/HROverview';
import { resolveActiveOrganization, type OrganizationMembership } from './auth/organization-context';
import './styles/dashboard.css';
import { isApplicationRole, ROLE_DASHBOARD_PATH, ROLE_LABELS, type ApplicationRole } from './config/roles';
import './App.css';

export const keycloak = new Keycloak({
  url: import.meta.env.VITE_KEYCLOAK_URL ?? 'http://localhost:8080',
  realm: import.meta.env.VITE_KEYCLOAK_REALM ?? 'axiora',
  clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID ?? 'axiora-frontend',
});

type AuthContextValue = {
  ready: boolean;
  authenticated: boolean;
  login: () => Promise<void>;
  logout: () => void;
  ensureSession: () => Promise<boolean>;
  authError: string | null;
  roles: ApplicationRole[];
  rolesReady: boolean;
  rolesError: string | null;
  permissions: string[];
  employeeName: string | null;
  organizations: OrganizationMembership[];
  organizationsReady: boolean;
  organizationsError: string | null;
  activeOrganizationId: string | null;
  selectOrganization: (organizationId: string) => void;
  activeRole: ApplicationRole | null;
  selectRole: (role: ApplicationRole) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);
let sessionInitialization: Promise<boolean> | null = null;

function AuthProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [ready, setReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [roles, setRoles] = useState<ApplicationRole[]>([]);
  const [rolesReady, setRolesReady] = useState(false);
  const [rolesError, setRolesError] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [employeeName, setEmployeeName] = useState<string | null>(null);
  const [organizations, setOrganizations] = useState<OrganizationMembership[]>([]);
  const [organizationsReady, setOrganizationsReady] = useState(false);
  const [organizationsError, setOrganizationsError] = useState<string | null>(null);
  const [activeOrganizationId, setActiveOrganizationId] = useState<string | null>(null);
  const [activeRole, setActiveRole] = useState<ApplicationRole | null>(() => {
    const stored = sessionStorage.getItem('axiora-active-role');
    return isApplicationRole(stored) ? stored : null;
  });

  const ensureSession = useCallback(async (): Promise<boolean> => {
    if (sessionInitialization) return sessionInitialization;
    sessionInitialization = (async () => {
      try {
        const loggedIn = await keycloak.init({ onLoad: 'check-sso', pkceMethod: 'S256', checkLoginIframe: false });
        setAuthenticated(loggedIn);
        setReady(true);
        setAuthError(null);
        if (loggedIn) {
          try { await keycloak.loadUserProfile(); } catch { /* profile is optional */ }
        }
        return loggedIn;
      } catch {
        sessionInitialization = null;
        setAuthenticated(false);
        setReady(true);
        setAuthError('Unable to initialize authentication. Check the Keycloak URL and realm configuration.');
        return false;
      }
    })();
    return sessionInitialization;
  }, []);

  useEffect(() => {
    if (!['/', '/organization-registration'].includes(location.pathname)) void ensureSession();
  }, [ensureSession, location.pathname]);

  useEffect(() => {
    if (!authenticated) return;
    const interval = window.setInterval(() => {
      void keycloak.updateToken(30).catch(() => keycloak.login());
    }, 20_000);
    return () => window.clearInterval(interval);
  }, [authenticated]);

  useEffect(() => {
    if (!authenticated) return;
    setRolesReady(false);
    setRolesError(null);
    setOrganizationsReady(false);
    setOrganizationsError(null);
    setOrganizations([]);
    setActiveOrganizationId(null);
    void (async () => {
      try {
        await keycloak.updateToken(30);
      } catch {
        setRolesError('Keycloak access token could not be refreshed.');
        setRolesReady(true);
        return;
      }
      if (!keycloak.token) {
        setRolesError('Keycloak did not provide an access token.');
        setRolesReady(true);
        return;
      }
      return fetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api'}/auth/me`, {
        headers: { Authorization: `Bearer ${keycloak.token}` },
      });
    })()
      .then(async (response) => {
        if (!response) return null;
        if (!response.ok) throw new Error(`Authentication profile request failed (${response.status})`);
        return response.json();
      })
      .then((profile) => {
        if (!profile) return;
        setRoles(Array.isArray(profile?.roles) ? profile.roles.filter(isApplicationRole) : []);
        setPermissions(Array.isArray(profile?.permissions) ? profile.permissions : []);
        setEmployeeName(typeof profile?.name === 'string' ? profile.name : null);
        const membershipDataAvailable = profile?.organizationMembershipsAvailable !== false && Array.isArray(profile?.organizations);
        const verifiedOrganizations = membershipDataAvailable
          ? profile.organizations.filter((organization: unknown): organization is OrganizationMembership =>
            typeof organization === 'object' && organization !== null &&
            typeof (organization as OrganizationMembership).id === 'string' &&
            typeof (organization as OrganizationMembership).name === 'string')
          : [];
        setOrganizations(verifiedOrganizations);
        const selectedOrganizationId = resolveActiveOrganization(
          verifiedOrganizations,
          membershipDataAvailable ? sessionStorage.getItem('axiora-active-organization') : null,
        );
        if (selectedOrganizationId) sessionStorage.setItem('axiora-active-organization', selectedOrganizationId);
        else sessionStorage.removeItem('axiora-active-organization');
        setActiveOrganizationId(selectedOrganizationId);
        setOrganizationsError(membershipDataAvailable ? null : 'The server could not verify organization memberships. Refresh and try again.');
        setOrganizationsReady(true);
        setRolesReady(true);
      })
      .catch((error) => {
        setRoles([]);
        setPermissions([]);
        setRolesError(error instanceof Error ? error.message : 'Unable to verify application roles.');
        setOrganizations([]);
        setActiveOrganizationId(null);
        sessionStorage.removeItem('axiora-active-organization');
        setOrganizationsError(error instanceof Error ? error.message : 'Unable to verify organization memberships.');
        setOrganizationsReady(true);
        setRolesReady(true);
      });
  }, [authenticated]);

  useEffect(() => {
    if (activeRole && !roles.includes(activeRole)) {
      sessionStorage.removeItem('axiora-active-role');
      setActiveRole(null);
    }
  }, [activeRole, roles]);

  const login = useCallback(async () => {
    if (!window.isSecureContext) {
      setAuthError('Secure sign-in requires HTTPS or localhost.');
      return;
    }
    const loggedIn = await ensureSession();
    if (loggedIn) {
      window.location.assign('/dashboard');
      return;
    }
    await keycloak.login({ redirectUri: `${window.location.origin}/dashboard` });
  }, [ensureSession]);

  const logout = useCallback(() => {
    sessionStorage.removeItem('axiora-active-role');
    sessionStorage.removeItem('axiora-active-organization');
    void keycloak.logout({ redirectUri: `${window.location.origin}/` });
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    ready, authenticated, login, logout, ensureSession, authError,
    rolesReady, rolesError, employeeName, organizations, organizationsReady,
    organizationsError, activeOrganizationId,
    roles, permissions, activeRole,
    selectOrganization: (organizationId) => {
      if (!organizations.some(({ id }) => id === organizationId)) return;
      sessionStorage.setItem('axiora-active-organization', organizationId);
      setActiveOrganizationId(organizationId);
    },
    selectRole: (role) => {
      if (!roles.includes(role)) return;
      sessionStorage.setItem('axiora-active-role', role);
      setActiveRole(role);
    },
  }), [ready, authenticated, login, logout, ensureSession, authError, rolesReady, rolesError, employeeName, organizations, organizationsReady, organizationsError, activeOrganizationId, roles, permissions, activeRole]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

function PublicHomepage() {
  const navigate = useNavigate();
  return (
    <div className="public-site">
      <Navbar onLogin={() => navigate('/login')} />
      <main><Hero /><Highlights /><Features /><AboutSection /></main>
      <Footer />
    </div>
  );
}

function LoginPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const loginStarted = useRef(false);
  useEffect(() => {
    if (window.isSecureContext && auth.ready && !auth.authenticated && !loginStarted.current) {
      loginStarted.current = true;
      void auth.login();
    }
  }, [auth.ready, auth.authenticated, auth.login]);
  if (!window.isSecureContext) return <main className="auth-card"><h1>Secure sign-in required</h1><button onClick={() => navigate('/')}>Return home</button></main>;
  if (auth.ready && auth.authenticated) return <Navigate to="/dashboard" replace />;
  if (auth.authError) return <main className="auth-card"><h1>Sign-in unavailable</h1><p>{auth.authError}</p></main>;
  return <AuthLoading />;
}

function ProtectedRoute({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const location = useLocation();
  useEffect(() => { void auth.ensureSession(); }, [auth.ensureSession]);
  if (!auth.ready) return <main className="page-state">Loading session...</main>;
  if (!auth.authenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  return children;
}

function RoleGuard({ role, children }: { role: ApplicationRole; children: ReactNode }) {
  const auth = useAuth();
  if (!auth.rolesReady) return <main className="page-state">Verifying application role...</main>;
  if (auth.roles.length === 0) return <Navigate to="/role-request" replace />;
  if (!auth.roles.includes(role)) return <Navigate to="/access-denied" replace />;
  if (auth.activeRole !== role) return <Navigate to="/dashboard" replace />;
  return <ProtectedRoute>{children}</ProtectedRoute>;
}

function RoleSelectionPage() {
  const auth = useAuth();
  if (auth.roles.length === 0) return <Navigate to="/role-request" replace />;
  if (auth.roles.length === 1) return <Navigate to={ROLE_DASHBOARD_PATH[auth.roles[0]]} replace />;
  return (
    <main className="auth-card">
      <h1>Select dashboard role</h1>
      <p>Choose one assigned role for this session. Elevation is not automatic.</p>
      {auth.roles.map((role) => (
        <button key={role} onClick={() => auth.selectRole(role)}>{ROLE_LABELS[role]}</button>
      ))}
    </main>
  );
}

function DashboardRouter() {
  const auth = useAuth();
  useEffect(() => {
    if (auth.roles.length === 1 && auth.activeRole !== auth.roles[0]) {
      auth.selectRole(auth.roles[0]);
    }
  }, [auth.roles, auth.activeRole, auth.selectRole]);
  if (!auth.rolesReady) return <main className="page-state">Verifying application role...</main>;
  if (auth.rolesError) return <Navigate to="/role-request" replace />;
  if (auth.roles.length === 0) return <Navigate to="/role-request" replace />;
  if (auth.roles.length === 1) {
    if (auth.activeRole !== auth.roles[0]) return <main className="page-state">Selecting assigned role...</main>;
    return <Navigate to={ROLE_DASHBOARD_PATH[auth.roles[0]]} replace />;
  }
  if (!auth.activeRole) return <RoleSelectionPage />;
  if (!auth.roles.includes(auth.activeRole)) return <Navigate to="/access-denied" replace />;
  return <Navigate to={ROLE_DASHBOARD_PATH[auth.activeRole]} replace />;
}

function OrganizationRegistrationPage() {
  return (
    <main className="registration-status">
      <a className="registration-status-brand" href="/">AXIORA</a>
      <section><h1>Organization registration is not available yet</h1><p>AXIORA organization onboarding is not implemented in this project.</p><a className="button button-primary" href="/">Return home</a></section>
    </main>
  );
}

function DashboardShell({ role }: { role: ApplicationRole }) {
  const auth = useAuth();
  const location = useLocation();
  const base = {
    ORG_ADMIN: '/dashboard/admin', HR: '/dashboard/hr', RECEPTIONIST: '/dashboard/receptionist',
    DOCTOR: '/dashboard/doctor', NURSE: '/dashboard/nurse', MANAGER: '/dashboard/manager',
  }[role];
  const isBase = location.pathname === base;
  return (
    <DashboardLayout role={role} permissions={auth.permissions} employeeName={auth.employeeName ?? undefined} onLogout={auth.logout}>
      {isBase && role === 'HR' ? <HROverview /> : isBase ? <PlaceholderDashboard title={`${ROLE_LABELS[role]} Dashboard`} /> : <ModulePlaceholder role={role} />}
    </DashboardLayout>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<PublicHomepage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/organization-registration" element={<OrganizationRegistrationPage />} />
          <Route path="/access-denied" element={<AccessDenied />} />
          <Route path="/role-request" element={<ProtectedRoute><RoleRequest /></ProtectedRoute>} />
          <Route path="/dashboard" element={<ProtectedRoute><DashboardRouter /></ProtectedRoute>} />
          <Route path="/dashboard/admin" element={<RoleGuard role="ORG_ADMIN"><DashboardShell role="ORG_ADMIN" /></RoleGuard>} />
          <Route path="/dashboard/hr" element={<RoleGuard role="HR"><DashboardShell role="HR" /></RoleGuard>} />
          <Route path="/dashboard/receptionist" element={<RoleGuard role="RECEPTIONIST"><DashboardShell role="RECEPTIONIST" /></RoleGuard>} />
          <Route path="/dashboard/doctor" element={<RoleGuard role="DOCTOR"><DashboardShell role="DOCTOR" /></RoleGuard>} />
          <Route path="/dashboard/nurse" element={<RoleGuard role="NURSE"><DashboardShell role="NURSE" /></RoleGuard>} />
          <Route path="/dashboard/manager" element={<RoleGuard role="MANAGER"><DashboardShell role="MANAGER" /></RoleGuard>} />
          <Route path="/dashboard/admin/*" element={<RoleGuard role="ORG_ADMIN"><PermissionGuard role="ORG_ADMIN"><DashboardShell role="ORG_ADMIN" /></PermissionGuard></RoleGuard>} />
          <Route path="/dashboard/hr/*" element={<RoleGuard role="HR"><PermissionGuard role="HR"><DashboardShell role="HR" /></PermissionGuard></RoleGuard>} />
          <Route path="/dashboard/receptionist/*" element={<RoleGuard role="RECEPTIONIST"><PermissionGuard role="RECEPTIONIST"><DashboardShell role="RECEPTIONIST" /></PermissionGuard></RoleGuard>} />
          <Route path="/dashboard/doctor/*" element={<RoleGuard role="DOCTOR"><PermissionGuard role="DOCTOR"><DashboardShell role="DOCTOR" /></PermissionGuard></RoleGuard>} />
          <Route path="/dashboard/nurse/*" element={<RoleGuard role="NURSE"><PermissionGuard role="NURSE"><DashboardShell role="NURSE" /></PermissionGuard></RoleGuard>} />
          <Route path="/dashboard/manager/*" element={<RoleGuard role="MANAGER"><PermissionGuard role="MANAGER"><DashboardShell role="MANAGER" /></PermissionGuard></RoleGuard>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
