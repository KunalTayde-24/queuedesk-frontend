import { NextResponse } from 'next/server';
import { getSessionToken } from '@/lib/auth-cookie';
import { roleFromToken } from '@/lib/session-role';

// The session cookie is httpOnly, so client code (the top bar) cannot read it.
// This reports whether one is present and the staff role; it never exposes the token.
export const dynamic = 'force-dynamic';

export async function GET() {
  const token = getSessionToken();
  return NextResponse.json(
    { authenticated: token !== null, role: roleFromToken(token) },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
