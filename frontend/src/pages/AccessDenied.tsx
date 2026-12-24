export default function AccessDenied() {
  return (
    <main className="auth-card access-denied-page">
      <h1>Access denied</h1>
      <p>This account does not have a valid AXIORA application role or permission.</p>
      <div className="access-denied-actions">
        <a className="button button-secondary" href="/role-request">Request role access</a>
        <a className="button button-primary" href="/">Return home</a>
      </div>
    </main>
  );
}
