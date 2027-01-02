import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { prisma } from './prisma';

// The two addresses can be replaced so tests can run against a stand-in for Google.
const AUTH_URL = () => process.env.GOOGLE_AUTH_URL || 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = () => process.env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

/** Remembers one sign-in attempt in the visitor's browser until Google sends them back. */
export const ATTEMPT_COOKIE = 'cognote_google';
export const attemptCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/api/auth/google',
  maxAge: 600,
};

export const googleEnabled = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const callbackUrl = (req) => new URL('/api/auth/google/callback', req.nextUrl.origin).href;

const random = () => randomBytes(32).toString('base64url');

/** Prepares a sign-in: the Google page to open, and the secrets that tie the reply to this browser. */
export function startSignIn(redirectUri, email) {
  const attempt = { state: random(), nonce: random(), verifier: random() };
  const url = new URL(AUTH_URL());
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state: attempt.state,
    nonce: attempt.nonce,
    code_challenge: createHash('sha256').update(attempt.verifier).digest('base64url'),
    code_challenge_method: 'S256',
    // With a known email, Google goes straight to that account; otherwise people pick one.
    ...(email ? { login_hint: email } : { prompt: 'select_account' }),
  });
  return { url: url.href, attempt };
}

/** Accepts only photos hosted by Google, since the address ends up in our pages. */
function photo(value) {
  const url = URL.canParse(value) ? new URL(value) : null;
  return url?.protocol === 'https:' && url.hostname.endsWith('.googleusercontent.com') ? url.href : null;
}

/** Swaps the code from Google for the person's verified details. Throws if anything does not add up. */
export async function readGoogleProfile(code, attempt, redirectUri) {
  const res = await fetch(TOKEN_URL(), {
    method: 'POST',
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
      code_verifier: attempt.verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const reply = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Google refused the sign-in code: ${res.status} ${reply.error ?? ''}`);

  // The token comes straight from Google over HTTPS, so its signature needs no separate check.
  const claims = jwt.decode(reply.id_token);
  const valid =
    claims?.sub &&
    ISSUERS.includes(claims.iss) &&
    claims.aud === process.env.GOOGLE_CLIENT_ID &&
    claims.exp * 1000 > Date.now() &&
    claims.nonce === attempt.nonce;
  if (!valid) throw new Error('Google sent an ID token that does not match this sign-in');
  return {
    googleId: claims.sub,
    email: claims.email_verified === true ? claims.email : null,
    name: claims.name?.trim().slice(0, 80) || null,
    picture: photo(claims.picture),
  };
}

const select = { id: true, sessionVersion: true };

/**
 * Finds or creates the one account that belongs to this person. Returns null when the
 * email is already tied to a different Google account.
 */
export async function accountForGoogle(profile, retry = true) {
  const { googleId, email: given, name, picture } = profile;
  const known = await prisma.user.findUnique({ where: { googleId }, select: { ...select, picture: true } });
  if (known) {
    // Photos change, so keep up with the latest one.
    if (known.picture !== picture) await prisma.user.update({ where: { googleId }, data: { picture } });
    return known;
  }

  const email = given.toLowerCase();
  // Older accounts may have been saved with capital letters.
  const existing = await prisma.user.findFirst({ where: { email: { in: [given, email] } } });
  try {
    if (!existing) return await prisma.user.create({ data: { googleId, email, name, picture }, select });
    // Created a moment ago by another sign-in of the same person.
    if (existing.googleId === googleId) return existing;
    if (existing.googleId) return null;
    // Nobody checked the email when this account was made, so its password may have been set by
    // someone else. Google has now confirmed the owner: drop the password and end old sessions. The keys
    // and settings go too, or the owner's notes would be saved in a stranger's database.
    return await prisma.user.update({
      where: { id: existing.id, AND: { googleId: null } },
      data: { googleId, picture, name: existing.name ?? name, password: null, username: null, customPrompt: null, keys: { deleteMany: {} }, sessionVersion: { increment: 1 } },
      select,
    });
  } catch (error) {
    // Two sign-ins at the same moment: the other one won, so use what it saved.
    if (retry && ['P2002', 'P2025'].includes(error.code)) return accountForGoogle(profile, false);
    throw error;
  }
}
