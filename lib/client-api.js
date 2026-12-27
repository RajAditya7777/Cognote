/** Sent to the window when a key is missing or has expired. `blocked` means that something could not be done without it. */
export const KEY_PROBLEM = 'cognote:key-problem';

const reportKey = (kind, blocked, problem) => window.dispatchEvent(new CustomEvent(KEY_PROBLEM, { detail: { kind, blocked, problem } }));

async function request(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      ...(body !== undefined && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection.');
  }
  if (res.status === 401 && !path.startsWith('/auth/')) {
    window.location.assign(`/auth?redirect=${encodeURIComponent(window.location.pathname)}`);
  }
  const expired = res.ok && res.headers.get('X-Key-Problem');
  if (expired) reportKey(expired.split(',')[0], false);
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    if (data?.key) reportKey(data.key, true, data.problem);
    // `google` means the account behind this email signs in with Google.
    throw Object.assign(new Error(data?.error || 'Something went wrong'), { google: Boolean(data?.google), key: data?.key });
  }
  return res;
}

/** Calls our API with JSON. Throws an Error with a message that is fit to show to the user. */
export async function api(path, options) {
  return (await request(path, options)).json();
}

/** Asks a question. Calls `onText` with the answer so far, and resolves with the saved message. */
export async function streamChat(notebookId, body, onText) {
  const res = await request(`/notebooks/${notebookId}/chat`, { method: 'POST', body });
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  let answer = '';
  for (;;) {
    const { done, value } = await reader.read().catch(() => ({ done: true }));
    if (done) throw new Error('The connection was lost. Please try again.');
    buffer += value;
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      const event = JSON.parse(line);
      if (event.error) throw new Error(event.error);
      if (event.message) return event.message;
      answer += event.text;
      onText(answer);
    }
  }
}

/** Leaves for Google's sign-in page. `email` lets Google skip the account picker. */
export async function signInWithGoogle({ email, redirect } = {}) {
  const { url } = await api('/auth/google', { method: 'POST', body: { email, redirect } });
  window.location.assign(url);
}

export async function logout() {
  await api('/auth/logout', { method: 'POST' });
  window.location.assign('/auth');
}
