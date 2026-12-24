import { NextResponse } from 'next/server';
import { route } from '@/lib/server/api';
import { SESSION_COOKIE, sessionCookie } from '@/lib/session';

export const POST = route(
  async () => {
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, '', { ...sessionCookie, maxAge: 0 });
    return res;
  },
  { auth: false },
);
