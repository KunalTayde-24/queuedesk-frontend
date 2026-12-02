import { proxyAdmin } from '@/lib/backend-relay';

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  return proxyAdmin(`/admin/donations/${params.id}/resend-receipt`, { method: 'POST' });
}
