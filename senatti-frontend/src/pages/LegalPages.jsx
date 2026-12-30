import { Link } from 'react-router-dom';

const sectionStyle = { maxWidth: '48rem', margin: '0 auto', padding: '8rem 1.5rem 4rem', display: 'grid', gap: '1.25rem' };

export function WaitlistPrivacyPage() {
  return (
    <main style={sectionStyle}>
      <p className="eyebrow">Legal</p>
      <h1>Waitlist Privacy Notice</h1>
      <p>Effective {'{{effective_date}}'}</p>
      <h2>Who is responsible</h2>
      <p>Senatti House Ltd., RC 9909819, Abuja, Nigeria, is responsible for this list. Contact <a href="mailto:info@senatti.co">info@senatti.co</a> or <a href="tel:+2348136047371">+234 813 604 7371</a> about your details or preferences.</p>
      <h2>What we collect and why</h2>
      <p>With your permission, we use your first name, city and country, selected contact and any look preference to send the BECOMING preview and ordering updates. We record your signup time, permission and any change of preference. We may also record which invitation led you here.</p>
      <p>If you request a viewing, we use the contact and scheduling details you supply to arrange it at your request. You can enquire without joining the list. We use limited technical logs to protect this form against misuse, based on our legitimate interest in keeping the site secure.</p>
      <h2>Who helps us</h2>
      <p>Authorised staff and the providers that host the form, store responses and send your chosen email or WhatsApp messages handle only the details needed for those tasks. We do not sell your information. Where processing takes place abroad, we apply the protections required for that transfer.</p>
      <h2>How long we keep it</h2>
      <p>We remove your entry from the active list when you withdraw or within {'{{waitlist_period}}'} after the preview campaign ends, whichever comes first. We keep a minimal permission and opt-out record for {'{{consent_period}}'} after your last change, viewing requests for {'{{enquiry_period}}'} after closure and security logs for {'{{logs_period}}'} from collection, unless a legal duty requires longer.</p>
      <h2>Your choices</h2>
      <p>Use the unsubscribe link, reply STOP on WhatsApp or write to us. You may request access, correction, deletion, restriction or a portable copy where applicable, and object to processing. Withdrawal does not affect earlier lawful use. You may complain to the Nigeria Data Protection Commission at <a href="https://ndpc.gov.ng/" target="_blank" rel="noopener noreferrer">ndpc.gov.ng</a>. We make no decisions with significant effects about you by automated means alone.</p>
      <p><Link to="/pages/cookies">Cookie Notice</Link></p>
    </main>
  );
}

export function CookiesPage() {
  return (
    <main style={sectionStyle}>
      <p className="eyebrow">Legal</p>
      <h1>Cookie Notice</h1>
      <p>Effective {'{{effective_date}}'}</p>
      <h2>What cookies do</h2>
      <p>Cookies and similar technologies store or read small pieces of information on your device. We use necessary tools for core functions such as keeping the website secure and maintaining a session as you move between pages.</p>
      <h2>Your choices</h2>
      <p>Where we offer optional analytics, these help us understand how visitors use the site. Optional advertising tools can help us measure campaigns. We ask for your permission before enabling each optional use. You may decline and still use the website.</p>
      <p>Use Cookie settings to review or change your choices. Your browser also lets you remove stored cookies. Disabling necessary functions may interrupt parts of your visit. For questions, contact <a href="mailto:info@senatti.co">info@senatti.co</a>.</p>
      <h2>Tools on this site</h2>
      <p>{'{{audited_cookie_table}}'}</p>
    </main>
  );
}
