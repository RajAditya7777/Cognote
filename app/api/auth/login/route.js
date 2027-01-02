import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ApiError, route } from '@/lib/server/api';
import { googleEnabled } from '@/lib/server/google';
import { prisma } from '@/lib/server/prisma';
import { clientIp, rateLimit } from '@/lib/server/rate-limit';
import { SESSION_COOKIE, sessionCookie, signSession } from '@/lib/session';

const body = z.object({
  email: z.string().trim().min(1, 'Email is required').max(320),
  password: z.string().min(1, 'Password is required').max(1000),
});

// Compared against when the account does not exist, so response time does not reveal it.
const DUMMY_HASH = bcrypt.hashSync('no-such-account', 10);

export const POST = route(
  async ({ req, body: { email, password } }) => {
    const lower = email.toLowerCase();
    await rateLimit(`login-ip:${clientIp(req)}`, 30, 900);
    await rateLimit(`login:${clientIp(req)}:${lower}`, 10, 900);
    await rateLimit(`login-account:${lower}`, 100, 3600); // guesses at one account from many addresses

    // Older accounts may have been saved with capital letters.
    const user =
      (await prisma.user.findUnique({ where: { email } })) ??
      (await prisma.user.findUnique({ where: { email: lower } }));
    // Sent on to Google, which opens this same account.
    if (user?.googleId && !user.password && googleEnabled()) {
      throw new ApiError(409, 'This email uses Google sign-in', { google: true });
    }
    const valid = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
    if (!user || !valid) throw new ApiError(401, 'Incorrect email or password');

    const res = NextResponse.json({ user: { id: user.id, email: user.email, name: user.name } });
    res.cookies.set(SESSION_COOKIE, signSession(user), sessionCookie);
    return res;
  },
  { auth: false, body },
);
