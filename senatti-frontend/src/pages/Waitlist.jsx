import { useState, useRef } from 'react';
import Thread from '../components/Thread';
import { useMeta } from '../hooks/useMeta';
import corridorImg from '../assets/media/corridor.webp';

export default function Waitlist() {
  useMeta(
    'The waitlist — Becoming | SENATTI',
    'Request release correspondence for Becoming, Collection 001 from Senatti.'
  );

  const [submitted, setSubmitted] = useState(false);
  const [draftLink, setDraftLink] = useState('#');
  const nameRef = useRef(null);
  const headingRef = useRef(null);

  function handleSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const name = form.elements.namedItem('name').value.trim();
    if (!name) {
      nameRef.current.setCustomValidity('Please enter your name.');
      nameRef.current.reportValidity();
      return;
    }
    const email = form.elements.namedItem('email').value.trim();
    const look = form.elements.namedItem('look').value;
    const body = [
      'Hello Senatti,', '',
      'I would like to receive release updates for Collection 001 — Becoming.',
      '', 'Name: ' + name, 'Email: ' + email,
      ...(look ? ['Piece of interest: ' + look] : []), '', 'Thank you.'
    ].join('\n');

    setDraftLink(
      'mailto:info@senatti.co?subject=' +
      encodeURIComponent('Becoming — waitlist request') +
      '&body=' + encodeURIComponent(body)
    );
    setSubmitted(true);
    setTimeout(() => headingRef.current?.focus(), 50);
  }

  function handleEdit() {
    setSubmitted(false);
    setTimeout(() => nameRef.current?.focus(), 50);
  }

  function handleNameInput() {
    if (nameRef.current) {
      nameRef.current.setCustomValidity('');
    }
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
          <form id="wait-form" onSubmit={handleSubmit}>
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
            />

            <label htmlFor="email">Email address</label>
            <input
              name="email"
              id="email"
              type="email"
              required
              maxLength={200}
              autoComplete="email"
              placeholder="you@example.com"
            />

            <label htmlFor="look">
              Piece of interest <small>(optional)</small>
            </label>
            <select name="look" id="look">
              <option value="">The collection</option>
              <option>Conviction</option>
              <option>Growth</option>
              <option>Clarity</option>
            </select>

            <p className="privacy-note">
              Prepare an email request to the House. You can review it before sending.
            </p>
            <button type="submit" className="button dark-button">Prepare my request</button>
          </form>
        )}

        {submitted && (
          <div className="draft-state" id="draft-state">
            <h2 tabIndex={-1} id="draft-heading" ref={headingRef}>Your request is ready.</h2>
            <p className="body-text">
              Open the draft in your email app and send it to the House to request release updates.
            </p>
            <a href={draftLink} id="draft-link" className="button dark-button">Open email draft</a>
            <button type="button" id="edit-request" className="text-link" onClick={handleEdit}>
              Edit my details
            </button>
            <p className="plain-contact">
              Prefer to write directly? <a href="mailto:info@senatti.co">info@senatti.co</a>
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
