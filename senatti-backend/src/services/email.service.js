import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resend } from 'resend';
import env from '../config/env.js';
import {
  escapeHtml,
  formatCampaignMessage,
  personalizeText,
} from '../utils/emailFormatter.js';

const DEFAULT_FROM_EMAIL = 'Senatti <info@senatti.co>';
const LOGO_CID = 'senatti-wordmark';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOGO_PATH = path.resolve(__dirname, '../assets/senatti-wordmark.png');

let cachedLogoBuffer = null;
let cachedLogoDataUri = null;
try {
  cachedLogoBuffer = fs.readFileSync(LOGO_PATH);
  cachedLogoDataUri = `data:image/png;base64,${cachedLogoBuffer.toString('base64')}`;
} catch {
  cachedLogoBuffer = null;
  cachedLogoDataUri = null;
}

function getLogoHtml(logoMode = 'cid') {
  if (logoMode === 'data-uri' && cachedLogoDataUri) {
    return `<img src="${cachedLogoDataUri}" width="176" alt="SENATTI" style="display:block;margin:0 auto;width:176px;max-width:100%;height:auto;border:0;" />`;
  }
  if (logoMode === 'cid' && cachedLogoBuffer) {
    return `<img src="cid:${LOGO_CID}" width="176" alt="SENATTI" style="display:block;margin:0 auto;width:176px;max-width:100%;height:auto;border:0;" />`;
  }
  return `<p style="margin:0;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:13px;letter-spacing:0.26em;text-transform:uppercase;color:#3b2321;">SENATTI</p>`;
}

/**
 * Wraps formatted body HTML inside the fixed Senatti branded responsive email shell.
 */
