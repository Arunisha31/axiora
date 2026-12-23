import axioraLogo from '../assets/axiora-logo.svg';

export default function Brand() {
  return (
    <a className="brand" href="/" aria-label="AXIORA homepage">
      <img className="brand-mark" src={axioraLogo} alt="" aria-hidden="true" />
      <span>AXIORA</span>
    </a>
  );
}
