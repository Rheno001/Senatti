export const SHOP_ENABLED = true;
export const SHOP_BASE_PATH = '';

/** Build a shop URL relative to the standalone shop root. */
export function shopHref(path = '') {
  const suffix = String(path).replace(/^\/+|\/+$/g, '');
  return suffix ? `/${suffix}` : '/';
}
