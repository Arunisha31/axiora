const values = [
  {
    title: 'Modular by Design',
    description: 'A flexible architecture designed to adapt to evolving organizational needs.',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="m12 3 8 4.5-8 4.5-8-4.5L12 3Z" />
        <path d="m4 12 8 4.5 8-4.5M4 16.5l8 4.5 8-4.5" />
      </svg>
    ),
  },
  {
    title: 'Connected Operations',
    description: 'Bring teams, data, and workflows together within one centralized platform.',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="5" r="2.5" />
        <circle cx="5" cy="18" r="2.5" />
        <circle cx="19" cy="18" r="2.5" />
        <path d="M12 7.5V12M12 12l-5.5 3.5M12 12l5.5 3.5" />
      </svg>
    ),
  },
  {
    title: 'Built to Scale',
    description: 'Designed to support organizational growth and expansion across multiple industries.',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 20V10M10 20V5M16 20v-8M22 20H2" />
        <path d="m4 8 5-4 5 5 6-6" />
      </svg>
    ),
  },
];

export default function AboutSection() {
  return (
    <section className="about-section" id="about">
      <div className="about-container">
        <div className="about-intro">
          <span className="about-label">ABOUT AXIORA</span>
          <h2>Built for Today. Designed for Tomorrow.</h2>
          <p>
            AXIORA brings people, processes, and technology together through a unified enterprise
            management platform. Starting with healthcare, our vision is to simplify complex operations
            and enable organizations to grow through connected digital solutions.
          </p>
        </div>
        <div className="about-values">
          {values.map((value) => (
            <article className="about-value-card" key={value.title}>
              <div className="about-value-icon">{value.icon}</div>
              <h3>{value.title}</h3>
              <p>{value.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
