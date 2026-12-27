import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const VERSION = 'v1';

function masterKey() {
  const key = Buffer.from(process.env.KEYS_SECRET ?? '', 'base64');
  // No fallback: without a real secret, a copy of the database would give away every key.
  if (key.length !== 32) throw new Error('KEYS_SECRET must be 32 random bytes in base64');
  return key;
}

/** Encrypts `text` for one owner (AES-256-GCM). It cannot be opened under another owner, or after any change to it. */
export function seal(text, owner) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', masterKey(), iv).setAAD(Buffer.from(owner));
  const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return [VERSION, ...[iv, cipher.getAuthTag(), data].map((part) => part.toString('base64url'))].join('.');
}

export function unseal(sealed, owner) {
  const [version, ...parts] = sealed.split('.');
  const [iv, tag, data] = parts.map((part) => Buffer.from(part, 'base64url'));
  if (version !== VERSION || tag?.length !== 16 || !data) throw new Error('Unknown secret format');
  const decipher = createDecipheriv('aes-256-gcm', masterKey(), iv, { authTagLength: 16 }).setAAD(Buffer.from(owner)).setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}