function renderBrandedEmailShell({
  title,
  eyebrow = 'Collection 001 &middot; Becoming',
  bodyHtml,
  footerUnsubscribeHtml = '',
  logoMode = 'cid',
}) {
  const logoBlock = getLogoHtml(logoMode);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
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
                ${eyebrow}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:34px 32px;font-size:16px;line-height:1.72;color:#2e2420;">
              ${bodyHtml}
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
              ${footerUnsubscribeHtml}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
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

  const bodyHtml = `<p style="margin:0 0 18px 0;font-size:17px;color:#2e2420;">
                ${greetingHtml}
              </p>
              <p style="margin:0 0 18px 0;">
                Thank you for joining the Senatti waitlist.
              </p>
              <p style="margin:0 0 18px 0;color:#4a3f38;">
                Your details have been recorded for private correspondence from the House. You will receive updates about Senatti and its upcoming collection as new details are shared.
              </p>`;

  const html = renderBrandedEmailShell({
    title: subject,
    bodyHtml,
    logoMode: 'cid',
  });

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
 * Builds a personalized campaign email using the fixed Senatti template.
 */
export function buildCampaignEmailContent({
  subject,
  message,
  recipient = {},
  unsubscribeUrl = '',
  logoMode = 'cid',
}) {
  const personalizedSubject = personalizeText(subject, recipient).trim();
  const { htmlBody, textBody } = formatCampaignMessage(message, recipient);

  const footerUnsubscribeHtml = unsubscribeUrl
    ? `<p style="margin:10px 0 0 0;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:11px;color:#63584f;">
                No longer wish to receive waitlist updates? <a href="${escapeHtml(unsubscribeUrl)}" style="color:#3b2321;text-decoration:underline;">Unsubscribe</a>
              </p>`
    : `<p style="margin:10px 0 0 0;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:11px;color:#63584f;">
                A one-click unsubscribe link is automatically included when sent to waitlist subscribers.
              </p>`;

  const html = renderBrandedEmailShell({
    title: personalizedSubject,
    bodyHtml: htmlBody,
    footerUnsubscribeHtml,
    logoMode,
  });

  const text = [
    'SENATTI',
    '',
    textBody,
    '',
    'With warm regards,',
    'The House of Senatti',
    ...(unsubscribeUrl ? ['', `Unsubscribe: ${unsubscribeUrl}`] : []),
  ].join('\n');

  return {
    subject: personalizedSubject,
    html,
    text,
  };
}

/**
 * Low-level Resend sender with inline Senatti wordmark attachment.
 */
async function sendWithResend({ to, subject, html, text, unsubscribeUrl = '' }, resendClient = null) {
  if (!isAllowedRecipient(to)) {
    return {
      success: false,
      providerId: null,
      error: 'Email blocked by the non-production recipient allow-list.',
      statusCode: 403,
    };
  }
  if (!env.RESEND_API_KEY) {
    return {
      success: false,
      providerId: null,
      error: 'Email service is not configured.',
      statusCode: 503,
    };
  }

  const client = resendClient || new Resend(env.RESEND_API_KEY);
  const from = env.RESEND_FROM_EMAIL || DEFAULT_FROM_EMAIL;

  try {
    const { data, error } = await client.emails.send({
      from,
      to,
      subject,
      html,
      text,
      ...(unsubscribeUrl
        ? {
            headers: {
              'List-Unsubscribe': `<${unsubscribeUrl}>`,
              'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
            },
          }
        : {}),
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
        statusCode: error.statusCode || 502,
      };
    }

    return {
      success: true,
      providerId: data?.id || null,
      error: null,
      statusCode: 200,
    };
  } catch (err) {
    return {
      success: false,
      providerId: null,
      error: err?.message || 'Failed to reach email provider.',
      statusCode: err?.statusCode || 502,
    };
  }
}

/**
 * Sends a personalized waitlist confirmation email via Resend.
 * Never throws; returns a structured delivery result so registration is preserved on provider failure.
 */
export async function sendWaitlistConfirmationEmail({ to, firstName }, resendClient = null) {
  const { subject, html, text } = buildWaitlistConfirmationContent({ firstName });
  const result = await sendWithResend({ to, subject, html, text }, resendClient);
  return {
    success: result.success,
    providerId: result.providerId,
    error: result.error,
  };
}

/**
 * Sends a personalized waitlist campaign or test email via Resend using the fixed Senatti template.
 */
export async function sendCampaignEmail(
  { to, subject, message, recipient = {}, unsubscribeUrl = '' },
  resendClient = null
) {
  const built = buildCampaignEmailContent({
    subject,
    message,
    recipient,
    unsubscribeUrl,
    logoMode: 'cid',
  });

  return sendWithResend(
    {
      to,
      subject: built.subject,
      html: built.html,
      text: built.text,
      unsubscribeUrl,
    },
    resendClient
  );
}

function formatMinorCurrency(amountMinor, currency = 'NGN') {
  const major = (Number(amountMinor || 0) / 100).toLocaleString('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${currency} ${major}`;
}

export function buildCustomerWelcomeContent({ firstName } = {}) {
  const subject = 'Welcome to the House of Senatti';
  const cleanName = typeof firstName === 'string' && firstName.trim() ? firstName.trim() : '';
  const greetingText = cleanName ? `Hi ${cleanName},` : 'Hello,';
  const greetingHtml = cleanName ? `Hi ${escapeHtml(cleanName)},` : 'Hello,';

  const bodyHtml = `<p style="margin:0 0 18px 0;font-size:17px;color:#2e2420;">${greetingHtml}</p>
    <p style="margin:0 0 18px 0;">Your Senatti client account is now active.</p>
    <p style="margin:0 0 18px 0;color:#4a3f38;">You may now save delivery addresses, manage orders, and complete private acquisitions from Collection 001.</p>`;

  const html = renderBrandedEmailShell({ title: subject, bodyHtml, logoMode: 'cid' });
  const text = [
    'SENATTI',
    '',
    greetingText,
    '',
    'Your Senatti client account is now active.',
    'You may now save delivery addresses, manage orders, and complete private acquisitions from Collection 001.',
    '',
    'With warm regards,',
    'The House of Senatti',
  ].join('\n');

  return { subject, html, text };
}

export async function sendCustomerWelcomeEmail({ to, firstName }, resendClient = null) {
  const { subject, html, text } = buildCustomerWelcomeContent({ firstName });
  const result = await sendWithResend({ to, subject, html, text }, resendClient);
  return { success: result.success, providerId: result.providerId, error: result.error };
}

export function buildCustomerPasswordResetContent({ firstName, resetUrl } = {}) {
  const subject = 'Reset your Senatti password';
  const cleanName = typeof firstName === 'string' && firstName.trim() ? firstName.trim() : '';
  const greetingText = cleanName ? `Hi ${cleanName},` : 'Hello,';
  const greetingHtml = cleanName ? `Hi ${escapeHtml(cleanName)},` : 'Hello,';
  const safeUrl = escapeHtml(resetUrl || '');

  const bodyHtml = `<p style="margin:0 0 18px 0;font-size:17px;color:#2e2420;">${greetingHtml}</p>
    <p style="margin:0 0 18px 0;">We received a request to reset your Senatti account password. This link expires in 1 hour.</p>
    <p style="margin:24px 0;">
      <a href="${safeUrl}" style="display:inline-block;padding:12px 24px;background-color:#3b2321;color:#f4f1eb;text-decoration:none;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;letter-spacing:0.14em;text-transform:uppercase;">Reset Password</a>
    </p>
    <p style="margin:0 0 18px 0;color:#63584f;font-size:14px;">If you did not request this change, you can safely ignore this message.</p>`;

  const html = renderBrandedEmailShell({ title: subject, bodyHtml, logoMode: 'cid' });
  const text = [
    'SENATTI',
    '',
    greetingText,
    '',
    'We received a request to reset your Senatti account password. This link expires in 1 hour.',
    `Reset link: ${resetUrl || ''}`,
    '',
    'If you did not request this change, you can safely ignore this message.',
    '',
    'With warm regards,',
    'The House of Senatti',
  ].join('\n');

  return { subject, html, text };
}

export async function sendCustomerPasswordResetEmail({ to, firstName, resetToken }, resendClient = null) {
  const baseUrl = (env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
  const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(resetToken)}`;
  const { subject, html, text } = buildCustomerPasswordResetContent({ firstName, resetUrl });
  const result = await sendWithResend({ to, subject, html, text }, resendClient);
  return { success: result.success, providerId: result.providerId, error: result.error };
}

export function buildOrderTransactionalContent({ type, firstName, order, items = [] }) {
  const cleanName = typeof firstName === 'string' && firstName.trim() ? firstName.trim() : '';
  const greetingText = cleanName ? `Hi ${cleanName},` : 'Hello,';
  const greetingHtml = cleanName ? `Hi ${escapeHtml(cleanName)},` : 'Hello,';
  const orderNumber = order?.orderNumber || '';
  const currency = order?.currency || 'NGN';
  const totalStr = formatMinorCurrency(order?.totalMinor, currency);

  const headings = {
    confirmation: {
      subject: `Order Confirmed — ${orderNumber}`,
      lead: `Thank you for your order <strong>${escapeHtml(orderNumber)}</strong>. We have recorded your pieces and will notify you as your order progresses.`,
    },
    receipt: {
      subject: `Payment Receipt — ${orderNumber}`,
      lead: `Payment of <strong>${escapeHtml(totalStr)}</strong> for order <strong>${escapeHtml(orderNumber)}</strong> has been confirmed.`,
    },
    processing: {
      subject: `Order in Preparation — ${orderNumber}`,
      lead: `Your order <strong>${escapeHtml(orderNumber)}</strong> is now in preparation with the House.`,
    },
    shipped: {
      subject: `Order Shipped — ${orderNumber}`,
      lead: `Your order <strong>${escapeHtml(orderNumber)}</strong> has been dispatched for delivery.`,
    },
    delivered: {
      subject: `Order Delivered — ${orderNumber}`,
      lead: `Your order <strong>${escapeHtml(orderNumber)}</strong> has been marked as delivered.`,
    },
    refunded: {
      subject: `Order Refunded — ${orderNumber}`,
      lead: `A refund for order <strong>${escapeHtml(orderNumber)}</strong> has been processed.`,
    },
  };

  const meta = headings[type] || headings.confirmation;
  const itemsHtml = items.length
    ? `<ul style="margin:18px 0;padding-left:18px;color:#4a3f38;">${items
        .map(
          (i) =>
            `<li>${escapeHtml(i.productNameSnapshot)} (${escapeHtml(i.sizeSnapshot)}) &times; ${i.quantity} &mdash; ${escapeHtml(formatMinorCurrency(i.lineTotalMinor, currency))}</li>`
        )
        .join('')}</ul>`
    : '';

  const summaryHtml = `<p style="margin:18px 0 0 0;color:#2e2420;"><strong>Total:</strong> ${escapeHtml(totalStr)}</p>`;
  const bodyHtml = `<p style="margin:0 0 18px 0;font-size:17px;color:#2e2420;">${greetingHtml}</p>
    <p style="margin:0 0 18px 0;">${meta.lead}</p>
    ${itemsHtml}
    ${summaryHtml}`;

  const html = renderBrandedEmailShell({ title: meta.subject, bodyHtml, logoMode: 'cid' });
  const text = [
    'SENATTI',
    '',
    greetingText,
    '',
    meta.subject,
    `Order: ${orderNumber}`,
    `Total: ${totalStr}`,
    ...items.map((i) => `- ${i.productNameSnapshot} (${i.sizeSnapshot}) x ${i.quantity}: ${formatMinorCurrency(i.lineTotalMinor, currency)}`),
    '',
    'With warm regards,',
    'The House of Senatti',
  ].join('\n');

  return { subject: meta.subject, html, text };
}

export async function sendOrderTransactionalEmail({ type, to, firstName, order, items = [] }, resendClient = null) {
  const { subject, html, text } = buildOrderTransactionalContent({ type, firstName, order, items });
  const result = await sendWithResend({ to, subject, html, text }, resendClient);
  return { success: result.success, providerId: result.providerId, error: result.error };
}

function isAllowedRecipient(to) {
  if (env.NODE_ENV === 'production') return true;
  const allowed = new Set(
    env.EMAIL_ALLOWED_RECIPIENTS.split(',')
      .map((address) => address.trim().toLowerCase())
      .filter(Boolean)
  );
  const recipients = (Array.isArray(to) ? to : [to])
    .flatMap((address) => String(address || '').split(','))
    .map((address) => address.trim().toLowerCase())
    .filter(Boolean);
  return recipients.length > 0 && recipients.every((address) => allowed.has(address));
}

/**
 * Sends a branded waitlist invitation email with a secure, expiring link.
 */
export async function sendWaitlistInvitationEmail({ to, firstName, inviteUrl }, resendClient = null) {
  const name = typeof firstName === 'string' && firstName.trim() ? firstName.trim() : '';
  const greeting = name ? `Hi ${escapeHtml(name)},` : 'Hello,';
  const safeUrl = escapeHtml(inviteUrl);
  const subject = 'Your private Senatti invitation';
  const bodyHtml = `<p style="margin:0 0 18px 0;font-size:17px;color:#2e2420;">${greeting}</p><p style="margin:0 0 18px 0;">You are invited to create your Senatti client account and explore the collection.</p><p style="margin:24px 0;"><a href="${safeUrl}" style="display:inline-block;padding:12px 24px;background-color:#3b2321;color:#f4f1eb;text-decoration:none;">Accept invitation</a></p><p style="margin:0;color:#63584f;font-size:14px;">This invitation can be used once and expires in 72 hours.</p>`;
  const html = renderBrandedEmailShell({ title: subject, bodyHtml, logoMode: 'cid' });
  const text = `${name ? `Hi ${name},` : 'Hello,'}\n\nYou are invited to create your Senatti client account. This link can be used once and expires in 72 hours:\n${inviteUrl}`;
  return sendWithResend({ to, subject, html, text }, resendClient);
}
