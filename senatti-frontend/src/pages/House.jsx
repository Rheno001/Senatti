import { Link } from 'react-router-dom';
import Thread from '../components/Thread';
import Invitation from '../components/Invitation';
import Reveal from '../components/Reveal';
import { useMeta } from '../hooks/useMeta';
import growthImg from '../assets/media/growth.webp';
import claritySample from '../assets/media/clarity-sample.webp';

export default function House() {
  useMeta(
    'The House | SENATTI',
    'The origins, design language and craft of Senatti, a Nigerian luxury menswear house.'
  );

  return (
    <>
      <section className="house-hero">
        <div className="house-words">
          <p className="eyebrow">Senatti · Abuja, Nigeria</p>
          <h1>The House</h1>
          <Thread />
          <p>The quiet evolution of a man into who he was always meant to be.</p>
        </div>
        <figure>
          <img src={growthImg} alt="A study of the olive silhouette in a Nigerian courtyard." fetchPriority="high" />
        </figure>
      </section>

      <section className="origin section-pad">
        <Reveal as="p" variant="up" className="eyebrow">Our beginnings</Reveal>
        <Reveal variant="up" delay={120}>
          <h2>It began with <em>the kaftan.</em></h2>
          <p className="body-text">
            For founder Daric Olabisi, the appeal of a kaftan was personal. It was comfortable to move in, easy to wear, and had a presence all its own. That garment became the starting point for Senatti.
          </p>
          <p className="body-text">
            From Abuja, the House works in the language of contemporary Nigerian menswear. Becoming, our first collection, draws on the founder's own passage from hesitation to action.
          </p>
        </Reveal>
      </section>

      <section className="craft section-pad">
        <Reveal variant="scale" className="craft-photo">
          <img src={claritySample} alt="Embroidery at the pocket of the original stone grey Clarity sample." loading="lazy" />
          <p>Clarity <span>Original sample detail</span></p>
        </Reveal>
        <Reveal variant="up" delay={140} className="craft-words">
          <p className="eyebrow">The craft</p>
          <h2>Presence in<br /><em>the details.</em></h2>
          <p className="body-text">
            On Clarity, a line of embroidery at the pocket returns at the cuff. On Conviction, a sequence of small squares resolves into a single line. These are the details through which Becoming tells its story.
          </p>
          <Link className="text-link" to="/collection" style={{ marginTop: '1rem' }}>Explore Becoming</Link>
        </Reveal>
      </section>

      <section className="house-quote">
        <Reveal variant="up">
          <blockquote>“Craftsmanship is a form of respect.”</blockquote>
          <p className="eyebrow">From the Senatti Manifesto</p>
        </Reveal>
      </section>

      <Invitation />
    </>
  );
}
