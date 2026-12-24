import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ApiError, route } from '@/lib/server/api';
import { prisma } from '@/lib/server/prisma';
import { clientIp, rateLimit } from '@/lib/server/rate-limit';
import { SESSION_COOKIE, sessionCookie, signSession } from '@/lib/session';

const body = z.object({
  email: z.string().trim().pipe(z.email('Enter a valid email address')),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    // bcrypt ignores everything after 72 bytes
    .refine((p) => Buffer.byteLength(p) <= 72, 'Password is too long'),
  name: z.string().trim().max(80).optional(),
});

export const POST = route(
  async ({ req, body: { email: typed, password, name } }) => {
    await rateLimit(`register:${clientIp(req)}`, 10, 3600);
    const email = typed.toLowerCase();
    const taken = new ApiError(400, 'An account with this email already exists');
    // Older accounts may have been saved with capital letters.
    if (await prisma.user.findFirst({ where: { email: { in: [typed, email] } }, select: { id: true } })) throw taken;

    const user = await prisma.user
      .create({
        data: { email, name: name || null, password: await bcrypt.hash(password, 10) },
        select: { id: true, email: true, name: true },
      })
      .catch((error) => {
        throw error.code === 'P2002' ? taken : error;
      });
    const res = NextResponse.json({ user }, { status: 201 });
    res.cookies.set(SESSION_COOKIE, signSession(user.id), sessionCookie);
    return res;
  },
  { auth: false, body },
);
