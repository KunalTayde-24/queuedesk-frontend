import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME } from '@/lib/constants';
import { roleFromToken } from '@/lib/session-role';

export function middleware(req: NextRequest) {
  const session = req.cookies.get(SESSION_COOKIE_NAME);

  if (!session) {
    const loginUrl = new URL('/admin/login', req.url);
    return NextResponse.redirect(loginUrl);
  }

  // The queue account runs the queue only; event management is for admins.
  if (req.nextUrl.pathname.startsWith('/admin/dashboard/events') && roleFromToken(session.value) === 'QUEUE') {
    return NextResponse.redirect(new URL('/admin/dashboard', req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/dashboard/:path*'],
};
