import { Link } from 'react-router-dom';
import Gallery from '../components/Gallery';
import Enquiry from '../components/Enquiry';
import Reveal from '../components/Reveal';
import { useMeta } from '../hooks/useMeta';
import clarityImg from '../assets/media/clarity.webp';
import claritySample from '../assets/media/clarity-sample.webp';

const galleryImages = [
  {
    src: clarityImg,
    alt: 'A grey-bearded model in the stone grey Clarity kaftan with embroidery at the chest and cuffs.',
    label: 'Campaign study',
  },
  {
    src: claritySample,
    alt: 'The actual Clarity sample, showing the covered placket and geometric pocket embroidery.',
    label: 'Sample detail',
  },
];

export default function Clarity() {
  useMeta(
    'Clarity — Becoming | SENATTI',
    'A quieter finish to the collection. Stone grey gives the silhouette an unbroken line, with geometric embroidery held close to the pocket and cuffs.'
  );

  return (
    <>
      <div className="piece-crumb">
        <Link to="/collection">Collection 001</Link>
        <span aria-hidden="true">/</span>
        <span>Clarity</span>
      </div>

      <section className="piece">
        <Gallery images={galleryImages} />

        <div className="piece-copy">
          <p className="eyebrow">Becoming <span className="short-rule"></span> Look 03</p>
          <h1>Clarity</h1>
          <p className="piece-colour">
            <i style={{ '--tone': '#8b8a86', background: 'var(--tone)' }}></i>
            Stone Grey
          </p>
          <p className="price">₦185,000 <span>Made to order</span></p>
          <p className="piece-story">
            A quieter finish to the collection. Stone grey gives the silhouette an unbroken line, with geometric embroidery held close to the pocket and cuffs.
          </p>
          <a href="#enquiry" className="button dark-button">Enquire about this piece</a>

          <details open>
            <summary>Cut and details</summary>
            <p>Long sleeves, an extended covered placket and a straight, softly falling body. A small band of geometric embroidery sits along the chest pocket. The same detail returns at the cuff.</p>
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
        pieceName="Clarity"
        toneLabel="Stone Grey"
        whatsappText="Hello Senatti, I would like to enquire about Clarity in Stone Grey from Collection 001 — Becoming. Please share release and fitting details."
        emailSubject="Collection 001 enquiry — Clarity"
        emailBody="Hello Senatti, I would like to enquire about Clarity in Stone Grey from Collection 001 — Becoming. Please share release and fitting details."
      />

      <Reveal variant="up">
        <Link className="next-look" to="/conviction">
          <span className="eyebrow">Next look</span>
          <span>Conviction</span>
        </Link>
      </Reveal>
    </>
  );
}
