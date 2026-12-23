import healthcareProfessional from '../assets/healthcare-professional.webp';

export default function Hero() {
  return (
    <section className="hero" id="home">
      <div className="hero-copy">
        <div className="hero-badge">Next-Generation ERP Platform</div>
        <h1>Empowering Organizations. <span>Simplifying Operations.</span></h1>
        <p>
          Transform your organization's operations with AXIORA, a unified ERP platform
          designed to streamline healthcare management, workforce coordination and administrative processes.
        </p>
        <div className="hero-actions">
          <a className="button button-primary" href="/organization-registration">Register Organization</a>
          <a className="button button-secondary" href="#features">Explore Features</a>
        </div>
      </div>
      <div className="hero-visual" aria-label="Healthcare professional using AXIORA">
        <div className="hero-image-shell">
          <img src={healthcareProfessional} alt="Healthcare professional with clipboard" />
        </div>
      </div>
    </section>
  );
}
