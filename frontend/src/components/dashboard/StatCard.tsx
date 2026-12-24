type Props = { label: string; value: string | number; detail?: string; tone?: 'teal' | 'blue' | 'amber' | 'rose' };

export default function StatCard({ label, value, detail, tone = 'teal' }: Props) {
  return (
    <article className={`dashboard-stat-card dashboard-stat-${tone}`}>
      <div className="dashboard-stat-icon" aria-hidden="true">•</div>
      <div><span>{label}</span><strong>{value}</strong>{detail && <small>{detail}</small>}</div>
    </article>
  );
}
