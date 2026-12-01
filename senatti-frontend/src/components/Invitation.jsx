import { Link } from 'react-router-dom';
import Reveal from './Reveal';

export default function Invitation() {
  return (
    <aside className="invitation">
      <Reveal variant="up">
        <p className="eyebrow">Collection correspondence</p>
        <h2>An invitation to <em>Becoming.</em></h2>
      </Reveal>
      <Reveal variant="up" delay={140}>
        <Link className="button ivory-button" to="/waitlist">Join the waitlist</Link>
      </Reveal>
    </aside>
  );
}
