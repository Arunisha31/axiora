export default function AuthLoading() {
  return (
    <main className="auth-loading" aria-live="polite">
      <div className="auth-loading-shape auth-loading-shape-one" aria-hidden="true" />
      <div className="auth-loading-shape auth-loading-shape-two" aria-hidden="true" />

      <div className="auth-loading-content">
        <div className="auth-loading-brand" aria-label="AXIORA">
          <span className="auth-loading-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span>AXIORA</span>
        </div>

        <div className="auth-loading-spinner" role="status" aria-label="Connecting">
          <span />
        </div>

        <h1>Connecting to your workspace</h1>
        <p>Preparing your secure sign-in experience...</p>

        <div className="auth-loading-progress" aria-hidden="true">
          <span />
        </div>

        <div className="auth-loading-secure">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3 5 6v5c0 4.6 2.9 8.2 7 9.7 4.1-1.5 7-5.1 7-9.7V6l-7-3Z" />
            <path d="m9 12 2 2 4-4" />
          </svg>
          <span>Secure authentication</span>
        </div>
      </div>

      <footer className="auth-loading-footer">
        Copyright © 2026 AXIORA. All rights reserved.
      </footer>
    </main>
  );
}
