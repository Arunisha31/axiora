import { useAuth } from '../App';

export default function RoleRequest() {
  const auth = useAuth();
  if (auth.rolesError) {
    return (
      <main className="auth-card role-request-page">
        <h1>Role verification unavailable</h1>
        <p>{auth.rolesError}</p>
        <p>This is an API or authentication-profile failure, not confirmation that your account has no application role.</p>
        <div className="access-denied-actions">
          <button type="button" onClick={() => window.location.reload()}>Retry session</button>
          <button type="button" onClick={auth.logout}>Sign out</button>
        </div>
      </main>
    );
  }
  return (
    <main className="auth-card role-request-page">
      <h1>Role approval pending</h1>
      <p>
        AXIORA has not assigned an application role to this account yet.
        Your registration role request may require administrator approval.
      </p>
      <p>After approval, sign out and sign in again so Keycloak refreshes your access-token role claims.</p>
      <div className="access-denied-actions">
        <button type="button" onClick={() => window.location.reload()}>Retry session</button>
        <button type="button" onClick={auth.logout}>Sign out</button>
      </div>
    </main>
  );
}
