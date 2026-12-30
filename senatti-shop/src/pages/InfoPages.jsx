import { Link } from 'react-router-dom';
import { shopHref } from '../config/shop';

const pageStyle = { maxWidth: '48rem', margin: '0 auto', display: 'grid', gap: '1.25rem' };
const tableWrapStyle = { overflowX: 'auto', WebkitOverflowScrolling: 'touch' };
const tableStyle = { width: '100%', borderCollapse: 'collapse', minWidth: '30rem', fontSize: '0.94rem' };
const cellStyle = { borderBottom: '1px solid rgba(24,23,21,0.14)', padding: '0.75rem 0.65rem', textAlign: 'left', verticalAlign: 'top' };

export function FaqPage() {
  return (
    <main className="shop-content" style={pageStyle}>
      <p className="eyebrow">Client information</p>
      <h1>Frequently asked questions</h1>

      <section>
        <h2>Choosing a look</h2>
        <details><summary>What comes with each look?</summary><p>Each ₦185,000 look includes one tunic and matching trousers. Shoes, watches and other styling accessories are separate. Delivery within Nigeria is included.</p></details>
        <details><summary>Which look has the shortest top?</summary><p>GROWTH ends at mid-thigh and has three-quarter sleeves. CONVICTION and CLARITY have long sleeves and fall just below the knee.</p></details>
        <details><summary>What is the difference between CONVICTION and CLARITY?</summary><p>CONVICTION is black with a central line and folded button cuffs. CLARITY is stone grey with embroidery at the chest pocket and wrists.</p></details>
        <details><summary>Are the pieces ready to ship?</summary><p>We make each collection outfit to order. The pieces shown in our photographs illustrate the design. We confirm your measurements before cutting yours.</p></details>
        <details><summary>Can I buy the top or trousers on their own?</summary><p>The collection price is for a complete set. If you need a single piece or a replacement, please ask us to check what is possible before paying.</p></details>
        <details><summary>Will the colour look exactly like my screen?</summary><p>Lighting and screen settings can change how a shade appears. If colour is important for an event, ask to see the approved garment photos in different light.</p></details>
        <details><summary>Why can I see a look but not order it?</summary><p>We may have filled our current production schedule or reached the release limit. Client Service can tell you which applies and whether another date is available.</p></details>
        <details><summary>Does joining the waitlist guarantee an outfit?</summary><p>No. Joining is free and gives you the preview and ordering details. We confirm a collection order only after full payment is verified.</p></details>
      </section>

      <section>
        <h2>Measurements and fit</h2>
        <details><summary>Do I need to know my measurements before I pay?</summary><p>No. After payment, we send a private fitting link. You can enter your own figures, use a professional’s record, review a saved profile or ask for help.</p></details>
        <details><summary>Can I wear a large top and have a smaller trouser waist?</summary><p>Yes. Your top, waist and trouser length are separate. You can choose a different fit for each piece.</p></details>
        <details><summary>Where do I measure trouser length from?</summary><p>Start where you wear your waistband. Measure down the outside of your leg to your ankle or preferred hem. If you’re unsure, ask us to guide you.</p></details>
        <details><summary>I carry more weight around my stomach. Can you allow for that?</summary><p>Yes. Measure around the fullest part while breathing normally. Tell us where you wear your waistband. We’ll check the front length and the room you need when seated.</p></details>
        <details><summary>Can I ask for baggy trousers or extra space at the thigh?</summary><p>Yes. Tell us whether you want room at the thigh only or a wider leg to the hem. We’ll check the request against your chosen design before cutting.</p></details>
        <details><summary>Can you work from my height, weight or a photo alone?</summary><p>Height and weight help us understand proportions. We can review a photo privately if useful. We’ll tell you what else we need and ask you to approve the final measurements.</p></details>
        <details><summary>Can someone help me in person?</summary><p>You can request an appointment in Abuja. Please wait for a confirmed time and location. Outside Abuja, we can guide you remotely or work with your professional’s measurements.</p></details>
        <details><summary>Do I add extra inches for comfort?</summary><p>Please give your actual measurements and tell us how you like your clothes to fit. Our production team allows room for movement and checks how much material can be left for alterations.</p></details>
      </section>

      <section>
        <h2>Orders and payments</h2>
        <details><summary>How do I pay?</summary><p>Choose Paystack at checkout and select an available method. We show the total before you pay. If you need another way to pay, ask Client Service.</p></details>
        <details><summary>Can I pay by bank transfer?</summary><p>If transfer appears in Paystack, follow the instructions on that screen. For a separate manual transfer, request an official invoice from SENATTI. Use the correct reference.</p></details>
        <details><summary>I was debited but haven’t received a receipt. What should I do?</summary><p>Please don’t pay again. Check your email and spam folder. Send us your order or payment reference, amount and time of payment so we can check it.</p></details>
        <details><summary>I paid twice. Will I get two outfits?</summary><p>An extra payment on one order does not create a second order. Send us both references so we can trace the payments and resolve any overpayment.</p></details>
        <details><summary>Can I pay a deposit for a collection piece?</summary><p>Collection orders require full payment. Custom outfits have their own written payment terms.</p></details>
        <details><summary>Can I order on WhatsApp?</summary><p>Yes. Message <a href="tel:+2348136047371">+234 813 604 7371</a> with your chosen look and city. We’ll check availability and share an official payment link or instructions.</p></details>
        <details><summary>Can I buy for someone else without showing them the price?</summary><p>Tell us before ordering. We can send the receipt to you and arrange a separate fitting with the wearer’s permission. Please check the timing with us first.</p></details>
        <details><summary>Can I cancel after paying?</summary><p>Contact us promptly with your reference. We’ll check the work completed, explain any lawful cost and confirm the next step in writing. See Payments and cancellations.</p></details>
      </section>

      <section>
        <h2>Timing and tracking</h2>
        <details><summary>When do the 14 days start?</summary><p>For a new Nigerian collection order, we first confirm payment, then you approve your final measurements. If you pay on 4 January and approve on 7 January, delivery is due by 21 January.</p></details>
        <details><summary>I sent my measurements. Has the countdown started?</summary><p>Sending the form starts our review. We send you the details to approve. The 14 days start when both payment and final approval are complete.</p></details>
        <details><summary>Does that include weekends and delivery?</summary><p>Yes. These are calendar days. Making, checking, packing and delivery within Nigeria are all included.</p></details>
        <details><summary>What if I have an event next week?</summary><p>Tell us the date and city before paying. We’ll check whether we can deliver in time. We can only commit to a special date in writing.</p></details>
        <details><summary>Where can I track my order?</summary><p>Open your order confirmation or shipping email and choose “Track order”. For fitting updates, check your latest message from us. If you ordered by WhatsApp, reply in the same conversation.</p></details>
        <details><summary>Why hasn’t my tracking link changed?</summary><p>The courier may still need to scan the parcel. If the expected delivery date is close or has passed, send us your order reference so we can check.</p></details>
        <details><summary>Can I change the address after I pay?</summary><p>Contact us straight away. We can check the address before dispatch. Once a courier has the parcel, a change may affect the timing or cost. We’ll explain any options first.</p></details>
        <details><summary>Do you deliver outside Nigeria?</summary><p>Contact us before paying. International production usually takes 10–12 days from verified payment. You choose and pay for shipping separately once the outfit is ready. Import charges may apply.</p></details>
      </section>

      <section>
        <h2>Custom orders and calls</h2>
        <details><summary>How is a custom order different from BECOMING?</summary><p>We adapt an existing collection design to fit you. A custom order starts with your idea. We discuss the design, fabric, price and timing individually.</p></details>
        <details><summary>Is the consultation free?</summary><p>Yes. Your introductory call lasts 15 minutes. You don’t need to pay or take measurements to book it.</p></details>
        <details><summary>How do I book a call?</summary><p>Open Custom Orders, tell us briefly what you want, then choose an available time. Check your time zone and look for a confirmation email.</p></details>
        <details><summary>What should I prepare?</summary><p>Think about the occasion, colour, cut, delivery city and date. A budget helps us suggest suitable options, but you can leave it open.</p></details>
        <details><summary>Can you recreate an outfit from a picture?</summary><p>You can show us details you like. We’ll discuss what can be made in SENATTI’s own style and explain any limits before you commit.</p></details>
        <details><summary>Does the ₦185,000 price cover custom outfits?</summary><p>That is the price of a complete BECOMING look. For a custom order, we send a separate quote with the pieces, fabric, fitting arrangements, costs and payment terms.</p></details>
        <details><summary>Does booking a call secure my event date?</summary><p>No. The booking is for the conversation only. We confirm a delivery date separately in writing. The collection’s 14-day promise does not automatically apply.</p></details>
        <details><summary>What if I need to reschedule or miss my call?</summary><p>Follow the instructions in your booking email or contact Client Service. Choose another available time. If no times are available, ask us about the next opening.</p></details>
      </section>

      <section>
        <h2>After delivery and privacy</h2>
        <details><summary>The fit feels wrong. What should I do first?</summary><p>Try the outfit on and tell us where it pulls, feels loose or sits too high or low. Please contact us before arranging an alteration so we can compare it with your approved fit.</p></details>
        <details><summary>Who pays for an alteration?</summary><p>We cover corrections for our errors and reasonable collection and return delivery. If your measurements were inaccurate or you changed your preference, we’ll quote any costs before you decide.</p></details>
        <details><summary>What if the outfit arrives damaged or is the wrong one?</summary><p>Send us your reference and describe the problem. Keep the piece and packaging if possible. We’ll arrange an assessment and explain your options, including a refund where applicable.</p></details>
        <details><summary>Can I exchange it for a different colour?</summary><p>Ask us as early as possible. Once work begins, a change of preference may no longer be possible. If we supplied the wrong colour, please report it so we can correct the issue.</p></details>
        <details><summary>When will a refund reach me?</summary><p>We’ll confirm the amount, payment method and expected timing in writing. Once initiated, a refund may take time to appear. Contact us with the refund reference if it is overdue.</p></details>
        <details><summary>How should I clean the outfit?</summary><p>Follow the instructions supplied with your piece. Protect the embroidery, buttons and metal details. If the instructions are missing, ask us before washing or pressing.</p></details>
        <details><summary>Can you keep my measurements for my next order?</summary><p>Yes, if you ask us to save them. You’ll check them again before each order. You can request changes or removal by writing to <a href="mailto:info@senatti.co">info@senatti.co</a>.</p></details>
        <details><summary>Who can see my fitting photos?</summary><p>Only authorised people who need them for your fit review. You can choose guidance without photos. We do not use private fitting images for advertising.</p></details>
      </section>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
        <Link to={shopHref('pages/track-order')}>Track order</Link>
        <Link to={shopHref('pages/fit')}>Fit guide</Link>
        <Link to={shopHref('pages/client-service')}>Contact Client Service</Link>
      </div>
    </main>
  );
}

