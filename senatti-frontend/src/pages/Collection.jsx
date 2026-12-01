import { Link } from 'react-router-dom';
import Thread from '../components/Thread';
import LooksGrid from '../components/LooksGrid';
import Invitation from '../components/Invitation';
import Reveal from '../components/Reveal';
import { useMeta } from '../hooks/useMeta';
import convictionSample from '../assets/media/conviction-sample.webp';

export default function Collection() {
  useMeta(
    'Collection 001 — Becoming | SENATTI',
    'Conviction in black, Growth in deep olive and Clarity in stone grey. Explore the three made-to-order looks in Becoming.'
  );

  return (
    <section className="collection-page section-pad">
      <header className="collection-title">
        <p className="eyebrow">Collection 001</p>
        <h1>Becoming</h1>
        <Thread />
        <p>Three expressions of an intentional man.</p>
      </header>

      <LooksGrid />

      <section className="collection-essay">
        <Reveal variant="scale" className="essay-photo">
          <img
            src={convictionSample}
            alt="A detail from the original Conviction sample, where embroidered squares meet a solid line."
            loading="lazy"
          />
        </Reveal>
        <Reveal variant="up" delay={140}>
          <p className="eyebrow">The collection story</p>
          <h2>From a point<br />to <em>a line.</em></h2>
          <p className="body-text">
            Becoming began with the space between an idea and the decision to act. Its signature moves from separate marks into one continuous line. You can read it on the front of Conviction.
          </p>
          <Link className="text-link" to="/conviction" style={{ marginTop: '1rem' }}>See the detail</Link>
        </Reveal>
      </section>

      <Invitation />
    </section>
  );
}
