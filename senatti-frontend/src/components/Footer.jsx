import { useState } from 'react';
import { Link } from 'react-router-dom';
import Reveal from './Reveal';
import CookieSettings from './CookieSettings';
import wordmarkIvory from '../assets/media/wordmark-ivory.svg';

export default function Footer() {
  const [cookieOpen, setCookieOpen] = useState(false);
  return (
    <footer>
      <Reveal variant="fade" className="footer-main">
        <Link className="footer-mark" to="/" aria-label="Senatti home">
          <img className="wordmark" src={wordmarkIvory} width={979} height={170} alt="Senatti" />
        </Link>
        <nav aria-label="Footer">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('senatti:open-waitlist'))}
            style={{ background: 'none', border: 'none', padding: 0, color: 'inherit', font: 'inherit', cursor: 'pointer', textAlign: 'left' }}
          >
            Join the waitlist
          </button>
          <a href="mailto:info@senatti.co">Contact</a>
          {import.meta.env.DEV && <Link to="/pages/waitlist-privacy">Waitlist Privacy</Link>}
          {import.meta.env.DEV && <Link to="/pages/cookies">Cookie Notice</Link>}
          <button
            type="button"
            onClick={() => setCookieOpen(true)}
            style={{ background: 'none', border: 'none', padding: 0, color: 'inherit', font: 'inherit', cursor: 'pointer', textAlign: 'left' }}
          >
            Cookie settings
          </button>
        </nav>
      </Reveal>
      <Reveal variant="fade" delay={120} className="footer-fine">
        <span>© 2026 Senatti House Ltd</span>
        <span>Abuja, Nigeria</span>
        <a href="https://www.instagram.com/senatti.co/" target="_blank" rel="noopener">Instagram</a>
      </Reveal>
      <CookieSettings open={cookieOpen} onClose={() => setCookieOpen(false)} />
    </footer>
  );
}
