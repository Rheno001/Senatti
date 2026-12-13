const FREE_SHIPPING_THRESHOLD_MINOR = 50_000_000; // NGN 500,000 in kobo
const ABUJA_SHIPPING_MINOR = 350_000; // NGN 3,500
const LAGOS_SHIPPING_MINOR = 500_000; // NGN 5,000
const NIGERIA_OTHER_SHIPPING_MINOR = 750_000; // NGN 7,500
const INTERNATIONAL_SHIPPING_MINOR = 3_500_000; // NGN 35,000

/**
 * Computes shipping cost in minor currency units (kobo for NGN) from subtotal and address.
 */
export function calculateShippingMinor({ subtotalMinor = 0, address = null } = {}) {
  if (!address) {
    return 0;
  }

  if (subtotalMinor >= FREE_SHIPPING_THRESHOLD_MINOR) {
    return 0;
  }

  const country = String(address.country || 'NG').trim().toUpperCase();
  if (country !== 'NG' && country !== 'NIGERIA') {
    return INTERNATIONAL_SHIPPING_MINOR;
  }

  const state = String(address.state || '').trim().toLowerCase();
  if (state.includes('abuja') || state === 'fct' || state.includes('federal capital')) {
    return ABUJA_SHIPPING_MINOR;
  }
  if (state.includes('lagos')) {
    return LAGOS_SHIPPING_MINOR;
  }
  return NIGERIA_OTHER_SHIPPING_MINOR;
}
