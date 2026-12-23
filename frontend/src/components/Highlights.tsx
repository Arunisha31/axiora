const highlights = [
  { title: 'Healthcare Management', icon: 'M12 5v14M5 12h14' },
  { title: 'Workforce Management', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75' },
  { title: 'Organization Management', icon: 'M3 21h18M6 21V7l6-4 6 4v14M9 10h6M9 14h6M9 18h6' },
  { title: 'Reports & Analytics', icon: 'M4 20V10M10 20V4M16 20v-7M22 20H2' },
];

export default function Highlights() {
  return (
    <section className="highlights" aria-labelledby="highlights-title">
      <h2 id="highlights-title">One Platform. Connected Operations.</h2>
      <div className="highlight-grid">
        {highlights.map((item) => (
          <div className="highlight-item" key={item.title}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={item.icon} /></svg>
            <span>{item.title}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