export function FitGuidePage() {
  return (
    <main className="shop-content" style={pageStyle}>
      <p className="eyebrow">Fit guide</p>
      <h1>How to measure</h1>
      <p>Wear light clothing and stand naturally. Ask someone to help if you can. Use a soft tape, keep it level around the body and measure twice. Leave the extra room for movement to us.</p>
      <div style={tableWrapStyle}>
        <table style={tableStyle}>
          <thead>
            <tr>
              <th scope="col" style={cellStyle}>Measurement</th>
              <th scope="col" style={cellStyle}>Where to place the tape</th>
            </tr>
          </thead>
          <tbody>
            <tr><th scope="row" style={cellStyle}>Height</th><td style={cellStyle}>Stand barefoot and measure from the floor to the top of your head.</td></tr>
            <tr><th scope="row" style={cellStyle}>Chest</th><td style={cellStyle}>Pass under the arms and around the fullest part of the chest.</td></tr>
            <tr><th scope="row" style={cellStyle}>Abdomen</th><td style={cellStyle}>Measure around the fullest part of your midsection as you breathe normally.</td></tr>
            <tr><th scope="row" style={cellStyle}>Shoulders</th><td style={cellStyle}>Measure across your back between the points of your shoulders.</td></tr>
            <tr><th scope="row" style={cellStyle}>Upper arm</th><td style={cellStyle}>Measure around the fullest part with your arm relaxed.</td></tr>
            <tr><th scope="row" style={cellStyle}>Sleeve</th><td style={cellStyle}>Measure from the shoulder point to the desired sleeve end with the elbow slightly bent.</td></tr>
            <tr><th scope="row" style={cellStyle}>Tunic length</th><td style={cellStyle}>Start beside the neck at the high point of the shoulder and measure down to the intended hem.</td></tr>
            <tr><th scope="row" style={cellStyle}>Waist</th><td style={cellStyle}>Measure around the body where you actually wear your waistband.</td></tr>
            <tr><th scope="row" style={cellStyle}>Hip or seat</th><td style={cellStyle}>Stand with feet together and measure around the fullest part of the seat.</td></tr>
            <tr><th scope="row" style={cellStyle}>Thigh</th><td style={cellStyle}>Measure around the fullest part of one upper thigh, just below the crotch.</td></tr>
            <tr><th scope="row" style={cellStyle}>Trouser length</th><td style={cellStyle}>Measure down the outside of the leg from the intended waistband to the ankle or your preferred hem.</td></tr>
          </tbody>
        </table>
      </div>
      <h2>Using trousers you already own</h2>
      <p>Tell us if you measured flat across the waistband or all the way around it. If we need the inside leg, the distance from the waistband to the crotch or the width at the hem, we’ll guide you. Enter each number as you read it.</p>
      <h2>If you are unsure</h2>
      <p>Leave the measurement for review and choose “Guide me privately”. A photograph is optional. If we request one, use the private link and show only the area needed. You may leave your face out.</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
        <Link to={shopHref('pages/client-service')}>Contact Client Service</Link>
      </div>
    </main>
  );
}

