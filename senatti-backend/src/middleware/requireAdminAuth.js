/**
 * Admin authentication and authorization guard.
 *
 * Authentication is not yet implemented in the Senatti backend.
 * Rather than exposing subscriber PII publicly, protected admin routes
 * are explicitly marked unavailable until auth/RBAC is in place.
 */
export function requireAdminAuth(req, res) {
  return res.status(503).json({
    status: 'error',
    statusCode: 503,
    message:
      'This admin endpoint is currently unavailable until authentication and admin authorization are implemented.',
  });
}

export default requireAdminAuth;
