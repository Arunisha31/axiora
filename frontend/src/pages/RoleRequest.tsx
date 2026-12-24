import { useAuth } from '../App';

export default function RoleRequest() {
  const auth = useAuth();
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