export function ClientServicePage() {
  return (
    <main className="shop-content" style={pageStyle}>
      <p className="eyebrow">Senatti House</p>
      <h1>Client Service</h1>
      <p>A question about a cuff, a fitting or an order already under way? We’ll help you with the details.</p>
      <p><strong>Email</strong> <a href="mailto:info@senatti.co">info@senatti.co</a></p>
      <p><strong>Phone and WhatsApp</strong> <a href="tel:+2348136047371">+234 813 604 7371</a></p>
      <p><strong>House</strong> Senatti House Ltd., Abuja, Nigeria</p>
      <h2>Clients outside Nigeria</h2>
      <p>Tell us the look, quantity, destination city and country, and any date you have in mind. We’ll check what is possible and explain production, shipping and import charges before you decide.</p>
      <h2>Order help</h2>
      <p>For an existing order, include your reference and a brief account of what happened. If you are reporting damage, please keep the item and packaging available for review where possible.</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
        <Link to={shopHref('pages/track-order')}>Track order</Link>
        <a href="https://wa.me/2348136047371" target="_blank" rel="noopener noreferrer">Message SENATTI on WhatsApp</a>
      </div>
    </main>
  );
}

export function TrackOrderPage() {
  return (
    <main className="shop-content" style={pageStyle}>
      <p className="eyebrow">Orders</p>
      <h1>Order tracking</h1>
      <p>Find out where your order is and what happens next.</p>
      <h2>Open your latest email from SENATTI</h2>
      <p>Choose “Track order” in your order confirmation or shipping email. The link takes you to your own order page. You may be asked to confirm your details first.</p>
      <h2>Before we send your parcel</h2>
      <p>If we’re waiting for your measurements or final approval, use the private fitting link in your email. Check your latest message from us for the next step. Your order may still show as awaiting shipment while we make it.</p>
      <h2>Once your parcel leaves us</h2>
      <p>We’ll send the courier’s name and tracking details when available. The first update may take a little time to appear. If there’s no tracking link, we’ll tell you how to get an update.</p>
      <h2>Can’t find the email?</h2>
      <p>Check your spam or promotions folder. If it’s missing, contact us with the email or phone number you used to order and your order number, if you have it. We’ll check your details and help you regain access.</p>
      <h2>Ordered through WhatsApp?</h2>
      <p>Reply in your existing conversation with your order number. We’ll share the latest confirmed update privately.</p>
      <h2>Marked delivered but missing?</h2>
      <p>If you haven’t received the parcel, please tell us immediately. We’ll check the delivery record and follow up with the courier.</p>
      <p><Link to={shopHref('pages/client-service')}>Get help with my order</Link></p>
    </main>
  );
}

