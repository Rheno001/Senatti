import { Link } from 'react-router-dom';

export default function Invitation() {
  return (
    <aside className="invitation">
      <div>
        <p className="eyebrow">Collection correspondence</p>
        <h2>An invitation to <em>Becoming.</em></h2>
      </div>
      <Link className="button ivory-button" to="/waitlist">Join the waitlist</Link>
    </aside>
  );
}
