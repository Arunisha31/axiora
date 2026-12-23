import doctorNurseTeam from '../assets/doctor-nurse-team.webp';

export default function Hero() {
  return (
    <section className="hero" id="home">
      <div className="hero-copy">
        <div className="hero-badge">Intelligent Enterprise Management</div>
        <h1>One Platform. <span>Smarter Operations. Better Outcomes.</span></h1>
        <p>
          AXIORA is a unified, modular ERP platform designed to simplify organizational management.
          From healthcare operations and workforce coordination to administrative workflows,
          AXIORA brings people, processes, and data together in one connected system.
        </p>
        <div className="hero-actions">
          <a className="button button-primary" href="/organization-registration">Register Organization</a>
          <a className="button button-secondary" href="#features">Explore Features</a>
        </div>
      </div>
      <div className="hero-visual" aria-label="Doctor and nurse collaborating with AXIORA">
        <div className="hero-image-shell">
          <img src={doctorNurseTeam} alt="Doctor and nurse collaborating using a laptop" />
        </div>
      </div>
    </section>
  );
}
