import { Link } from 'react-router-dom';
import Gallery from '../components/Gallery';
import Enquiry from '../components/Enquiry';
import Reveal from '../components/Reveal';
import { useMeta } from '../hooks/useMeta';
import convictionImg from '../assets/media/conviction.webp';
import convictionSample from '../assets/media/conviction-sample.webp';

const galleryImages = [
  {
    src: convictionImg,
    alt: 'A man wearing the black Conviction kaftan in a terracotta courtyard.',
    label: 'Campaign study',
  },
  {
    src: convictionSample,
    alt: 'The actual Conviction sample, showing its embroidered placket and pocket signature.',
    label: 'Sample detail',
  },
];

export default function Conviction() {
  useMeta(
    'Conviction — Becoming | SENATTI',
    'The decision to begin, traced in black. Small squares gather beneath a single uninterrupted line on the front of the kaftan.'
  );

  return (
    <>
      <div className="piece-crumb">
        <Link to="/collection">Collection 001</Link>
        <span aria-hidden="true">/</span>
        <span>Conviction</span>
      </div>

      <section className="piece">
        <Gallery images={galleryImages} />

        <div className="piece-copy">
          <p className="eyebrow">Becoming <span className="short-rule"></span> Look 01</p>
          <h1>Conviction</h1>
          <p className="piece-colour">
            <i style={{ '--tone': '#191a19', background: 'var(--tone)' }}></i>
            Black
          </p>
          <p className="price">₦185,000 <span>Made to order</span></p>
          <p className="piece-story">
            The decision to begin, traced in black. Small squares gather beneath a single uninterrupted line on the front of the kaftan.
          </p>
          <a href="#enquiry" className="button dark-button">Enquire about this piece</a>

          <details open>
            <summary>Cut and details</summary>
            <p>Long sleeves with buttoned cuffs, a round neckline and a straight body. A narrow line of embroidery meets a field of small squares. A discreet metal signature sits at the chest pocket.</p>
          </details>
          <details>
            <summary>Measurements and fitting</summary>
            <p>The House guides you through taking measurements and providing reference photographs. Your measurements are reviewed with you before your piece goes into production.</p>
          </details>
          <details>
            <summary>Availability and delivery</summary>
            <p>The edition is limited to 50 pieces per look. Collection 001 is in preview. Contact the House for release information and to discuss delivery to your location.</p>
          </details>
        </div>
      </section>

      <Enquiry
        pieceName="Conviction"
        toneLabel="Black"
        whatsappText="Hello Senatti, I would like to enquire about Conviction in Black from Collection 001 — Becoming. Please share release and fitting details."
        emailSubject="Collection 001 enquiry — Conviction"
        emailBody="Hello Senatti, I would like to enquire about Conviction in Black from Collection 001 — Becoming. Please share release and fitting details."
      />

      <Reveal variant="up">
        <Link className="next-look" to="/growth">
          <span className="eyebrow">Next look</span>
          <span>Growth</span>
        </Link>
      </Reveal>
    </>
  );
}
