type Props = { title: string };
import StatCard from '../components/dashboard/StatCard';
import { EmptyState } from '../components/dashboard/DashboardStates';

export default function PlaceholderDashboard({ title }: Props) {
  return (
    <>
      <section className="dashboard-welcome">
        <div>
          <span>Overview</span>
          <h2>{title}</h2>
          <p>Here is a concise overview of today’s workspace.</p>
        </div>
        <button type="button">Today</button>
      </section>
      <section className="dashboard-stat-grid" aria-label="Dashboard summary">
        <StatCard label="Active records" value="—" detail="Updated today" />
        <StatCard label="Pending items" value="—" detail="Requires review" tone="amber" />
        <StatCard label="This month" value="—" detail="Current period" tone="blue" />
        <StatCard label="Notifications" value="—" detail="No new alerts" tone="rose" />
      </section>
      <section className="dashboard-card-grid">
        <article className="dashboard-card dashboard-card-wide">
          <header><div><h3>Workspace overview</h3><p>Role-specific information will appear here.</p></div></header>
          <EmptyState title="Nothing to show yet" message="Dashboard modules are being prepared for this role." />
        </article>
      </section>
    </>
  );
}
