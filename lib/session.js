import jwt from 'jsonwebtoken';

export const SESSION_COOKIE = 'cognote_session';
export const SESSION_SECONDS = 7 * 24 * 60 * 60;

function secret() {
  const value = process.env.JWT_SECRET;
  // No fallback: a known default would let anyone forge a login.
  if (!value || value.length < 32) throw new Error('JWT_SECRET must be set to at least 32 characters');
  return value;
}

export function signSession({ id, sessionVersion }) {
  return jwt.sign({ id, v: sessionVersion }, secret(), { expiresIn: SESSION_SECONDS, algorithm: 'HS256' });
}

export function readSession(token) {
  if (!token) return null;
  const key = secret();
  try {
    return jwt.verify(token, key, { algorithms: ['HS256'] });
  } catch {
    return null;
  }
}

export const sessionCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge: SESSION_SECONDS,
};
