import { useState, useRef } from 'react';
import Thread from '../components/Thread';
import { useMeta } from '../hooks/useMeta';
import corridorImg from '../assets/media/corridor.webp';
import { joinWaitlist } from '../services/api';

export default function Waitlist() {
  useMeta(
    'The waitlist — Becoming | SENATTI',
    'Request release correspondence for Becoming, Collection 001 from Senatti.'
  );

  const [submitted, setSubmitted] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const firstNameRef = useRef(null);
  const lastNameRef = useRef(null);
  const emailRef = useRef(null);
  const headingRef = useRef(null);

  function clearValidity(ref) {
    if (ref.current) ref.current.setCustomValidity('');
  }

  async function handleSubmit(e) {
    e.preventDefault();

    const form = e.target;
    const firstName = form.elements.namedItem('firstName').value.trim();
    if (!firstName) {
      firstNameRef.current.setCustomValidity('Please enter your first name.');
      firstNameRef.current.reportValidity();
      return;
    }
    firstNameRef.current.setCustomValidity('');

    const lastName = form.elements.namedItem('lastName').value.trim();
    if (!lastName) {
      lastNameRef.current.setCustomValidity('Please enter your last name.');
      lastNameRef.current.reportValidity();
      return;
    }
    lastNameRef.current.setCustomValidity('');

    const email = form.elements.namedItem('email').value.trim();
    if (!email) {
      emailRef.current.setCustomValidity('Please enter your email address.');
      emailRef.current.reportValidity();
      return;
    }
    emailRef.current.setCustomValidity('');

    const look = form.elements.namedItem('look').value;
    const source = look ? `waitlist-${look.toLowerCase()}` : 'waitlist-website';

    const consent = form.elements.marketingConsent?.checked === true;
    if (!consent) {
      setFeedback({ type: 'error', message: 'Please confirm your consent to join the waitlist.' });
      return;
    }

    setLoading(true);
    setFeedback(null);

    const result = await joinWaitlist({
      firstName,
      lastName,
      email,
      source,
      marketingConsent: true,
    });

    setLoading(false);

    if (result.outcome === 'success') {
      setSuccessMessage(result.message);
      setSubmitted(true);
      try {
        localStorage.setItem('senatti_waitlist_joined', '1');
      } catch {
        // Ignore storage errors
      }
      setTimeout(() => headingRef.current?.focus(), 50);
      return;
    }

    if (result.outcome === 'conflict') {
      setFeedback({ type: 'conflict', message: result.message });
      return;
    }

    if (result.outcome === 'validation') {
      const refMap = {
        firstName: firstNameRef,
        lastName: lastNameRef,
        email: emailRef,
      };
      const firstIssue = result.errors?.[0];
      const targetRef = firstIssue ? refMap[firstIssue.field] : null;
      if (targetRef?.current) {
        targetRef.current.setCustomValidity(firstIssue.message);
        targetRef.current.reportValidity();
        targetRef.current.addEventListener(
          'input',
          () => targetRef.current && targetRef.current.setCustomValidity(''),
          { once: true }
        );
      }
      setFeedback({ type: 'error', message: firstIssue?.message || result.message });
      return;
    }

    setFeedback({ type: 'error', message: result.message });
  }

  function handleEdit() {
    setSubmitted(false);
    setFeedback(null);
    setTimeout(() => firstNameRef.current?.focus(), 50);
  }

  return (
    <section className="wait-page">
      <div className="wait-portrait">
        <img
          src={corridorImg}
          alt="A study of the black kaftan framed by the deep shadows of a terracotta corridor."
          fetchPriority="high"
        />
        <div className="wait-overlay">
          <p className="eyebrow">
            <Thread /> Collection 001
          </p>
          <p className="wait-title">Becoming</p>
        </div>
      </div>

      <div className="wait-copy">
        <p className="eyebrow">Private correspondence</p>
        <h1>The waitlist</h1>
        <p className="wait-intro">
          Leave your details for the first word on the release of Collection 001.
        </p>

        {!submitted && (
          <form id="wait-form" onSubmit={handleSubmit} noValidate>
            <div className="name-row">
              <div>
                <label htmlFor="first-name">First name</label>
                <input
                  ref={firstNameRef}
                  name="firstName"
                  id="first-name"
                  required
                  maxLength={80}
                  autoComplete="given-name"
                  placeholder="First name"
                  onInput={() => clearValidity(firstNameRef)}
                  disabled={loading}
                />
              </div>
              <div>
                <label htmlFor="last-name">Last name</label>
                <input
                  ref={lastNameRef}
                  name="lastName"
                  id="last-name"
                  required
                  maxLength={80}
                  autoComplete="family-name"
                  placeholder="Last name"
                  onInput={() => clearValidity(lastNameRef)}
                  disabled={loading}
                />
              </div>
            </div>

            <label htmlFor="email">Email address</label>
            <input
              ref={emailRef}
              name="email"
              id="email"
              type="email"
              required
              maxLength={200}
              autoComplete="email"
              placeholder="you@example.com"
              onInput={() => clearValidity(emailRef)}
              disabled={loading}
            />

            <label htmlFor="look">
              Piece of interest <small>(optional)</small>
            </label>
            <select name="look" id="look" disabled={loading}>
              <option value="">The collection</option>
              <option>Conviction</option>
              <option>Growth</option>
              <option>Clarity</option>
            </select>

            {feedback && (
              <p className={`wait-feedback wait-feedback--${feedback.type}`} role="alert">
                {feedback.message}
              </p>
            )}

            <p className="privacy-note">
              Your details are used solely to send you release correspondence from the House.
            </p>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', fontSize: '0.88rem', lineHeight: 1.4, marginTop: '0.75rem' }}>
              <input type="checkbox" name="marketingConsent" defaultChecked={false} required disabled={loading} style={{ width: 'auto', marginTop: '0.2rem' }} />
              <span>
                I agree to receive BECOMING preview and ordering updates in accordance with the{' '}
                {import.meta.env.DEV ? <Link to="/pages/waitlist-privacy">Waitlist Privacy Notice</Link> : 'Waitlist Privacy Notice'}.
              </span>
            </label>

            <button
              type="submit"
              className="button dark-button"
              disabled={loading}
              aria-busy={loading}
            >
              {loading ? 'Sending\u2026' : 'Join the waitlist'}
            </button>
          </form>
        )}

        {submitted && (
          <div className="draft-state" id="draft-state">
            <h2 tabIndex={-1} id="draft-heading" ref={headingRef}>
              You&rsquo;re on the list.
            </h2>
            <p className="body-text">
              {successMessage ||
                'Thank you for joining the Senatti waitlist. You will receive private correspondence when new details about Collection 001 are shared.'}
            </p>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', fontSize: '0.88rem', lineHeight: 1.4, marginTop: '0.75rem' }}>
              <input type="checkbox" name="marketingConsent" defaultChecked={false} required disabled={loading} style={{ width: 'auto', marginTop: '0.2rem' }} />
              <span>
                I agree to receive BECOMING preview and ordering updates in accordance with the{' '}
                {import.meta.env.DEV ? <Link to="/pages/waitlist-privacy">Waitlist Privacy Notice</Link> : 'Waitlist Privacy Notice'}.
              </span>
            </label>

            <button type="button" id="edit-request" className="text-link" onClick={handleEdit}>
              Use a different email
            </button>
            <p className="plain-contact">
              Questions?{' '}
              <a href="mailto:info@senatti.co">info@senatti.co</a>
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
