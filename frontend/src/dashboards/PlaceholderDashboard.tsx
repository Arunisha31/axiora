type Props = { title: string };

export default function PlaceholderDashboard({ title }: Props) {
  return (
    <main className="dashboard">
      <h1>{title}</h1>
      <p>This dashboard placeholder is reserved for a future Phase 3.1+ implementation.</p>
    </main>
  );
}
