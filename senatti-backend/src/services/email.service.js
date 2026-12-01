import { Resend } from 'resend';
import env from '../config/env.js';

const DEFAULT_FROM_EMAIL = 'Senatti <info@senatti.co>';

/**
 * Builds the HTML and plain-text content for the Senatti waitlist confirmation email.
 * Responsive across desktop and mobile email clients without launch dates or offers.
 */
function buildWaitlistConfirmationContent() {
  const subject = 'Welcome to the Senatti Waitlist';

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
            <td style="padding:40px 32px 24px 32px;text-align:center;border-bottom:1px solid #cfc7bc;">
              <p style="margin:0;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:0.22em;text-transform:uppercase;color:#63584f;">
                Senatti
              </p>
              <h1 style="margin:14px 0 0 0;font-size:28px;font-weight:400;line-height:1.25;letter-spacing:-0.02em;color:#2e2420;">
                Welcome to the waitlist
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;font-size:16px;line-height:1.7;color:#2e2420;">
              <p style="margin:0 0 18px 0;">
                Thank you for joining the Senatti waitlist.
              </p>
              <p style="margin:0 0 18px 0;color:#4a3f38;">
                Your address has been recorded for private correspondence from the House. You will receive updates about Senatti and its upcoming collection as new details are shared.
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
                Senatti &middot; Private Correspondence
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
    'Welcome to the waitlist',
    '',
    'Thank you for joining the Senatti waitlist.',
    '',
    'Your address has been recorded for private correspondence from the House. You will receive updates about Senatti and its upcoming collection as new details are shared.',
    '',
    'With warm regards,',
    'The House of Senatti',
  ].join('\n');

  return { subject, html, text };
}

/**
 * Sends a waitlist confirmation email via Resend.
 * Never throws; returns a structured delivery result so registration is preserved on provider failure.
 */
export async function sendWaitlistConfirmationEmail({ to }, resendClient = null) {
  if (!env.RESEND_API_KEY) {
    return {
      success: false,
      providerId: null,
      error: 'Email service is not configured.',
    };
  }

  const client = resendClient || new Resend(env.RESEND_API_KEY);
  const from = env.RESEND_FROM_EMAIL || DEFAULT_FROM_EMAIL;
  const { subject, html, text } = buildWaitlistConfirmationContent();

  try {
    const { data, error } = await client.emails.send({
      from,
      to,
      subject,
      html,
      text,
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
