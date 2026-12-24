export function LoadingSkeleton() {
  return <div className="dashboard-skeleton" aria-label="Loading"><span /><span /><span /></div>;
}

export function EmptyState({ title, message }: { title: string; message: string }) {
  return <section className="dashboard-empty"><strong>{title}</strong><p>{message}</p></section>;
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <section className="dashboard-error"><strong>Something went wrong</strong><p>{message}</p>{onRetry && <button onClick={onRetry}>Try again</button>}</section>;
}
