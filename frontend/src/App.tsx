import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Keycloak from 'keycloak-js';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import Highlights from './components/Highlights';
import Features from './components/Features';
import Footer from './components/Footer';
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
};

const AuthContext = createContext<AuthContextValue | null>(null);
let sessionInitialization: Promise<boolean> | null = null;
let sessionInitializationFailed = false;

function AuthProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [ready, setReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [organizations, setOrganizations] = useState<Array<{ id: string; name: string }>>([]);
  const [activeOrganizationId, setActiveOrganizationId] = useState<string | null>(
    sessionStorage.getItem('axiora-active-organization'),
  );

  const ensureSession = useCallback(async (): Promise<boolean> => {
    if (sessionInitialization) return sessionInitialization;

    sessionInitialization = (async () => {
      try {
        console.info('[AXIORA auth] Initializing Keycloak session');
        const loggedIn = await keycloak.init({
          onLoad: 'check-sso',
          pkceMethod: 'S256',
          checkLoginIframe: false,
        });
        console.info('[AXIORA auth] Keycloak initialization completed', { loggedIn });
        setAuthenticated(loggedIn);
        setReady(true);
        setAuthError(null);
        sessionInitializationFailed = false;
        if (loggedIn) {
          try {
            await keycloak.loadUserProfile();
          } catch {
            // Authentication can remain valid if profile loading fails.
          }
        }
        return loggedIn;
      } catch {
        console.error('[AXIORA auth] Keycloak initialization failed');
        sessionInitialization = null;
        sessionInitializationFailed = true;
        setAuthenticated(false);
        setReady(true);
        setAuthError('Unable to initialize authentication. Check the Keycloak URL and realm configuration.');
        return false;
      }
    })();

    return sessionInitialization;
  }, []);

  useEffect(() => {
    const publicPaths = ['/', '/organization-registration'];
    if (!publicPaths.includes(location.pathname)) {
      console.info('[AXIORA auth] Route requires session initialization', { pathname: location.pathname });
      void ensureSession();
    }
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
    void fetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api'}/auth/me`, {
      headers: { Authorization: `Bearer ${keycloak.token}` },
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((profile) => setOrganizations(profile?.organizations ?? []))
      .catch(() => setOrganizations([]));
  }, [authenticated]);

  const login = useCallback(async (): Promise<void> => {
    if (!window.isSecureContext) {
      setAuthError('Secure sign-in requires HTTPS or localhost. Open this application through HTTPS or an SSH tunnel using localhost.');
      return;
    }

    try {
      const loggedIn = await ensureSession();
      if (sessionInitializationFailed) return;
      if (loggedIn) {
        window.location.assign('/dashboard');
        return;
      }
      console.info('[AXIORA auth] Starting Keycloak login');
      await keycloak.login({ redirectUri: `${window.location.origin}/dashboard` });
    } catch {
      console.error('[AXIORA auth] Keycloak login failed');
      setAuthError('Unable to start Keycloak sign-in. Please try again or contact your administrator.');
    }
  }, [ensureSession]);

  const logout = useCallback(() => {
    if (!keycloak.didInitialize) {
      window.location.assign('/');
      return;
    }
    void keycloak.logout({ redirectUri: `${window.location.origin}/` });
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    ready,
    authenticated,
    login,
    logout,
    ensureSession,
    authError,
    organizations,
    activeOrganizationId,
    selectOrganization: (id) => {
      sessionStorage.setItem('axiora-active-organization', id);
      setActiveOrganizationId(id);
    },
  }), [ready, authenticated, login, logout, ensureSession, authError, organizations, activeOrganizationId]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

function PublicHomepage() {
  const navigate = useNavigate();
  const handleLogin = () => {
    navigate('/login');
  };

  return (
    <div className="public-site">
      <Navbar onLogin={handleLogin} />
      <main>
        <Hero />
        <Highlights />
        <Features />
        <section className="about-section" id="about">
          <span>About AXIORA</span>
          <p>
            AXIORA is a modular Enterprise Resource Planning platform designed to simplify
            organizational operations through a centralized digital workspace. Starting with
            healthcare, AXIORA is designed to support multiple industries through an extensible architecture.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}

function LoginPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const loginStarted = useRef(false);
  useEffect(() => {
    if (!window.isSecureContext) return;
    if (auth.ready && !auth.authenticated && !loginStarted.current) {
      loginStarted.current = true;
      void auth.login();
    }
  }, [auth.ready, auth.authenticated, auth.login]);

  if (!window.isSecureContext) {
    return (
      <main className="auth-card">
        <h1>Secure sign-in required</h1>
        <p>Open AXIORA through HTTPS or localhost to use Keycloak sign-in with PKCE.</p>
        <button type="button" onClick={() => navigate('/')}>Return home</button>
      </main>
    );
  }
  if (auth.ready && auth.authenticated) return <Navigate to="/dashboard" replace />;
  if (auth.authError) {
    return (
      <main className="auth-card">
        <h1>Sign-in unavailable</h1>
        <p>{auth.authError}</p>
        <button type="button" onClick={() => navigate('/')}>Return home</button>
      </main>
    );
  }
  return <main className="page-state">Redirecting to AXIORA sign-in...</main>;
}

function ProtectedRoute({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const location = useLocation();
  useEffect(() => {
    void auth.ensureSession();
  }, [auth.ensureSession]);
  if (!auth.ready) return <main className="page-state">Loading session...</main>;
  if (!auth.authenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  if (!auth.activeOrganizationId) return <Navigate to="/organizations" replace />;
  return children;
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

function OrganizationRegistrationPage() {
  return (
    <main className="registration-status">
      <a className="registration-status-brand" href="/">AXIORA</a>
      <section>
        <span className="registration-status-icon" aria-hidden="true">i</span>
        <h1>Organization registration is not available yet</h1>
        <p>
          AXIORA's organization onboarding workflow is not implemented in this project.
          Please do not submit organization details here.
        </p>
        <a className="button button-primary" href="/">Return home</a>
      </section>
    </main>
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
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
