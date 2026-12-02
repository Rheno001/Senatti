import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resend } from 'resend';
import env from '../config/env.js';

const DEFAULT_FROM_EMAIL = 'Senatti <info@senatti.co>';
const LOGO_CID = 'senatti-wordmark';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOGO_PATH = path.resolve(__dirname, '../assets/senatti-wordmark.png');

let cachedLogoBuffer = null;
try {
  cachedLogoBuffer = fs.readFileSync(LOGO_PATH);
} catch {
  cachedLogoBuffer = null;
}

/**
 * Escapes HTML special characters in user-supplied values before embedding in HTML emails.
 */
function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Builds the personalized HTML and plain-text content for the Senatti waitlist confirmation email.
 * Includes the Senatti wordmark logo as an inline CID image and responsive layout across clients.
 */
export function buildWaitlistConfirmationContent({ firstName } = {}) {
  const subject = 'Welcome to the Senatti Waitlist';
  const cleanFirstName = typeof firstName === 'string' && firstName.trim() ? firstName.trim() : '';
  const greetingText = cleanFirstName ? `Hi ${cleanFirstName},` : 'Hello,';
  const greetingHtml = cleanFirstName ? `Hi ${escapeHtml(cleanFirstName)},` : 'Hello,';

  const logoBlock = cachedLogoBuffer
    ? `<img src="cid:${LOGO_CID}" width="176" alt="SENATTI" style="display:block;margin:0 auto;width:176px;max-width:100%;height:auto;border:0;" />`
    : `<p style="margin:0;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:13px;letter-spacing:0.26em;text-transform:uppercase;color:#3b2321;">SENATTI</p>`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${subject}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f1eb;color:#2e2420;font-family:Georgia,'Times New Roman',serif;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f4f1eb;">
    <tr>
      <td align="center" style="padding:40px 16px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#f4f1eb;border:1px solid #cfc7bc;">
          <tr>
            <td style="padding:36px 32px 26px 32px;text-align:center;border-bottom:1px solid #cfc7bc;">
              ${logoBlock}
              <p style="margin:18px 0 0 0;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:0.2em;text-transform:uppercase;color:#63584f;">
                Collection 001 &middot; Becoming
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:34px 32px;font-size:16px;line-height:1.72;color:#2e2420;">
              <p style="margin:0 0 18px 0;font-size:17px;color:#2e2420;">
                ${greetingHtml}
              </p>
              <p style="margin:0 0 18px 0;">
                Thank you for joining the Senatti waitlist.
              </p>
              <p style="margin:0 0 18px 0;color:#4a3f38;">
                Your details have been recorded for private correspondence from the House. You will receive updates about Senatti and its upcoming collection as new details are shared.
              </p>
              <p style="margin:28px 0 0 0;font-style:italic;color:#63584f;">
                With warm regards,<br />
                The House of Senatti
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px;border-top:1px solid #cfc7bc;text-align:center;">
              <p style="margin:0;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:0.08em;color:#63584f;">
                Senatti &middot; Private Correspondence &middot; Abuja, Nigeria
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    'SENATTI',
    '',
    greetingText,
    '',
    'Thank you for joining the Senatti waitlist.',
    '',
    'Your details have been recorded for private correspondence from the House. You will receive updates about Senatti and its upcoming collection as new details are shared.',
    '',
    'With warm regards,',
    'The House of Senatti',
  ].join('\n');

  return { subject, html, text };
}

/**
 * Sends a personalized waitlist confirmation email via Resend.
 * Never throws; returns a structured delivery result so registration is preserved on provider failure.
 */
export async function sendWaitlistConfirmationEmail({ to, firstName }, resendClient = null) {
  if (!env.RESEND_API_KEY) {
    return {
      success: false,
      providerId: null,
      error: 'Email service is not configured.',
    };
  }

  const client = resendClient || new Resend(env.RESEND_API_KEY);
  const from = env.RESEND_FROM_EMAIL || DEFAULT_FROM_EMAIL;
  const { subject, html, text } = buildWaitlistConfirmationContent({ firstName });

  try {
    const { data, error } = await client.emails.send({
      from,
      to,
      subject,
      html,
      text,
      ...(cachedLogoBuffer
        ? {
            attachments: [
              {
                filename: 'senatti-wordmark.png',
                content: cachedLogoBuffer,
                contentType: 'image/png',
                inlineContentId: LOGO_CID,
              },
            ],
          }
        : {}),
    });

    if (error) {
      return {
        success: false,
        providerId: null,
        error: error.message || 'Resend rejected the email request.',
      };
    }

    return {
      success: true,
      providerId: data?.id || null,
      error: null,
    };
  } catch (err) {
    return {
      success: false,
      providerId: null,
      error: err?.message || 'Failed to reach email provider.',
    };
  }
}
