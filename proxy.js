import { NextResponse } from 'next/server';
import { safeRedirect } from '@/lib/safe-redirect';
import { SESSION_COOKIE, readSession } from '@/lib/session';

// Sends visitors to the right page. The API routes do their own login checks.
export function proxy(request) {
  const { pathname, searchParams } = request.nextUrl;
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);

  if (pathname.startsWith('/auth')) {
    if (!session) return NextResponse.next();
    return NextResponse.redirect(new URL(safeRedirect(searchParams.get('redirect')), request.url));
  }
  if (session) return NextResponse.next();

  const url = new URL('/auth', request.url);
  url.searchParams.set('redirect', pathname);
  return NextResponse.redirect(url);
}

export const config = { matcher: ['/auth', '/dashboard/:path*', '/notebooks/:path*', '/profile/:path*'] };
