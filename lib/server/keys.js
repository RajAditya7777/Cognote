import { person } from './context';
import { ApiError, keyError } from './errors';
import { prisma } from './prisma';
import { unseal } from './vault';

export const KINDS = ['groq', 'gemini', 'database'];

export const ownerOf = (userId, kind) => `${userId}:${kind}`;

const FORMAT = {
  groq: [/^gsk_[A-Za-z0-9]{20,200}$/, 'This does not look like a Groq key. It starts with gsk_'],
  gemini: [/^[A-Za-z0-9._-]{30,250}$/, 'This does not look like a Gemini key. Copy it again from Google AI Studio'],
};

const CHECK = {
  groq: (key) => ['https://api.groq.com/openai/v1/models', { Authorization: `Bearer ${key}` }],
  gemini: (key) => ['https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', { 'x-goog-api-key': key }],
};

/** Whether the provider's answer means that the key itself is bad, not just busy. */
export const isRefusal = (kind, status, detail) => status === 401 || (kind === 'gemini' && status === 403) || /API_KEY_INVALID|API key (not valid|expired)|expired_api_key|invalid_api_key/i.test(detail);

/** Asks the provider whether an AI key works. Costs nothing: it only lists the models. */
export async function checkAiKey(kind, key) {
  const [pattern, advice] = FORMAT[kind];
  if (!pattern.test(key)) throw new ApiError(400, advice);
  const name = kind === 'groq' ? 'Groq' : 'Google';
  const [url, headers] = CHECK[kind](key);
  let res;
  let detail;
  try {
    res = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(10_000) });
    detail = await res.text();
  } catch {
    throw new ApiError(502, `Could not reach ${name} to check the key. Please try again.`);
  }
  if (isRefusal(kind, res.status, detail)) throw new ApiError(400, `${name} did not accept this key. Check that you copied all of it.`);
  // A key that is over its limit is still a good key.
  if (!res.ok && res.status !== 429) throw new ApiError(502, `${name} could not check the key just now. Please try again.`);
}

/** What the page may know about the keys. The keys themselves never leave the server. */
export async function keyStates(userId) {
  const saved = await prisma.userKey.findMany({ where: { userId }, select: { kind: true, hint: true, works: true } });
  return Object.fromEntries(KINDS.map((kind) => {
    const key = saved.find((k) => k.kind === kind);
    return [kind, key ? { state: key.works ? 'ok' : 'refused', hint: key.hint } : { state: 'missing' }];
  }));
}

/** The decrypted keys of one person. Only for use inside a request. */
export async function loadKeys(userId) {
  const saved = await prisma.userKey.findMany({ where: { userId } });
  return Object.fromEntries(saved.map(({ kind, secret, works }) => [kind, { secret, works, open: () => unseal(secret, ownerOf(userId, kind)) }]));
}

/** Remembers that a provider refused a key, so the page can ask for a new one. */
export async function markRefused(kind) {
  const { userId, keys, problems } = person();
  problems.add(kind);
  // Matching the secret too: a new key may have been saved in the meantime.
  await prisma.userKey.updateMany({ where: { userId, kind, secret: keys[kind]?.secret }, data: { works: false } });
}

/** One of this person's keys, decrypted, or null when it is missing or was refused. */
export async function openKey(kind) {
  const key = person().keys[kind];
  if (!key?.works) return null;
  try {
    return key.open();
  } catch (error) {
    // Encrypted with an older KEYS_SECRET. Only the person can bring it back.
    console.error(`Could not decrypt a ${kind} key`, error.message);
    await markRefused(kind);
    return null;
  }
}

/** The error for a key that `openKey` could not give. */
export const lacking = (kind) => keyError(kind, person().keys[kind] ? 'refused' : 'missing');
