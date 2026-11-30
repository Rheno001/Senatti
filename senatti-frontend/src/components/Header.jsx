import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import wordmark from '../assets/media/wordmark.svg';

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const mastRef = useRef(null);
  const buttonRef = useRef(null);

  const closeMenu = useCallback(() => setMenuOpen(false), []);

  // Close menu on route change
  useEffect(() => {
    closeMenu();
  }, [location.pathname, closeMenu]);

  // Close on Escape and return focus
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape' && menuOpen) {
        closeMenu();
        buttonRef.current?.focus();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen, closeMenu]);

  // Close on click outside
  useEffect(() => {
    function handleClick(e) {
      if (menuOpen && mastRef.current && !mastRef.current.contains(e.target)) {
        closeMenu();
      }
    }
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, [menuOpen, closeMenu]);

  // Close when viewport goes above 700px
  useEffect(() => {
    const mql = window.matchMedia('(min-width: 701px)');
    function onChange(e) {
      if (e.matches) closeMenu();
    }
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [closeMenu]);

  const path = location.pathname;
  const isHome = path === '/';
  const isCollection = path === '/collection' || path === '/conviction' || path === '/growth' || path === '/clarity';
  const isHouse = path === '/house';
  const isWaitlist = path === '/waitlist';

  return (
    <header className="mast" ref={mastRef}>
      <div className="mast-inner">
        <Link className="home-mark" to="/" aria-label="Senatti home">
          <img className="wordmark" src={wordmark} width={979} height={170} alt="Senatti" />
        </Link>
        <nav className="desktop-links" aria-label="Main navigation">
          <Link to="/" {...(isHome ? { 'aria-current': 'page' } : {})}>Home</Link>
          <Link to="/collection" {...(isCollection ? { 'aria-current': 'page' } : {})}>Collection</Link>
          <Link to="/house" {...(isHouse ? { 'aria-current': 'page' } : {})}>The House</Link>
        </nav>
        <div className="mast-actions">
          <Link
            className="wait-link"
            to="/waitlist"
            {...(isWaitlist ? { 'aria-current': 'page' } : {})}
          >
            Join the waitlist
          </Link>
          <button
            ref={buttonRef}
            className="menu-toggle"
            type="button"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <span></span>
            <span></span>
          </button>
        </div>
      </div>
      <nav aria-label="Mobile navigation" id="mobile-menu" hidden={!menuOpen}>
        <Link to="/" {...(isHome ? { 'aria-current': 'page' } : {})}>Home</Link>
        <Link to="/collection" {...(isCollection ? { 'aria-current': 'page' } : {})}>Collection</Link>
        <Link to="/house" {...(isHouse ? { 'aria-current': 'page' } : {})}>The House</Link>
        <Link to="/waitlist" {...(isWaitlist ? { 'aria-current': 'page' } : {})}>Waitlist</Link>
      </nav>
    </header>
  );
}
