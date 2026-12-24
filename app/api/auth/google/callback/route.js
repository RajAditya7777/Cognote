import { NextResponse } from 'next/server';
import { safeRedirect } from '@/lib/safe-redirect';
import { ATTEMPT_COOKIE, accountForGoogle, attemptCookie, callbackUrl, googleEnabled, readGoogleProfile } from '@/lib/server/google';
import { SESSION_COOKIE, sessionCookie, signSession } from '@/lib/session';

function readAttempt(req) {
  try {
    return JSON.parse(req.cookies.get(ATTEMPT_COOKIE)?.value ?? '') ?? {};
  } catch {
    return {};
  }
}

/** Google sends people back here. Every outcome is a redirect, because this is a page visit. */
export async function GET(req) {
  const attempt = readAttempt(req);
  const query = req.nextUrl.searchParams;

  const leave = (path) => {
    const res = NextResponse.redirect(new URL(path, req.url));
    res.cookies.set(ATTEMPT_COOKIE, '', { ...attemptCookie, maxAge: 0 });
    return res;
  };
  const fail = (reason) => {
    const params = new URLSearchParams({ error: reason });
    if (attempt.redirect) params.set('redirect', safeRedirect(attempt.redirect));
    return leave(`/auth?${params}`);
  };

  if (!googleEnabled()) return fail('google');
  // Without this check, a crafted link could sign someone in to another person's account.
  if (!attempt.state || query.get('state') !== attempt.state) return fail('google_expired');
  if (query.get('error') === 'access_denied') return fail('google_cancelled');
  if (!query.get('code')) return fail('google');

  try {
    const profile = await readGoogleProfile(query.get('code'), attempt, callbackUrl(req));
    if (!profile.email) return fail('google_unverified');
    const user = await accountForGoogle(profile);
    if (!user) return fail('google_other');
    const res = leave(safeRedirect(attempt.redirect));
    res.cookies.set(SESSION_COOKIE, signSession(user), sessionCookie);
    return res;
  } catch (error) {
    console.error('Google sign-in', error);
    return fail('google');
  }
}
