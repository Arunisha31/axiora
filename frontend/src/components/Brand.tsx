import axioraLogo from '../assets/axiora-logo.svg';

type BrandProps = {
  inverted?: boolean;
};

export default function Brand({ inverted = false }: BrandProps) {
  return (
    <a className={`brand${inverted ? ' brand-inverted' : ''}`} href="/" aria-label="AXIORA homepage">
      <img className="brand-mark" src={axioraLogo} alt="" aria-hidden="true" />
      <span>AXIORA</span>
    </a>
  );
}
