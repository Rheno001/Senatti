import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Thread from './Thread';
import { joinWaitlist } from '../services/api';

const DISMISSED_KEY = 'senatti_waitlist_popup_dismissed';
const JOINED_KEY = 'senatti_waitlist_joined';

export default function WaitlistPopup() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [feedback, setFeedback] = useState(null);

  const firstNameRef = useRef(null);
  const lastNameRef = useRef(null);
  const emailRef = useRef(null);

  const isWaitlistPage = pathname === '/waitlist';

  useEffect(() => {
    function handleOpenEvent() {
      setSubmitted(false);
      setFeedback(null);
      setOpen(true);
    }
    window.addEventListener('senatti:open-waitlist', handleOpenEvent);
    return () => window.removeEventListener('senatti:open-waitlist', handleOpenEvent);
  }, []);

  useEffect(() => {
    if (isWaitlistPage) {
      setOpen(false);
      return;
    }

    try {
      if (
        sessionStorage.getItem(DISMISSED_KEY) === '1' ||
        localStorage.getItem(JOINED_KEY) === '1'
      ) {
        return;
      }
    } catch {
      // Ignore storage access errors in restricted browsers
    }

    const timer = window.setTimeout(() => {
      setOpen(true);
    }, 1100);

    return () => window.clearTimeout(timer);
  }, [isWaitlistPage]);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      firstNameRef.current?.focus();
    }, 60);

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        handleDismiss();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  function handleDismiss() {
    setOpen(false);
    try {
      sessionStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();

    const trimmedFirst = firstName.trim();
    if (!trimmedFirst) {
      firstNameRef.current?.setCustomValidity('Please enter your first name.');
      firstNameRef.current?.reportValidity();
      return;
    }
    firstNameRef.current?.setCustomValidity('');

    const trimmedLast = lastName.trim();
    if (!trimmedLast) {
      lastNameRef.current?.setCustomValidity('Please enter your last name.');
      lastNameRef.current?.reportValidity();
      return;
    }
    lastNameRef.current?.setCustomValidity('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      emailRef.current?.setCustomValidity('Please enter your email address.');
      emailRef.current?.reportValidity();
      return;
    }
    emailRef.current?.setCustomValidity('');

    if (!consent) {
      setFeedback({ type: 'error', message: 'Please confirm your consent to join the waitlist.' });
      return;
    }

    setLoading(true);
    setFeedback(null);

    const result = await joinWaitlist({
      firstName: trimmedFirst,
      lastName: trimmedLast,
      email: trimmedEmail,
      source: 'waitlist-popup',
      marketingConsent: true,
    });

    setLoading(false);

    if (result.outcome === 'success') {
      setSuccessMessage(result.message);
      setSubmitted(true);
      try {
        localStorage.setItem(JOINED_KEY, '1');
        sessionStorage.setItem(DISMISSED_KEY, '1');
      } catch {
        // Ignore storage errors
      }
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
      }
      setFeedback({ type: 'error', message: firstIssue?.message || result.message });
      return;
    }

    setFeedback({ type: 'error', message: result.message });
  }

  if (!open) return null;

  return (
    <div
      className="waitlist-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleDismiss();
      }}
    >
      <div
        className="waitlist-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="waitlist-modal-title"
      >
        <button
          type="button"
          className="waitlist-modal-close"
          aria-label="Close waitlist banner"
          onClick={handleDismiss}
        >
          ×
        </button>

        <p className="eyebrow waitlist-modal-eyebrow">
          <Thread /> Collection 001 · Becoming
        </p>

        {!submitted ? (
          <>
            <h2 id="waitlist-modal-title">Sign up for the waitlist</h2>
            <p className="body-text waitlist-modal-desc">
              Receive private correspondence and the first word on the release of Collection 001.
            </p>

            <form className="waitlist-modal-form" onSubmit={handleSubmit} noValidate>
              <div className="name-row">
                <div>
                  <label htmlFor="popup-waitlist-first-name">First name</label>
                  <input
                    ref={firstNameRef}
                    id="popup-waitlist-first-name"
                    name="firstName"
                    required
                    maxLength={80}
                    autoComplete="given-name"
                    placeholder="First name"
                    value={firstName}
                    onChange={(e) => {
                      setFirstName(e.target.value);
                      e.target.setCustomValidity('');
                    }}
                    disabled={loading}
                  />
                </div>
                <div>
                  <label htmlFor="popup-waitlist-last-name">Last name</label>
                  <input
                    ref={lastNameRef}
                    id="popup-waitlist-last-name"
                    name="lastName"
                    required
                    maxLength={80}
                    autoComplete="family-name"
                    placeholder="Last name"
                    value={lastName}
                    onChange={(e) => {
                      setLastName(e.target.value);
                      e.target.setCustomValidity('');
                    }}
                    disabled={loading}
                  />
                </div>
              </div>

              <label htmlFor="popup-waitlist-email">Email address</label>
              <input
                ref={emailRef}
                id="popup-waitlist-email"
                name="email"
                type="email"
                required
                maxLength={200}
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  e.target.setCustomValidity('');
                }}
                disabled={loading}
              />

              {feedback && (
                <p className={`wait-feedback wait-feedback--${feedback.type}`} role="alert">
                  {feedback.message}
                </p>
              )}

              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', fontSize: '0.85rem', lineHeight: 1.4, marginTop: '0.75rem' }}>
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  required
                  disabled={loading}
                  style={{ width: 'auto', marginTop: '0.2rem' }}
                />
                <span>
                  I agree to receive BECOMING preview and ordering updates in accordance with the{' '}
                  {import.meta.env.DEV ? <Link to="/pages/waitlist-privacy" onClick={() => dismissPopup()}>Waitlist Privacy Notice</Link> : 'Waitlist Privacy Notice'}.
                </span>
              </label>

              <button
                type="submit"
                className="button dark-button waitlist-modal-submit"
                disabled={loading}
                aria-busy={loading}
              >
                {loading ? 'Sending…' : 'Sign up for waitlist'}
              </button>
            </form>

            <div className="waitlist-modal-footer">
              <button
                type="button"
                className="waitlist-modal-later"
                onClick={handleDismiss}
              >
                Maybe later
              </button>
            </div>
          </>
        ) : (
          <div className="waitlist-modal-success">
            <h2 id="waitlist-modal-title">You&rsquo;re on the list.</h2>
            <p className="body-text waitlist-modal-desc">
              {successMessage ||
                'Thank you for joining the Senatti waitlist. Your email has been recorded for private release correspondence.'}
            </p>
            <button
              type="button"
              className="button dark-button waitlist-modal-submit"
              onClick={handleDismiss}
            >
              Continue to Senatti
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
