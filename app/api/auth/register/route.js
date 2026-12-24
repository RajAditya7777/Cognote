import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ApiError, route } from '@/lib/server/api';
import { googleEnabled } from '@/lib/server/google';
import { hashPassword, newPassword } from '@/lib/server/password';
import { prisma } from '@/lib/server/prisma';
import { clientIp, rateLimit } from '@/lib/server/rate-limit';
import { SESSION_COOKIE, sessionCookie, signSession } from '@/lib/session';

const body = z.object({
  email: z.string().trim().pipe(z.email('Enter a valid email address')),
  password: newPassword,
  name: z.string().trim().max(80).optional(),
});

export const POST = route(
  async ({ req, body: { email: typed, password, name } }) => {
    await rateLimit(`register:${clientIp(req)}`, 10, 3600);
    const email = typed.toLowerCase();
    const taken = new ApiError(400, 'An account with this email already exists');
    // Older accounts may have been saved with capital letters.
    const existing = await prisma.user.findFirst({
      where: { email: { in: [typed, email] } },
      select: { googleId: true, password: true },
    });
    // Typing an email does not prove it is yours, so the password is not added to the Google account.
    // Sent on to Google instead, which opens that same account.
    if (existing?.googleId && !existing.password && googleEnabled()) {
      throw new ApiError(409, 'This email uses Google sign-in', { google: true });
    }
    if (existing) throw taken;

    const { sessionVersion, ...user } = await prisma.user
      .create({
        data: { email, name: name || null, password: await hashPassword(password) },
        select: { id: true, email: true, name: true, sessionVersion: true },
      })
      .catch((error) => {
        throw error.code === 'P2002' ? taken : error;
      });
    const res = NextResponse.json({ user }, { status: 201 });
    res.cookies.set(SESSION_COOKIE, signSession({ id: user.id, sessionVersion }), sessionCookie);
    return res;
  },
  { auth: false, body },
);
