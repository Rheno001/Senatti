import { Link } from 'react-router-dom';
import { shopHref } from '../config/shop';
import { useShopCart } from './ShopCartProvider';

export function Money({ amount, currency = 'NGN' }) {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency, maximumFractionDigits: 0 }).format((amount || 0) / 100);
}

export default function ShopShell({ children }) {
  const { cart } = useShopCart();
  const count = cart?.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;
  return (
    <div className="shop-shell">
      <div className="shop-announcement">Collection 001 · Becoming</div>
      <nav className="shop-nav" aria-label="Shop navigation">
        <Link className="shop-brand" to={shopHref()}>SENATTI <span>THE HOUSE</span></Link>
        <div className="shop-nav-links">
          <Link to={shopHref()}>Collection</Link>
          <Link to={shopHref('account')}>Account</Link>
          <Link to={shopHref('cart')}>Bag ({count})</Link>
        </div>
      </nav>
      {children}
      <footer className="shop-footer">Made with intention · Abuja, Nigeria</footer>
    </div>
  );
}
