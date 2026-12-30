import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { shopHref } from '../config/shop';

const CONSENT_KEY = 'senatti_cookie_consent';

export function getCookieConsent() {
  try {
    const raw = localStorage.getItem(CONSENT_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export default function CookieSettings({ open, onClose }) {
  const [analytics, setAnalytics] = useState(false);
  const [advertising, setAdvertising] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const current = getCookieConsent();
    if (current) {
      setAnalytics(Boolean(current.analytics));
      setAdvertising(Boolean(current.advertising));
    }
    setSaved(false);
  }, [open]);

  if (!open) return null;

  function savePreferences(nextAnalytics, nextAdvertising) {
    try {
      localStorage.setItem(
        CONSENT_KEY,
        JSON.stringify({
          necessary: true,
          analytics: Boolean(nextAnalytics),
          advertising: Boolean(nextAdvertising),
          updatedAt: new Date().toISOString(),
        })
      );
    } catch {
      // ignore storage errors
    }
    setSaved(true);
    setTimeout(() => {
      onClose();
    }, 300);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cookie-settings-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'rgba(18, 17, 16, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
    >
      <div
        style={{
          background: '#f8f6f2',
          color: '#181715',
          maxWidth: '30rem',
          width: '100%',
          padding: '1.75rem',
          border: '1px solid rgba(24,23,21,0.16)',
        }}
      >
        <p className="eyebrow">Privacy preferences</p>
        <h2 id="cookie-settings-title" style={{ marginTop: '0.25rem', marginBottom: '0.75rem' }}>
          Cookie settings
        </h2>
        <p style={{ fontSize: '0.92rem', lineHeight: 1.5, marginBottom: '1rem' }}>
          Necessary tools stay active for security and session continuity. Optional analytics and advertising tools remain off unless you enable them.{' '}
          {import.meta.env.DEV && <Link to={shopHref('pages/cookies')} onClick={onClose}>Cookie Notice</Link>}
        </p>

        <div style={{ display: 'grid', gap: '0.75rem', marginBottom: '1.25rem', fontSize: '0.92rem' }}>
          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
            <span><strong>Necessary</strong> (always active)</span>
            <input type="checkbox" checked disabled />
          </label>
          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
            <span><strong>Optional analytics</strong></span>
            <input type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} />
          </label>
          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
            <span><strong>Optional advertising</strong></span>
            <input type="checkbox" checked={advertising} onChange={(e) => setAdvertising(e.target.checked)} />
          </label>
        </div>

        {saved && <p style={{ fontSize: '0.85rem', marginBottom: '0.75rem' }}>Preferences saved.</p>}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="button ivory-button"
            onClick={() => savePreferences(false, false)}
          >
            Decline optional
          </button>
          <button
            type="button"
            className="button ivory-button"
            onClick={() => savePreferences(analytics, advertising)}
          >
            Save choices
          </button>
          <button
            type="button"
            className="button dark-button"
            onClick={() => savePreferences(true, true)}
          >
            Accept all
          </button>
        </div>
      </div>
    </div>
  );
}
