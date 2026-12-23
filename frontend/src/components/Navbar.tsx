import { useState } from 'react';
import Brand from './Brand';

type NavbarProps = {
  onLogin: () => void;
};

export default function Navbar({ onLogin }: NavbarProps) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <header className="site-header">
      <nav className="navbar" aria-label="Primary navigation">
        <Brand />
        <button
          className="menu-toggle"
          type="button"
          aria-expanded={open}
          aria-controls="primary-menu"
          onClick={() => setOpen((value) => !value)}
        >
          <span />
          <span />
          <span />
          <span className="sr-only">Toggle menu</span>
        </button>
        <div id="primary-menu" className={`nav-links ${open ? 'is-open' : ''}`}>
          <a href="#home" onClick={close}>Home</a>
          <a href="#features" onClick={close}>Features</a>
          <a href="#about" onClick={close}>About</a>
          <a href="#contact" onClick={close}>Contact</a>
          <button className="nav-login" type="button" onClick={onLogin}>Sign in</button>
        </div>
      </nav>
    </header>
  );
}
