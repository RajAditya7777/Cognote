import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ApiError, route } from '@/lib/server/api';
import { ATTEMPT_COOKIE, attemptCookie, callbackUrl, googleEnabled, startSignIn } from '@/lib/server/google';
import { clientIp, rateLimit } from '@/lib/server/rate-limit';

const body = z.object({
  email: z.string().trim().max(320).optional(),
  redirect: z.string().max(2000).nullish(),
});

/** Starts a Google sign-in and returns the Google page to open. */
export const POST = route(
  async ({ req, body: { email, redirect } }) => {
    if (!googleEnabled()) throw new ApiError(503, 'Google sign-in is not set up yet');
    await rateLimit(`google:${clientIp(req)}`, 30, 900);
    const { url, attempt } = startSignIn(callbackUrl(req), email);
    const res = NextResponse.json({ url });
    res.cookies.set(ATTEMPT_COOKIE, JSON.stringify({ ...attempt, redirect }), attemptCookie);
    return res;
  },
  { auth: false, body },
);
