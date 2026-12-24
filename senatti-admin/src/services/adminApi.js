const BASE_URL = '/api/v1';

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

export async function fetchWaitlistSubscribers({
  page = 1,
  limit = 15,
  search = '',
  eligibleOnly = false,
} = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (search.trim()) {
    params.set('search', search.trim());
  }
  if (eligibleOnly) {
    params.set('eligibleOnly', 'true');
  }

  return request(`/admin/waitlist?${params.toString()}`, { method: 'GET' });
}

export async function inviteWaitlistSubscriber(subscriberId) {
  return request(`/admin/waitlist/${encodeURIComponent(subscriberId)}/invite`, { method: 'POST' });
}

export async function previewCampaignEmail({ subject, message, sampleSubscriberId }) {
  return request('/admin/campaigns/preview', {
    method: 'POST',
    body: JSON.stringify({
      subject,
      message,
      ...(sampleSubscriberId ? { sampleSubscriberId } : {}),
    }),
  });
}

export async function sendTestCampaignEmail({ subject, message }) {
  return request('/admin/campaigns/test', {
    method: 'POST',
    body: JSON.stringify({ subject, message }),
  });
}

export async function createEmailCampaign({
  subject,
  message,
  mode,
  subscriberIds = [],
  idempotencyKey,
}) {
  return request('/admin/campaigns', {
    method: 'POST',
    body: JSON.stringify({
      subject,
      message,
      mode,
      subscriberIds,
      ...(idempotencyKey ? { idempotencyKey } : {}),
    }),
  });
}

export async function fetchCampaignHistory({ page = 1, limit = 15 } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  return request(`/admin/campaigns?${params.toString()}`, { method: 'GET' });
}

export async function fetchCampaignDetails(campaignId) {
  return request(`/admin/campaigns/${campaignId}`, { method: 'GET' });
}

export async function retryCampaignFailed(campaignId) {
  return request(`/admin/campaigns/${campaignId}/retry`, { method: 'POST' });
}

export async function fetchAdminProducts() {
  return request('/admin/products', { method: 'GET' });
}

export async function createAdminProduct(payload) {
  return request('/admin/products', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminProduct(id, payload) {
  return request(`/admin/products/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function archiveAdminProduct(id) {
  return request(`/admin/products/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function addProductVariant(productId, payload) {
  return request(`/admin/products/${encodeURIComponent(productId)}/variants`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateProductVariant(productId, variantId, payload) {
  return request(
    `/admin/products/${encodeURIComponent(productId)}/variants/${encodeURIComponent(variantId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export async function fetchAdminOrders({ page = 1, limit = 20, status = '' } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (status) {
    params.set('status', status);
  }
  return request(`/admin/orders?${params.toString()}`, { method: 'GET' });
}

export async function fetchAdminOrder(id) {
  return request(`/admin/orders/${encodeURIComponent(id)}`, { method: 'GET' });
}

export async function updateAdminOrderStatus(id, status) {
  return request(`/admin/orders/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function refundAdminOrder(id) {
  return request(`/admin/orders/${encodeURIComponent(id)}/refund`, {
    method: 'POST',
  });
}

export async function fetchAdminVouchers({ page = 1, limit = 20 } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  return request(`/admin/vouchers?${params.toString()}`, { method: 'GET' });
}

export async function issueAdminVoucher(payload) {
  return request('/admin/vouchers', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function lookupAdminVoucher(code) {
  return request('/admin/vouchers/lookup', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export async function fetchAdminVoucherDetail(id) {
  return request(`/admin/vouchers/${encodeURIComponent(id)}`, { method: 'GET' });
}

export async function redeemAdminVoucher(id, payload) {
  return request(`/admin/vouchers/${encodeURIComponent(id)}/redeem`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function revokeAdminVoucher(id, reason) {
  return request(`/admin/vouchers/${encodeURIComponent(id)}/revoke`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}
