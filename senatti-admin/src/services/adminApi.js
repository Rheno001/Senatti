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
  status = '',
  eligibleOnly = false,
} = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (search.trim()) {
    params.set('search', search.trim());
  }
  if (status) {
    params.set('status', status);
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

export async function fetchAdminOverview() {
  return request('/admin/overview', { method: 'GET' });
}

export async function fetchAdminOrders({ page = 1, limit = 20, status = '', search = '' } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (status) params.set('status', status);
  if (search.trim()) params.set('search', search.trim());
  return request(`/admin/orders?${params.toString()}`, { method: 'GET' });
}

export async function fetchAdminOrderDetail(orderId) {
  return request(`/admin/orders/${encodeURIComponent(orderId)}`, { method: 'GET' });
}

export async function updateAdminOrderStatus(orderId, status) {
  return request(`/admin/orders/${encodeURIComponent(orderId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function refundAdminOrder(orderId) {
  return request(`/admin/orders/${encodeURIComponent(orderId)}/refund`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function fetchAdminPayments({ page = 1, limit = 20, status = '', search = '' } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (status) params.set('status', status);
  if (search.trim()) params.set('search', search.trim());
  return request(`/admin/payments?${params.toString()}`, { method: 'GET' });
}

export async function fetchAdminVouchers({ page = 1, limit = 20, status = '', search = '' } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (status) params.set('status', status);
  if (search.trim()) params.set('search', search.trim());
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

export async function fetchAdminVoucherDetail(voucherId) {
  return request(`/admin/vouchers/${encodeURIComponent(voucherId)}`, { method: 'GET' });
}

export async function redeemAdminVoucher(voucherId, payload) {
  return request(`/admin/vouchers/${encodeURIComponent(voucherId)}/redeem`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function revokeAdminVoucher(voucherId, reason) {
  return request(`/admin/vouchers/${encodeURIComponent(voucherId)}/revoke`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export async function fetchAdminCustomers({ page = 1, limit = 20, search = '', isActive = '' } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (search.trim()) params.set('search', search.trim());
  if (isActive !== '') params.set('isActive', String(isActive));
  return request(`/admin/customers?${params.toString()}`, { method: 'GET' });
}

export async function fetchAdminCustomerDetail(customerId) {
  return request(`/admin/customers/${encodeURIComponent(customerId)}`, { method: 'GET' });
}

export async function updateAdminCustomerStatus(customerId, isActive) {
  return request(`/admin/customers/${encodeURIComponent(customerId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
}

export async function fetchAdminEmailLogs({ page = 1, limit = 25, status = '', emailType = '', search = '' } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (status) params.set('status', status);
  if (emailType) params.set('emailType', emailType);
  if (search.trim()) params.set('search', search.trim());
  return request(`/admin/email-logs?${params.toString()}`, { method: 'GET' });
}

export async function fetchAdminUsers() {
  return request('/admin/admins', { method: 'GET' });
}

export async function createAdminUser(payload) {
  return request('/admin/admins', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminUser(adminId, payload) {
  return request(`/admin/admins/${encodeURIComponent(adminId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}
