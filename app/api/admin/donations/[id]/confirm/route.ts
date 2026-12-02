import { NextRequest } from 'next/server';
import { proxyAdmin } from '@/lib/backend-relay';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  return proxyAdmin(`/admin/donations/${params.id}/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: (await req.text()) || '{}',
  });
}
