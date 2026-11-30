import { PrintButton } from '@/components/donate/PrintButton';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Donation receipt · Ci Lei Gong Ltd', robots: { index: false, follow: false } };

interface Receipt {
  receiptNo: string;
  name: string;
  amount: number;
  paidAt: string | null;
}

async function loadReceipt(token: string): Promise<Receipt | null> {
  try {
    const res = await fetch(`${process.env.API_URL}/donations/receipt/${encodeURIComponent(token)}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return (await res.json()) as Receipt;
  } catch {
    return null;
  }
}

export default async function ReceiptPage({ params }: { params: { token: string } }) {
  const r = await loadReceipt(params.token);

  if (!r) {
    return (
      <main className="mx-auto max-w-[560px] px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-violet-dark">Receipt not found</h1>
        <p className="mt-2 text-sm text-ink">This receipt link is invalid or the donation is not confirmed yet.</p>
      </main>
    );
  }

  const date = r.paidAt
    ? new Date(r.paidAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'Asia/Singapore' })
    : '';

  return (
    <main className="mx-auto max-w-[640px] px-4 py-10">
      <article className="rounded-card border border-line bg-card p-6 shadow-card sm:p-10 print:border-0 print:shadow-none">
        <header className="text-center">
          <h1 className="text-[1.5rem] font-bold text-violet-dark">Ci Lei Gong Ltd</h1>
          <p className="cn text-amber-dark">慈雷宮</p>
          <p className="mt-1 text-[13px] text-muted">UEN 202557151C</p>
          <p className="text-[13px] text-muted">50 Gambas Crescent, 10-44B (Upper Deck), Proxima@Gambas, Singapore 757022</p>
        </header>

        <h2 className="mt-8 text-center text-[12px] font-bold uppercase tracking-[0.14em] text-coral-dark">Donation receipt</h2>

        <dl className="mt-6 grid gap-3 text-[15px]">
          <div className="flex justify-between gap-4 border-b border-line pb-2">
            <dt className="font-bold text-ink/80">Receipt no.</dt>
            <dd>{r.receiptNo}</dd>
          </div>
          <div className="flex justify-between gap-4 border-b border-line pb-2">
            <dt className="font-bold text-ink/80">Date</dt>
            <dd>{date}</dd>
          </div>
          <div className="flex justify-between gap-4 border-b border-line pb-2">
            <dt className="font-bold text-ink/80">Received from</dt>
            <dd>{r.name}</dd>
          </div>
          <div className="flex justify-between gap-4 border-b border-line pb-2">
            <dt className="font-bold text-ink/80">Amount</dt>
            <dd className="font-bold">SGD {r.amount.toFixed(2)}</dd>
          </div>
        </dl>

        <p className="mt-8 text-center text-sm leading-6 text-ink">
          Thank you for supporting the temple and preserving the tradition.
        </p>

        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row print:hidden">
          <a
            href={`/receipt/${encodeURIComponent(params.token)}/pdf`}
            className="inline-flex min-h-10 items-center justify-center rounded-md bg-violet px-4 py-2 text-[13px] font-bold text-white hover:bg-violet-dark"
          >
            Download PDF receipt
          </a>
          <PrintButton />
        </div>
      </article>
    </main>
  );
}
