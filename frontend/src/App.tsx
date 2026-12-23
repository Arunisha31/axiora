import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import Keycloak from 'keycloak-js';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import './App.css';

const keycloak = new Keycloak({
  url: import.meta.env.VITE_KEYCLOAK_URL ?? 'http://localhost:8080',
  realm: import.meta.env.VITE_KEYCLOAK_REALM ?? 'axiora',
  clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID ?? 'axiora-frontend',
});

type AuthContextValue = {
  ready: boolean;
  authenticated: boolean;
  login: () => void;
  logout: () => void;
  getToken: () => string | undefined;
  organizations: Array<{ id: string; name: string }>;
  activeOrganizationId: string | null;
  selectOrganization: (id: string) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [organizations, setOrganizations] = useState<Array<{ id: string; name: string }>>([]);
  const [activeOrganizationId, setActiveOrganizationId] = useState<string | null>(
    sessionStorage.getItem('axiora-active-organization'),
  );

  useEffect(() => {
    void keycloak
      .init({ onLoad: 'check-sso', pkceMethod: 'S256' })
      .then((loggedIn) => {
        setAuthenticated(loggedIn);
        setReady(true);
        if (loggedIn) {
          void keycloak.loadUserProfile().catch(() => undefined);
        }
      })
      .catch(() => setReady(true));
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    const interval = window.setInterval(() => {
      void keycloak.updateToken(30).catch(() => keycloak.login());
    }, 20_000);
    return () => window.clearInterval(interval);
  }, [authenticated]);

  useEffect(() => {
    if (!authenticated) return;
    const headers = { Authorization: `Bearer ${keycloak.token}` };
    void fetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api'}/auth/me`, { headers })
      .then((response) => (response.ok ? response.json() : null))
      .then((profile) => setOrganizations(profile?.organizations ?? []))
      .catch(() => setOrganizations([]));
  }, [authenticated]);

  const value = useMemo<AuthContextValue>(() => ({
    ready,
    authenticated,
    login: () => void keycloak.login(),
    logout: () => void keycloak.logout({ redirectUri: window.location.origin }),
    getToken: () => keycloak.token,
    organizations,
    activeOrganizationId,
    selectOrganization: (id) => {
      sessionStorage.setItem('axiora-active-organization', id);
      setActiveOrganizationId(id);
    },
  }), [ready, authenticated, organizations, activeOrganizationId]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

function ProtectedRoute({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const location = useLocation();
  if (!auth.ready) return <main className="page-state">Loading session...</main>;
  if (!auth.authenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  if (!auth.activeOrganizationId) return <Navigate to="/organizations" replace />;
  return children;
}

function LoginPage() {
  const auth = useAuth();
  useEffect(() => {
    if (auth.ready && !auth.authenticated) auth.login();
  }, [auth]);
  if (auth.ready && auth.authenticated) return <Navigate to="/" replace />;
  return <main className="page-state">Redirecting to AXIORA sign-in...</main>;
}

function OrganizationSelectionPage() {
  const auth = useAuth();
  if (!auth.authenticated) return <Navigate to="/login" replace />;
  return (
    <main className="auth-card">
      <h1>Select organization</h1>
      {auth.organizations.length === 0 && <p>No organization memberships are available.</p>}
      {auth.organizations.map((organization) => (
        <button key={organization.id} onClick={() => auth.selectOrganization(organization.id)}>
          {organization.name}
        </button>
      ))}
    </main>
  );
}

function Dashboard() {
  const auth = useAuth();
  return (
    <main className="dashboard">
      <h1>AXIORA Dashboard</h1>
      <p>Active organization: {auth.activeOrganizationId}</p>
      <button onClick={auth.logout}>Sign out</button>
    </main>
  );
}

function UnauthorizedPage() {
  return <main className="page-state"><h1>Unauthorized</h1><p>You cannot access this organization.</p></main>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/organizations" element={<OrganizationSelectionPage />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />
          <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
