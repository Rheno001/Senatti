/**
 * Safe controlled formatter & personalizer for Senatti email campaigns.
 * Escapes all HTML first, then applies strict inline formatting:
 * - Paragraphs (double newline)
 * - Line breaks (single newline)
 * - Bold (**text**)
 * - HTTPS/HTTP Links ([label](https://...))
 * - Personalization placeholders: {{first_name}}, {{email}}
 */

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Strips markdown-like characters from recipient fields so personalized values
 * cannot trigger unintended bold/link formatting.
 */
function sanitizePlaceholderValue(value) {
  return String(value ?? '')
    .replace(/[\r\n]/g, ' ')
    .replace(/[*[\]()\\]/g, '')
    .trim();
}

function isSafeHttpUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Substitutes {{first_name}} and {{email}} safely with graceful defaults.
 */
export function personalizeText(templateText, { firstName, email } = {}) {
  const safeFirst = sanitizePlaceholderValue(firstName) || 'there';
  const safeEmail = sanitizePlaceholderValue(email) || '';

  return String(templateText ?? '')
    .replace(/\{\{\s*first_name\s*\}\}/gi, safeFirst)
    .replace(/\{\{\s*email\s*\}\}/gi, safeEmail);
}

/**
 * Formats an escaped single line of text with safe **bold** and [label](https://url) links.
 */
function formatInlineMarkdown(escapedLine) {
  const tokenMap = [];
  const withPlaceholders = escapedLine.replace(
    /\[([^\]]+)\]\(([^)\s]+)\)/gi,
    (match, label, url) => {
      const decodedUrl = url.replace(/&amp;/g, '&');
      if (!isSafeHttpUrl(decodedUrl)) {
        return label;
      }
      const idx = tokenMap.length;
      const safeHref = escapeHtml(decodedUrl);
      tokenMap.push(
        `<a href="${safeHref}" target="_blank" rel="noopener noreferrer" style="color:#3b2321;text-decoration:underline;">${label}</a>`
      );
      return `\u0000LINK${idx}\u0000`;
    }
  );

  const withBold = withPlaceholders.replace(
    /\*\*([^*\n]+)\*\*/g,
    '<strong style="font-weight:600;color:#2e2420;">$1</strong>'
  );

  return withBold.replace(/\u0000LINK(\d+)\u0000/g, (_, idx) => tokenMap[Number(idx)] ?? '');
}

/**
 * Converts a personalized admin message into safe HTML paragraphs and clean plain text.
 */
export function formatCampaignMessage(rawMessage, recipient = {}) {
  const personalized = personalizeText(rawMessage, recipient).replace(/\r\n/g, '\n');

  const paragraphs = personalized
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const htmlParagraphs = paragraphs.map((paragraph) => {
    const lines = paragraph.split('\n').map((line) => formatInlineMarkdown(escapeHtml(line)));
    return `<p style="margin:0 0 18px 0;color:#2e2420;">${lines.join('<br />')}</p>`;
  });

  // Plain-text fallback removes ** markers cleanly while keeping link URLs readable
  const plainText = paragraphs
    .map((paragraph) =>
      paragraph
        .replace(/\*\*([^*\n]+)\*\*/g, '$1')
        .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/gi, '$1 ($2)')
    )
    .join('\n\n');

  return {
    htmlBody: htmlParagraphs.join('\n              '),
    textBody: plainText,
  };
}
