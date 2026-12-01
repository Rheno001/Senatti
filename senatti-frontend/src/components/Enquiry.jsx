import Reveal from './Reveal';

export default function Enquiry({ pieceName, toneLabel, whatsappText, emailSubject, emailBody }) {
  const waHref = `https://wa.me/2348136047371?text=${encodeURIComponent(whatsappText)}`;
  const mailHref = `mailto:info@senatti.co?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;

  return (
    <section className="enquiry" id="enquiry">
      <Reveal variant="up">
        <p className="eyebrow">Client enquiries</p>
        <h2>Speak with <em>the House.</em></h2>
        <p className="body-text">
          Ask about {pieceName}, your measurements or the release. Your message will include the piece you are viewing.
        </p>
      </Reveal>
      <Reveal variant="up" delay={140} className="channel">
        <a href={waHref} target="_blank" rel="noopener" className="button dark-button">
          Continue on WhatsApp
        </a>
        <a className="text-link" href={mailHref}>
          Enquire by email
        </a>
      </Reveal>
    </section>
  );
}
