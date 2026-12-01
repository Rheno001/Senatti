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
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success'|'conflict'|'error', message: string }
  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const headingRef = useRef(null);

  function handleNameInput() {
    if (nameRef.current) nameRef.current.setCustomValidity('');
  }

  async function handleSubmit(e) {
    e.preventDefault();

    const form = e.target;
    const name = form.elements.namedItem('name').value.trim();
    if (!name) {
      nameRef.current.setCustomValidity('Please enter your name.');
      nameRef.current.reportValidity();
      return;
    }
    nameRef.current.setCustomValidity('');

    const email = form.elements.namedItem('email').value.trim();
    const look = form.elements.namedItem('look').value;
    const source = look ? `waitlist-${look.toLowerCase()}` : 'waitlist-website';

    setLoading(true);
    setFeedback(null);

    const result = await joinWaitlist({ email, source, marketingConsent: false });

    setLoading(false);

    if (result.outcome === 'success') {
      setSubmitted(true);
      setTimeout(() => headingRef.current?.focus(), 50);
      return;
    }

    if (result.outcome === 'conflict') {
      setFeedback({ type: 'conflict', message: result.message });
      return;
    }

    if (result.outcome === 'validation') {
      // Surface first field-level error on the matching input if possible
      const emailError = result.errors?.find((e) => e.field === 'email');
      if (emailError && emailRef.current) {
        emailRef.current.setCustomValidity(emailError.message);
        emailRef.current.reportValidity();
        emailRef.current.addEventListener(
          'input',
          () => emailRef.current && emailRef.current.setCustomValidity(''),
          { once: true }
        );
      }
      setFeedback({ type: 'error', message: result.message });
      return;
    }

    // network or server error
    setFeedback({ type: 'error', message: result.message });
  }

  function handleEdit() {
    setSubmitted(false);
    setFeedback(null);
    setTimeout(() => nameRef.current?.focus(), 50);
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
            <label htmlFor="full-name">Full name</label>
            <input
              ref={nameRef}
              name="name"
              id="full-name"
              required
              maxLength={90}
              autoComplete="name"
              placeholder="Your name"
              onInput={handleNameInput}
              disabled={loading}
            />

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
              Thank you for joining the Senatti waitlist. A confirmation has been sent to your
              inbox. You will receive private correspondence when new details about Collection 001
              are shared.
            </p>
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