export function PrivacyPolicyPage() {
  return (
    <main className="shop-content" style={pageStyle}>
      <p className="eyebrow">Legal</p>
      <h1>Privacy Policy</h1>
      <p>Effective {'{{effective_date}}'}</p>
      <h2>Who controls your information</h2>
      <p>Senatti House Ltd., RC 9909819, Abuja, Nigeria, is the controller of your personal information. For privacy questions or requests, email <a href="mailto:info@senatti.co">info@senatti.co</a> or call <a href="tel:+2348136047371">+234 813 604 7371</a>.</p>
      <h2>Orders, bookings and support</h2>
      <p>We use your name, contact details, delivery address, orders, messages and payment references to answer questions, take payment, deliver and provide support. For a custom call we also use your brief, chosen time, time zone and any budget or event date you share. We use these details to take steps you request, fulfil our agreement and meet legal record-keeping duties.</p>
      <p>If you do not supply necessary contact, delivery or fit information, we may be unable to complete the order. You can ask for help with any field. We do not ask you to send card credentials to our staff.</p>
      <h2>Your fit</h2>
      <p>We use the measurements, garment preferences and approvals needed for your order to prepare and verify the fit. Our team reviews these details. We seek separate permission for optional fitting photographs and for keeping a reusable profile. You can order without either. We do not use fitting photographs for publicity.</p>
      <h2>Previews and updates</h2>
      <p>With your consent, we use your name, location, contact choice, invitation source and any look preference to send the specific preview or availability update you requested. We record your permission and any changes. We do not add you to ongoing marketing when you place an order.</p>
      <h2>Security and records</h2>
      <p>We process limited device, network and activity records to protect the site and prevent misuse, based on our legitimate interests in security and fraud prevention. We also keep records needed to comply with law or handle claims. Optional analytics or advertising tools require your separate choice. Our Cookie Notice explains the controls.</p>
      <p>We do not make decisions with legal or similarly significant effects about you solely through automated processing. A member of our team reviews fit and disputed payments.</p>
      <h2>Who may receive information</h2>
      <p>Our team sees only what it needs. Providers may include our website host, Paystack, calendar and call services, email, WhatsApp, secure storage and couriers. We may share information with advisers or authorities where legally necessary. We do not sell your data.</p>
      <p>If information is processed outside Nigeria, we apply the safeguards and obtain any permissions required for that transfer. Contact us for details. We limit access, protect private records and restrict fitting photographs to the people assessing them.</p>
      <h2>How long we keep information</h2>
      <p>We remove active preview details on withdrawal or within {'{{waitlist_period}}'} of the campaign ending, whichever comes first. Minimal consent and suppression records are kept for {'{{consent_period}}'} after the last preference change. Enquiries and booking records are kept for {'{{enquiry_period}}'} after closure and security logs for {'{{logs_period}}'} from collection.</p>
      <p>Unused drafts expire after {'{{draft_period}}'} of inactivity. We remove fitting photographs within {'{{photo_period}}'} of fit approval or closure of an open correction. Optional profiles are removed on withdrawal or after {'{{profile_period}}'} of inactivity.</p>
      <p>We retain order and payment records for {'{{order_period}}'} after fulfilment, necessary order measurements for {'{{fit_period}}'} after delivery and case files for {'{{case_period}}'} after resolution. We delete or anonymise expired records, except where a legal duty or specific dispute requires limited retention.</p>
      <h2>Your rights</h2>
      <p>Write to <a href="mailto:info@senatti.co">info@senatti.co</a> to request access, correction, deletion, restriction or portability where applicable, or object to processing. We may verify your identity first. You can withdraw consent at any time without affecting prior lawful processing. Use the unsubscribe link or reply STOP on WhatsApp to stop preview messages. Essential order updates continue.</p>
      <p>You may complain to the Nigeria Data Protection Commission at <a href="https://ndpc.gov.ng/" target="_blank" rel="noopener noreferrer">ndpc.gov.ng</a>. We publish updates here with their effective date and seek fresh permission where required.</p>
      <p><Link to={shopHref('pages/cookies')}>Cookie Notice</Link></p>
    </main>
  );
}

export function CookiesPage() {
  return (
    <main className="shop-content" style={pageStyle}>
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
