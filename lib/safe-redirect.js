/** Accepts only paths on this site, so a crafted link cannot send people elsewhere after login. */
export function safeRedirect(value, fallback = '/notebooks') {
  if (!value) return fallback;
  try {
    const url = new URL(value, 'http://internal');
    if (!value.startsWith('/') || url.origin !== 'http://internal') return fallback;
    return url.pathname.startsWith('//') ? fallback : url.pathname + url.search;
  } catch {
    return fallback;
  }
}
