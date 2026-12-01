import { Link } from 'react-router-dom';
import Thread from '../components/Thread';
import LooksGrid from '../components/LooksGrid';
import Invitation from '../components/Invitation';
import Reveal from '../components/Reveal';
import TypewriterHeadline from '../components/TypewriterHeadline';
import { useMeta } from '../hooks/useMeta';
import courtyardImg from '../assets/media/courtyard.webp';
import courtyardSmall from '../assets/media/courtyard-small.webp';
import courtyardMobile from '../assets/media/courtyard-mobile.webp';

export default function Home() {
  useMeta(
    'Becoming — The House of Senatti | SENATTI',
    'Discover Becoming, the first collection from Senatti, a Nigerian menswear house in Abuja.'
  );

  return (
    <>
      <section className="home-hero">
        <picture className="hero-picture">
          <source media="(max-width: 700px)" srcSet={courtyardMobile} />
          <source media="(max-width: 1150px)" srcSet={courtyardSmall} />
          <img
            src={courtyardImg}
            width={1942}
            height={809}
            alt="Campaign study of the three Becoming looks in a sunlit courtyard."
            fetchPriority="high"
          />
        </picture>
        <div className="hero-shade"></div>
        <div className="hero-words">
          <p className="eyebrow hero-kicker">
            <Thread className="text-[#d6b583]" />
            {' '}Collection 001
          </p>
          <TypewriterHeadline />
          <Link to="/collection" className="button light-button">Discover the collection</Link>
        </div>
        <div className="hero-credit">
          <span>Becoming</span>
          <span>Campaign study</span>
        </div>
      </section>

      <section className="opening">
        <Reveal variant="up">
          <p className="eyebrow">The House of Senatti</p>
          <h2>A Nigerian menswear house<br className="wide-only" /> for the man in <em>progression.</em></h2>
        </Reveal>
        <Reveal variant="up" delay={140} className="opening-note">
          <p className="body-text">
            Our first collection begins with the kaftan. Three silhouettes follow a man from the decision to begin to the clarity that follows.
          </p>
          <Link className="text-link" to="/house" style={{ marginTop: '1rem' }}>Inside the House</Link>
        </Reveal>
      </section>

      <section className="collection-shelf section-pad">
        <Reveal variant="up" className="section-heading">
          <div>
            <p className="eyebrow">Collection 001</p>
            <h2>Becoming</h2>
          </div>
          <Link className="text-link" to="/collection">View the collection</Link>
        </Reveal>
        <LooksGrid />
      </section>

      <Invitation />
    </>
  );
}
