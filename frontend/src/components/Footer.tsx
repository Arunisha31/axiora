import Brand from './Brand';

export default function Footer() {
  return (
    <footer id="contact">
      <div className="footer-main">
        <Brand inverted />
        <nav aria-label="Footer navigation">
          <a href="#home">Home</a>
          <a href="#features">Features</a>
          <a href="#about">About</a>
          <a href="#contact">Contact</a>
          <a href="/login">Login</a>
          <a href="/organization-registration">Register Organization</a>
        </nav>
      </div>
      <div className="footer-bottom">Copyright © 2026 AXIORA. All rights reserved.</div>
    </footer>
  );
}
