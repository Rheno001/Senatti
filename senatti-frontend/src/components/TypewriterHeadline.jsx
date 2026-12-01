import { useEffect, useState } from 'react';

const SEGMENTS = [
  { text: 'Made with ', breakAfter: true, em: false },
  { text: 'Intention.', breakAfter: true, em: false, pauseAfter: 280 },
  { text: 'Worn with Presence.', breakAfter: false, em: true },
];

const TOTAL_CHARS = SEGMENTS.reduce((sum, seg) => sum + seg.text.length, 0);

function renderSegments(charCount, { showCaret = false, isDone = false } = {}) {
  let remaining = charCount;
  const nodes = [];
  let caretPlaced = false;

  SEGMENTS.forEach((seg, idx) => {
    const take = Math.max(0, Math.min(seg.text.length, remaining));
    remaining -= take;

    const slice = seg.text.slice(0, take);
    const isActiveSegment =
      showCaret &&
      !caretPlaced &&
      (take < seg.text.length || (idx === SEGMENTS.length - 1 && take === seg.text.length));

    if (isActiveSegment) {
      caretPlaced = true;
    }

    const caretEl = isActiveSegment ? (
      <span
        key="caret"
        className={`typing-caret ${isDone ? 'typing-caret--done' : ''}`.trim()}
        aria-hidden="true"
      />
    ) : null;

    if (slice.length > 0 || isActiveSegment) {
      nodes.push(
        seg.em ? (
          <em key={idx}>
            {slice}
            {caretEl}
          </em>
        ) : (
          <span key={idx}>
            {slice}
            {caretEl}
          </span>
        )
      );
    }

    if (seg.breakAfter && take === seg.text.length && remaining > 0) {
      nodes.push(
        <br key={`br-${idx}`} className={idx === 0 ? 'hero-line-break' : undefined} />
      );
    }
  });

  return nodes;
}

export default function TypewriterHeadline() {
  const [count, setCount] = useState(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return TOTAL_CHARS;
    }
    return 0;
  });

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setCount(TOTAL_CHARS);
      return;
    }

    let timeoutId;
    let current = 0;

    // Boundary after "Made with Intention." to add a subtle editorial breath
    const intentionEnd = SEGMENTS[0].text.length + SEGMENTS[1].text.length;

    function tick() {
      current += 1;
      setCount(current);

      if (current < TOTAL_CHARS) {
        const delay = current === intentionEnd ? 320 : 42;
        timeoutId = window.setTimeout(tick, delay);
      }
    }

    timeoutId = window.setTimeout(tick, 260);
    return () => window.clearTimeout(timeoutId);
  }, []);

  const isDone = count >= TOTAL_CHARS;

  return (
    <h1 className="hero-typewriter" aria-label="Made with Intention. Worn with Presence.">
      <span className="typewriter-ghost" aria-hidden="true">
        Made with <br className="hero-line-break" />
        Intention.
        <br />
        <em>Worn with Presence.</em>
      </span>
      <span className="typewriter-live" aria-hidden="true">
        {renderSegments(count, { showCaret: true, isDone })}
      </span>
    </h1>
  );
}
