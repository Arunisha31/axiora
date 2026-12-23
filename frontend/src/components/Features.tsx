const features = [
  ['Centralized organization management', 'Manage organization structure and operations from one workspace.'],
  ['Patient and appointment management', 'Coordinate healthcare records and appointment workflows.'],
  ['Employee and department management', 'Organize teams, departments and workforce information.'],
  ['Role-based access control', 'Keep internal capabilities restricted by authorization roles.'],
  ['Reports and analytics', 'Turn operational data into clear, actionable views.'],
  ['Unified workspace', 'Bring related teams and workflows into a consistent platform.'],
];

export default function Features() {
  return (
    <section className="features-section" id="features" aria-labelledby="features-title">
      <div className="section-heading">
        <span>Platform capabilities</span>
        <h2 id="features-title">Built for connected operations</h2>
      </div>
      <div className="feature-grid">
        {features.map(([title, description], index) => (
          <article className="feature-card" key={title}>
            <div className="feature-icon" aria-hidden="true">{index + 1}</div>
            <h3>{title}</h3>
            <p>{description}</p>
            <span className="status-label">{index < 2 ? 'Platform preview' : 'Planned capability'}</span>
          </article>
        ))}
      </div>
    </section>
  );
}
