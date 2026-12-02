/**
 * Senatti API service.
 * All requests are proxied through Vite in development (see vite.config.js).
 * In production, VITE_API_URL should be set to the deployed backend base URL.
 */
const BASE_URL = import.meta.env.VITE_API_URL ?? '';

/**
 * @typedef {Object} WaitlistResult
 * @property {'success'|'conflict'|'validation'|'network'|'server'} outcome
 * @property {boolean} emailSent
 * @property {string} message
 * @property {{ field: string; message: string }[]} [errors]
 */

/**
 * Submits subscriber details to the waitlist registration endpoint.
 * @param {{ firstName: string; lastName: string; email: string; source?: string; marketingConsent?: boolean }} payload
 * @returns {Promise<WaitlistResult>}
 */
export async function joinWaitlist({
  firstName,
  lastName,
  email,
  source = 'website',
  marketingConsent = false,
}) {
  let response;
  try {
    response = await fetch(`${BASE_URL}/api/v1/waitlist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: (firstName ?? '').trim(),
        lastName: (lastName ?? '').trim(),
        email: (email ?? '').trim().toLowerCase(),
        source,
        marketingConsent,
      }),
    });
  } catch {
    return {
      outcome: 'network',
      emailSent: false,
      message: 'Could not reach the server. Please check your connection and try again.',
    };
  }

  let body;
  try {
    body = await response.json();
  } catch {
    return {
      outcome: 'server',
      emailSent: false,
      message: 'An unexpected error occurred. Please try again.',
    };
  }

  if (response.status === 201) {
    return {
      outcome: 'success',
      emailSent: Boolean(body.emailSent),
      message: body.message ?? 'You have been added to the waitlist.',
    };
  }

  if (response.status === 409) {
    return {
      outcome: 'conflict',
      emailSent: false,
      message: body.message ?? 'This email is already on the waitlist.',
    };
  }

  if (response.status === 400) {
    return {
      outcome: 'validation',
      emailSent: false,
      message: body.message ?? 'Please check your details and try again.',
      errors: body.errors ?? [],
    };
  }

  return {
    outcome: 'server',
    emailSent: false,
    message: body.message ?? 'An unexpected error occurred. Please try again.',
  };
}
