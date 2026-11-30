import { Link } from 'react-router-dom';

export default function LookCard({ href, image, alt, look, tone, toneColor, name, price }) {
  return (
    <Link className="look-card" to={href} aria-label={`View ${name} in ${tone}`}>
      <div className="portrait-window">
        <img src={image} alt={alt} loading="lazy" width={623} height={836} />
      </div>
      <div className="card-meta">
        <span>{look}</span>
        <span className="tone">
          <i style={{ '--tone': toneColor, background: `var(--tone)` }}></i>
          {tone}
        </span>
      </div>
      <h3>{name}</h3>
      <div className="card-foot">
        <span>{price}</span>
        <span>Made to order</span>
      </div>
    </Link>
  );
}
