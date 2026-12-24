import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ApiError, route } from '@/lib/server/api';
import { hashPassword, newPassword } from '@/lib/server/password';
import { prisma } from '@/lib/server/prisma';
import { rateLimit } from '@/lib/server/rate-limit';
import { SESSION_COOKIE, sessionCookie, signSession } from '@/lib/session';

const body = z.object({ current: z.string().max(1000).optional(), password: newPassword });

/** Adds a password to a Google account, or changes the one that is there. */
export const PUT = route(
  async ({ userId, body: { current = '', password } }) => {
    await rateLimit(`password:${userId}`, 10, 900);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { password: true } });
    if (user.password && !(await bcrypt.compare(current, user.password))) {
      throw new ApiError(400, 'Your current password is incorrect');
    }
    const saved = await prisma.user.update({
      where: { id: userId },
      // A new version signs out every other device; this one gets a fresh cookie below.
      data: { password: await hashPassword(password), sessionVersion: { increment: 1 } },
      select: { id: true, sessionVersion: true },
    });
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, signSession(saved), sessionCookie);
    return res;
  },
  { body },
);
