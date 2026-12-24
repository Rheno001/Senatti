const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '')
  .replace(/\/+$/, '')
  .replace(/\/api\/v1$/i, '');
const API_PREFIX = '/api/v1';
const CUSTOMER_TOKEN_KEY = 'senatti_customer_token';
const CART_TOKEN_KEY = 'senatti_cart_token';
const ORDER_TOKEN_KEY = 'senatti_guest_order_token';

export const getGuestCartToken = () => sessionStorage.getItem(CART_TOKEN_KEY);
export const clearGuestCartToken = () => sessionStorage.removeItem(CART_TOKEN_KEY);

export class ApiError extends Error {
  constructor(message, status, errors = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

export function saveCustomerToken(token) {
  if (token) sessionStorage.setItem(CUSTOMER_TOKEN_KEY, token);
  else sessionStorage.removeItem(CUSTOMER_TOKEN_KEY);
}

export function saveGuestOrderToken(token) {
  if (token) sessionStorage.setItem(ORDER_TOKEN_KEY, token);
  else sessionStorage.removeItem(ORDER_TOKEN_KEY);
}

export async function apiRequest(path, { method = 'GET', body, headers = {}, ...options } = {}) {
  let response;
  try {
    const token = sessionStorage.getItem(CUSTOMER_TOKEN_KEY);
    const cartToken = sessionStorage.getItem(CART_TOKEN_KEY);
    const orderToken = sessionStorage.getItem(ORDER_TOKEN_KEY);
    response = await fetch(`${API_BASE_URL}${API_PREFIX}${path}`, {
      credentials: 'include',
      ...options,
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(cartToken ? { 'x-cart-token': cartToken } : {}),
        ...(orderToken ? { 'x-order-token': orderToken } : {}),
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError('Unable to connect to the Senatti server. Please try again.', 0);
  }

  if (response.status === 204) return null;
  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok) {
    throw new ApiError(payload?.message || 'Request failed.', response.status, payload?.errors || []);
  }
  if (payload?.data?.cartToken) sessionStorage.setItem(CART_TOKEN_KEY, payload.data.cartToken);
  if (payload?.data?.guestOrderToken) saveGuestOrderToken(payload.data.guestOrderToken);
  return payload;
}

const json = (method, body) => ({ method, body });

export async function joinWaitlist({ firstName, lastName, email, source = 'website', marketingConsent = false }) {
  try {
    const result = await apiRequest('/waitlist', {
      ...json('POST', {
        firstName: (firstName ?? '').trim(),
        lastName: (lastName ?? '').trim(),
        email: (email ?? '').trim().toLowerCase(),
        source,
        marketingConsent,
      }),
    });
    return { outcome: 'success', emailSent: Boolean(result.emailSent), message: result.message ?? 'You have been added to the waitlist.' };
  } catch (error) {
    return {
      outcome: error.status === 409 ? 'conflict' : error.status === 400 ? 'validation' : error.status ? 'server' : 'network',
      emailSent: false,
      message: error.message || 'An unexpected error occurred. Please try again.',
      errors: error.errors,
    };
  }
}

export const listProducts = () => apiRequest('/products');
export const getProduct = (slug) => apiRequest(`/products/${encodeURIComponent(slug)}`);
export const getCart = () => apiRequest('/cart');
export const addCartItem = (payload) => apiRequest('/cart/items', json('POST', payload));
export const updateCartItem = (id, payload) => apiRequest(`/cart/items/${encodeURIComponent(id)}`, json('PATCH', payload));
export const removeCartItem = (id) => apiRequest(`/cart/items/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const clearCart = () => apiRequest('/cart', { method: 'DELETE' });
export const mergeCart = (cartToken) => apiRequest('/cart/merge', { ...json('POST', {}), headers: { 'x-cart-token': cartToken } });
export const quoteCheckout = (payload) => apiRequest('/checkout/quote', json('POST', payload));
export const checkout = (payload) => apiRequest('/checkout', json('POST', payload));
export const listOrders = () => apiRequest('/orders');
export const getOrder = (id) => apiRequest(`/orders/${encodeURIComponent(id)}`);
export const verifyPayment = (id) => apiRequest(`/orders/${encodeURIComponent(id)}/verify-payment`, { method: 'POST' });
export const cancelOrder = (id) => apiRequest(`/orders/${encodeURIComponent(id)}/cancel`, { method: 'POST' });
export const registerCustomer = (payload) => apiRequest('/auth/register', json('POST', payload));
export const loginCustomer = (payload) => apiRequest('/auth/login', json('POST', payload));
export const currentCustomer = () => apiRequest('/auth/me');
export const logoutCustomer = () => apiRequest('/auth/logout', { method: 'POST' });
export const forgotPassword = (payload) => apiRequest('/auth/forgot-password', json('POST', payload));
export const resetPassword = (payload) => apiRequest('/auth/reset-password', json('POST', payload));
export const updateCustomer = (payload) => apiRequest('/customers/me', json('PATCH', payload));
export const getAddresses = () => apiRequest('/customers/me/addresses');
export const addAddress = (payload) => apiRequest('/customers/me/addresses', json('POST', payload));
export const updateAddress = (id, payload) => apiRequest(`/customers/me/addresses/${encodeURIComponent(id)}`, json('PATCH', payload));
export const deleteAddress = (id) => apiRequest(`/customers/me/addresses/${encodeURIComponent(id)}`, { method: 'DELETE' });
