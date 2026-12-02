const configuredBaseUrl = import.meta.env.VITE_API_URL?.trim();

const BASE_URL = (configuredBaseUrl || (import.meta.env.PROD
  ? 'https://senatti.onrender.com/api/v1'
  : '/api/v1')).replace(/\/+$/, '');

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      credentials: 'include',
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
  } catch {
    const err = new Error('Unable to connect to the Senatti server. Please try again.');
    err.status = 0;
    throw err;
  }

  let body = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }

  if (!res.ok) {
    const err = new Error(body?.message || 'Request failed.');
    err.status = res.status;
    err.errors = body?.errors || [];
    throw err;
  }

  return body;
}

export async function fetchAdminSession() {
  const res = await request('/admin/auth/me', { method: 'GET' });
  return res.data.admin;
}

export async function loginAdmin({ email, password }) {
  const res = await request('/admin/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: email.trim().toLowerCase(),
      password,
    }),
  });
  return res.data.admin;
}

export async function logoutAdmin() {
  return request('/admin/auth/logout', { method: 'POST' });
}

export async function fetchWaitlistSubscribers({ page = 1, limit = 15, search = '' } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (search.trim()) {
    params.set('search', search.trim());
  }

  return request(`/admin/waitlist?${params.toString()}`, { method: 'GET' });
}
