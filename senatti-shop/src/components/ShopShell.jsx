import { useState } from 'react';
import { Link } from 'react-router-dom';
import { shopHref } from '../config/shop';
import { useShopCart } from './ShopCartProvider';
import CookieSettings from './CookieSettings';

export function Money({ amount, currency = 'NGN' }) {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency, maximumFractionDigits: 0 }).format((amount || 0) / 100);
}

export default function ShopShell({ children }) {
  const { cart } = useShopCart();
  const [cookieOpen, setCookieOpen] = useState(false);
  const count = cart?.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;
  return (
    <div className="shop-shell">
      <div className="shop-announcement">Collection 001 · Becoming</div>
      <nav className="shop-nav" aria-label="Shop navigation">
        <Link className="shop-brand" to={shopHref()}>SENATTI <span>THE HOUSE</span></Link>
        <div className="shop-nav-links">
          <Link to={shopHref()}>Collection</Link>
          <Link to={shopHref('house')}>The House</Link>
          <Link to={shopHref('account')}>Account</Link>
          <Link to={shopHref('cart')}>Bag ({count})</Link>
        </div>
      </nav>
      {children}
      <footer className="shop-footer">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', justifyContent: 'center', marginBottom: '0.75rem' }}>
          <Link to={shopHref('pages/faq')}>FAQ</Link>
          <Link to={shopHref('pages/fit')}>How to measure</Link>
          <Link to={shopHref('pages/client-service')}>Client Service</Link>
          <Link to={shopHref('pages/track-order')}>Track order</Link>
          {import.meta.env.DEV && <Link to={shopHref('policies/privacy-policy')}>Privacy Policy</Link>}
          {import.meta.env.DEV && <Link to={shopHref('pages/cookies')}>Cookie Notice</Link>}
          <button
            type="button"
            onClick={() => setCookieOpen(true)}
            style={{ background: 'none', border: 'none', padding: 0, color: 'inherit', font: 'inherit', cursor: 'pointer', textDecoration: 'underline' }}
          >
            Cookie settings
          </button>
        </div>
        <div>Made with intention · Abuja, Nigeria</div>
      </footer>
      <CookieSettings open={cookieOpen} onClose={() => setCookieOpen(false)} />
    </div>
  );
}
