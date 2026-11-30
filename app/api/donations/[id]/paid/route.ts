import { NextResponse } from 'next/server';
import { forwardToBackend } from '@/lib/backend-proxy';

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const res = await forwardToBackend(`/donations/${encodeURIComponent(params.id)}/paid`, {
    method: 'POST',
  });
  const data = await res.json().catch(() => ({}));
  return NextResponse.json(data, { status: res.status });
}
