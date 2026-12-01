import { Link } from 'react-router-dom';
import Gallery from '../components/Gallery';
import Enquiry from '../components/Enquiry';
import Reveal from '../components/Reveal';
import { useMeta } from '../hooks/useMeta';
import growthImg from '../assets/media/growth.webp';
import growthSample from '../assets/media/growth-sample.webp';

const galleryImages = [
  {
    src: growthImg,
    alt: 'A model in the deep olive Growth kaftan, with an elbow-length sleeve and antique gold buttons.',
    label: 'Campaign study',
  },
  {
    src: growthSample,
    alt: 'The actual Growth sample, showing the buttons, stitching and centre placket.',
    label: 'Sample detail',
  },
];

export default function Growth() {
  useMeta(
    'Growth — Becoming | SENATTI',
    'Growth unfolds in deep olive. The open, elbow-length sleeve gives the silhouette room, while antique gold accents draw the eye back to the centre.'
  );

  return (
    <>
      <div className="piece-crumb">
        <Link to="/collection">Collection 001</Link>
        <span aria-hidden="true">/</span>
        <span>Growth</span>
      </div>

      <section className="piece">
        <Gallery images={galleryImages} />

        <div className="piece-copy">
          <p className="eyebrow">Becoming <span className="short-rule"></span> Look 02</p>
          <h1>Growth</h1>
          <p className="piece-colour">
            <i style={{ '--tone': '#4b543b', background: 'var(--tone)' }}></i>
            Deep Olive
          </p>
          <p className="price">₦185,000 <span>Made to order</span></p>
          <p className="piece-story">
            Growth unfolds in deep olive. The open, elbow-length sleeve gives the silhouette room, while antique gold accents draw the eye back to the centre.
          </p>
          <a href="#enquiry" className="button dark-button">Enquire about this piece</a>

          <details open>
            <summary>Cut and details</summary>
            <p>An easy, straight silhouette with elbow-length sleeves and a buttoned placket. A row of small buttons follows the centre placket. Their warm finish catches the light against the deep olive cloth.</p>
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
        pieceName="Growth"
        toneLabel="Deep Olive"
        whatsappText="Hello Senatti, I would like to enquire about Growth in Deep Olive from Collection 001 — Becoming. Please share release and fitting details."
        emailSubject="Collection 001 enquiry — Growth"
        emailBody="Hello Senatti, I would like to enquire about Growth in Deep Olive from Collection 001 — Becoming. Please share release and fitting details."
      />

      <Reveal variant="up">
        <Link className="next-look" to="/clarity">
          <span className="eyebrow">Next look</span>
          <span>Clarity</span>
        </Link>
      </Reveal>
    </>
  );
}
