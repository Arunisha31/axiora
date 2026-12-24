export default function AccessDenied() {
  return (
    <main className="auth-card">
      <h1>Access denied</h1>
      <p>This account does not have a valid AXIORA application role or permission.</p>
      <a href="/">Return home</a>
    </main>
  );
}
