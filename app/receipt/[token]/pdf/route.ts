import { NextResponse } from 'next/server';
import { forwardToBackend } from '@/lib/backend-proxy';

export const dynamic = 'force-dynamic';

/** The official receipt PDF, proxied from the API so the link lives on the site's own domain. */
export async function GET(_req: Request, { params }: { params: { token: string } }) {
  const res = await forwardToBackend(`/donations/receipt/${encodeURIComponent(params.token)}/pdf`);
  if (!res.ok) {
    return new NextResponse('Receipt not found', { status: res.status === 404 ? 404 : 502 });
  }
  return new NextResponse(res.body, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': res.headers.get('content-disposition') ?? 'inline; filename="receipt.pdf"',
      'Cache-Control': 'private, max-age=300',
    },
  });
}
