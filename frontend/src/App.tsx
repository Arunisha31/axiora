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
import PlaceholderDashboard from './dashboards/PlaceholderDashboard';
import { isApplicationRole, ROLE_DASHBOARD_PATH, ROLE_LABELS, type ApplicationRole } from './config/roles';
import './App.css';

const keycloak = new Keycloak({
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
  organizations: Array<{ id: string; name: string }>;
  activeOrganizationId: string | null;
  selectOrganization: (id: string) => void;
  organizationsReady: boolean;
  organizationsError: string | null;
  roles: ApplicationRole[];
  permissions: string[];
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
  const [organizations, setOrganizations] = useState<Array<{ id: string; name: string }>>([]);
  const [organizationsReady, setOrganizationsReady] = useState(false);
  const [organizationsError, setOrganizationsError] = useState<string | null>(null);
  const [activeOrganizationId, setActiveOrganizationId] = useState<string | null>(sessionStorage.getItem('axiora-active-organization'));
  const [roles, setRoles] = useState<ApplicationRole[]>([]);
  const [permissions, setPermissions] = useState<string[]>([]);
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
    setOrganizationsReady(false);
    setOrganizationsError(null);
    void fetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api'}/auth/me`, {
      headers: { Authorization: `Bearer ${keycloak.token}` },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Authentication profile request failed (${response.status})`);
        return response.json();
      })
      .then((profile) => {
        setOrganizations(profile?.organizations ?? []);
        setRoles(Array.isArray(profile?.roles) ? profile.roles.filter(isApplicationRole) : []);
        setPermissions(Array.isArray(profile?.permissions) ? profile.permissions : []);
        setOrganizationsReady(true);
      })
      .catch((error) => {
        setOrganizations([]);
        setRoles([]);
        setPermissions([]);
        setOrganizationsReady(true);
        setOrganizationsError(error instanceof Error ? error.message : 'Unable to load organization memberships.');
      });
  }, [authenticated]);

  useEffect(() => {
    if (!organizationsReady) return;
    if (activeOrganizationId && !organizations.some((organization) => organization.id === activeOrganizationId)) {
      sessionStorage.removeItem('axiora-active-organization');
      setActiveOrganizationId(null);
    }
  }, [organizationsReady, organizations, activeOrganizationId]);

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
    void keycloak.logout({ redirectUri: `${window.location.origin}/` });
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    ready, authenticated, login, logout, ensureSession, authError, organizations,
    activeOrganizationId, organizationsReady, organizationsError,
    selectOrganization: (id) => {
      sessionStorage.setItem('axiora-active-organization', id);
      setActiveOrganizationId(id);
    },
    roles, permissions, activeRole,
    selectRole: (role) => {
      if (!roles.includes(role)) return;
      sessionStorage.setItem('axiora-active-role', role);
      setActiveRole(role);
    },
  }), [ready, authenticated, login, logout, ensureSession, authError, organizations, organizationsReady, organizationsError, activeOrganizationId, roles, permissions, activeRole]);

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
  if (!auth.activeOrganizationId) return <Navigate to="/organizations" replace />;
  return children;
}

function RoleGuard({ role, children }: { role: ApplicationRole; children: ReactNode }) {
  const auth = useAuth();
  if (auth.roles.length === 0) return <Navigate to="/access-denied" replace />;
  if (!auth.roles.includes(role)) return <Navigate to="/access-denied" replace />;
  if (auth.activeRole !== role) return <Navigate to="/dashboard" replace />;
  return <ProtectedRoute>{children}</ProtectedRoute>;
}

function OrganizationSelectionPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!auth.authenticated) return;
    if (!auth.organizationsReady || auth.organizationsError) return;
    if (auth.organizations.length === 1) {
      auth.selectOrganization(auth.organizations[0].id);
      navigate('/dashboard', { replace: true });
    }
  }, [auth.authenticated, auth.organizationsReady, auth.organizationsError, auth.organizations, auth.selectOrganization, navigate]);
  if (!auth.authenticated) return <Navigate to="/login" replace />;
  if (!auth.organizationsReady) return <main className="page-state">Loading organizations...</main>;
  if (auth.organizationsError) {
    return (
      <main className="auth-card organization-selection">
        <h1>Organization unavailable</h1>
        <p>AXIORA could not verify your organization memberships. Contact an administrator or try again.</p>
      </main>
    );
  }
  if (auth.organizations.length === 0) {
    return (
      <main className="auth-card organization-selection">
        <h1>No organization membership</h1>
        <p>No verified organization memberships are available. Contact your AXIORA organization administrator or account administrator to be assigned.</p>
        <button type="button" onClick={auth.logout}>Sign out</button>
      </main>
    );
  }
  if (auth.organizations.length === 1) return <main className="page-state">Opening your organization...</main>;
  return (
    <main className="auth-card organization-selection">
      <h1>Select organization</h1>
      {auth.organizations.map((organization) => (
        <button key={organization.id} onClick={() => {
          auth.selectOrganization(organization.id);
          navigate('/dashboard', { replace: true });
        }}>{organization.name}</button>
      ))}
    </main>
  );
}

function RoleSelectionPage() {
  const auth = useAuth();
  if (auth.roles.length === 0) return <Navigate to="/access-denied" replace />;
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
  if (auth.roles.length === 0) return <Navigate to="/access-denied" replace />;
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
  return (
    <>
      <PlaceholderDashboard title={`${ROLE_LABELS[role]} Dashboard`} />
      <main className="dashboard"><button onClick={auth.logout}>Sign out</button></main>
    </>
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
          <Route path="/organizations" element={<OrganizationSelectionPage />} />
          <Route path="/access-denied" element={<AccessDenied />} />
          <Route path="/dashboard" element={<ProtectedRoute><DashboardRouter /></ProtectedRoute>} />
          <Route path="/dashboard/admin" element={<RoleGuard role="ORG_ADMIN"><DashboardShell role="ORG_ADMIN" /></RoleGuard>} />
          <Route path="/dashboard/hr" element={<RoleGuard role="HR"><DashboardShell role="HR" /></RoleGuard>} />
          <Route path="/dashboard/receptionist" element={<RoleGuard role="RECEPTIONIST"><DashboardShell role="RECEPTIONIST" /></RoleGuard>} />
          <Route path="/dashboard/doctor" element={<RoleGuard role="DOCTOR"><DashboardShell role="DOCTOR" /></RoleGuard>} />
          <Route path="/dashboard/nurse" element={<RoleGuard role="NURSE"><DashboardShell role="NURSE" /></RoleGuard>} />
          <Route path="/dashboard/manager" element={<RoleGuard role="MANAGER"><DashboardShell role="MANAGER" /></RoleGuard>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
