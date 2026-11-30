import Link from 'next/link';
import { TopBar } from '@/components/layout/TopBar';
import { DonateForm } from '@/components/donate/DonateForm';

export const metadata = {
  title: 'Donate · QueueDesk',
  description: 'Support Ci Lei Gong Ltd with a donation.',
};

export default function DonatePage() {
  return (
    <main className="flex-1">
      <TopBar />
      <div className="mx-auto max-w-[520px] px-4 pb-16 pt-6 sm:px-5">
        <article className="rounded-card border border-line bg-card p-5 shadow-card sm:p-8">
          <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-coral-dark">Donation</p>
          <h1 className="mt-2 text-[1.5rem] font-bold leading-tight text-violet-dark">
            Supporting the Temple and Preserving the Tradition
          </h1>
          <p className="mb-6 mt-2 text-sm leading-6 text-ink">
            Enter your details and amount, then scan the PayNow QR. You can also donate anonymously.
          </p>
          <DonateForm />
        </article>
        <Link href="/about" className="mt-6 inline-flex min-h-11 items-center text-sm font-bold text-violet">
          ← About &amp; contact
        </Link>
      </div>
    </main>
  );
}
