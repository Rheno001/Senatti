import { Link } from 'react-router-dom';
import Reveal from './Reveal';
import wordmarkIvory from '../assets/media/wordmark-ivory.svg';

export default function Footer() {
  return (
    <footer>
      <Reveal variant="fade" className="footer-main">
        <Link className="footer-mark" to="/" aria-label="Senatti home">
          <img className="wordmark" src={wordmarkIvory} width={979} height={170} alt="Senatti" />
        </Link>
        <nav aria-label="Footer">
          <Link to="/collection">Collection 001</Link>
          <Link to="/house">The House</Link>
          <Link to="/waitlist">Waitlist</Link>
          <a href="mailto:info@senatti.co">Contact</a>
        </nav>
      </Reveal>
      <Reveal variant="fade" delay={120} className="footer-fine">
        <span>© 2026 Senatti House Ltd</span>
        <span>Abuja, Nigeria</span>
        <a href="https://www.instagram.com/senatti.co/" target="_blank" rel="noopener">Instagram</a>
      </Reveal>
    </footer>
  );
}
