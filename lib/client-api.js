/** Calls our API with JSON. Throws an Error with a message that is fit to show to the user. */
export async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      ...(body !== undefined && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection.');
  }
  const data = await res.json().catch(() => null);
  if (res.status === 401 && !path.startsWith('/auth/')) {
    window.location.assign(`/auth?redirect=${encodeURIComponent(window.location.pathname)}`);
  }
  if (!res.ok) throw new Error(data?.error || 'Something went wrong');
  return data;
}

export async function logout() {
  await api('/auth/logout', { method: 'POST' });
  window.location.assign('/auth');
}
