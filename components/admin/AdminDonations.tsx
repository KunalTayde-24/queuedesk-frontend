'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

interface Donation {
  id: string;
  reference: string;
  receiptNo: string | null;
  receiptToken: string | null;
  amount: number;
  anonymous: boolean;
  wantsReceipt: boolean;
  name: string | null;
  mobile: string | null;
  status: 'PENDING' | 'PAID' | 'REJECTED';
  claimedAt: string | null;
  receiptSentAt: string | null;
  createdAt: string;
}

type Filter = 'verify' | 'confirmed' | 'rejected' | 'all';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'verify', label: 'To verify' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'rejected', label: 'Rejected' },
];

function matches(d: Donation, f: Filter) {
  if (f === 'all') return true;
  if (f === 'verify') return d.status === 'PENDING' && !!d.claimedAt;
  if (f === 'confirmed') return d.status === 'PAID';
  return d.status === 'REJECTED';
}

function statusLabel(d: Donation) {
  if (d.status === 'PAID') return { text: 'Confirmed', cls: 'bg-green-500/15 text-green-700 dark:text-green-300' };
  if (d.status === 'REJECTED') return { text: 'Rejected', cls: 'bg-red-500/15 text-red-700 dark:text-red-300' };
  if (d.claimedAt) return { text: 'To verify', cls: 'bg-amber/20 text-amber-dark' };
  return { text: 'Not paid yet', cls: 'bg-violet-soft text-muted' };
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Singapore' });

async function call(path: string, body?: unknown) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? 'Request failed');
  }
  return data;
}

/** Staff verify each donation against the bank statement, then confirm it to send the receipt. */
export function AdminDonations() {
  const [rows, setRows] = useState<Donation[] | null>(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState<{ d: Donation; kind: 'confirm' | 'reject' } | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/donations', { cache: 'no-store' });
      if (!res.ok) throw new Error(res.status === 401 || res.status === 403 ? 'Not allowed' : 'Could not load donations');
      setRows((await res.json()) as Donation[]);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load donations');
    }
  }, []);

  useEffect(() => {
    void load();
    // New donations appear without a manual refresh.
    const t = setInterval(() => void load(), 15000);
    return () => clearInterval(t);
  }, [load]);

  const [search, setSearch] = useState('');
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (rows ?? []).filter(
      (d) =>
        matches(d, filter) &&
        (!q || [d.name, d.mobile, d.reference, d.receiptNo].some((v) => v?.toLowerCase().includes(q))),
    );
  }, [rows, filter, search]);
  const confirmedTotal = useMemo(
    () => (rows ?? []).filter((d) => d.status === 'PAID').reduce((sum, d) => sum + d.amount, 0),
    [rows],
  );
  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((f) => [f.key, (rows ?? []).filter((d) => matches(d, f.key)).length])),
    [rows],
  );

  /** Confirm and reject ask first, in the app's own dialog; resend runs straight away. */
  function ask(d: Donation, kind: 'confirm' | 'reject') {
    setNotice('');
    setError('');
    if (kind === 'confirm') {
      const n = Number(amounts[d.id] ?? String(d.amount));
      if (!Number.isFinite(n) || n < 1) return setError('Enter a valid amount');
    }
    setPending({ d, kind });
  }

  async function act(d: Donation, kind: 'confirm' | 'reject' | 'resend') {
    setNotice('');
    setError('');
    const amt = amounts[d.id] ?? String(d.amount);
    setBusy(d.id);
    try {
      if (kind === 'confirm') {
        const r = await call(`/api/admin/donations/${d.id}/confirm`, { amount: Number(amt) });
        setNotice(r.receiptNo ? `Confirmed. Receipt ${r.receiptNo}${r.receiptSent ? ' sent.' : '.'}` : 'Confirmed.');
      } else if (kind === 'reject') {
        await call(`/api/admin/donations/${d.id}/reject`);
        setNotice('Donation rejected.');
      } else {
        await call(`/api/admin/donations/${d.id}/resend-receipt`);
        setNotice('Receipt resent.');
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-labelledby="donations-h">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 id="donations-h" className="text-xl font-bold text-violet-dark">
            Donations
          </h1>
          <p className="mt-1 max-w-[60ch] text-[13px] leading-5 text-muted">
            Match each payment to the bank statement using its reference code, then confirm to send the receipt.
          </p>
        </div>
        <dl className="m-0 flex gap-2">
          {[
            { label: 'To verify', value: String(counts.verify ?? 0), tone: 'bg-amber-light border-amber/30 text-amber-dark' },
            { label: 'Confirmed', value: String(counts.confirmed ?? 0), tone: 'bg-teal-light border-teal/25 text-teal-dark' },
            {
              label: 'Total received',
              value: `$${confirmedTotal.toLocaleString('en-SG', { maximumFractionDigits: 2 })}`,
              tone: 'bg-violet-light border-violet/25 text-violet',
            },
          ].map((s) => (
            <div key={s.label} className={clsx('min-w-[72px] rounded-xl border px-3.5 py-2 text-center', s.tone)}>
              <dd className="m-0 text-[17px] font-black leading-tight">{s.value}</dd>
              <dt className="text-[10.5px] font-extrabold uppercase tracking-wide text-muted">{s.label}</dt>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <div className="relative w-full sm:min-w-[220px] sm:flex-1">
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, mobile, reference or receipt no."
            className="min-h-10 w-full rounded-md border-[1.5px] border-line bg-card py-2 pl-9 pr-3 text-[13px] text-ink outline-none transition-colors placeholder:text-muted/60 focus:border-amber focus:ring-4 focus:ring-amber/25"
          />
        </div>
        <div className="flex flex-wrap gap-1 rounded-xl bg-violet-soft p-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              aria-pressed={filter === f.key}
              className={clsx(
                'min-h-8 rounded-lg px-3 text-[12.5px] font-bold transition-colors',
                filter === f.key ? 'bg-violet text-white shadow-sm' : 'text-muted hover:bg-card hover:text-violet-dark',
              )}
            >
              {f.label} <span className="opacity-70">{counts[f.key] ?? 0}</span>
            </button>
          ))}
        </div>
        <Button type="button" variant="ghost" onClick={() => void load()}>
          Refresh
        </Button>
      </div>

      {notice && (
        <p
          role="status"
          className="mt-3 rounded-md bg-green-500/15 px-3 py-2 text-[13px] font-semibold text-green-700 dark:text-green-300"
        >
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-md bg-red-500/10 px-3 py-2 text-[13px] font-semibold text-coral-dark">
          {error}
        </p>
      )}

      {rows === null && !error && <p className="mt-8 text-center text-sm text-muted">Loading…</p>}
      {rows !== null && visible.length === 0 && (
        <p className="mt-8 rounded-card border border-dashed border-line py-10 text-center text-sm text-muted">
          No donations match.
        </p>
      )}

      <ul className="mt-4 grid gap-3">
        {visible.map((d) => {
          const st = statusLabel(d);
          const open = d.status === 'PENDING';
          const initial = (d.name ?? 'A').trim().charAt(0).toUpperCase() || 'A';
          const accent =
            d.status === 'PAID'
              ? 'border-l-teal'
              : d.status === 'REJECTED'
                ? 'border-l-coral-dark'
                : d.claimedAt
                  ? 'border-l-amber'
                  : 'border-l-line';
          const hasFooter = open || (d.status === 'PAID' && (!!d.receiptToken || (d.wantsReceipt && !!d.mobile)));
          return (
            <li key={d.id} className={clsx('overflow-hidden rounded-card border border-l-4 border-line bg-card shadow-card', accent)}>
              <div className="flex items-start gap-3 p-4">
                <span
                  aria-hidden
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-violet-soft text-[15px] font-extrabold text-violet-dark"
                >
                  {d.name ? initial : '?'}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                    <div className="min-w-0 break-words">
                      <p className="font-bold leading-5 text-ink">{d.name ?? 'Anonymous donor'}</p>
                      <p className="text-[12.5px] leading-5 text-muted">
                        {d.mobile ?? 'No mobile'} · {fmt(d.createdAt)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-black leading-6 text-ink">${d.amount.toFixed(2)}</p>
                      <span className={clsx('inline-block rounded-full px-2 py-0.5 text-[11.5px] font-bold', st.cls)}>
                        {st.text}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11.5px]">
                    <span className="rounded bg-violet-soft px-1.5 py-0.5 font-mono font-bold text-violet-dark">
                      {d.reference}
                    </span>
                    {d.receiptNo && (
                      <span className="rounded bg-teal-light px-1.5 py-0.5 font-bold text-teal-dark">{d.receiptNo}</span>
                    )}
                    {d.anonymous && (
                      <span className="rounded bg-violet-soft px-1.5 py-0.5 font-bold text-muted">Anonymous</span>
                    )}
                    <span className="rounded bg-violet-soft px-1.5 py-0.5 font-bold text-muted">
                      {d.wantsReceipt
                        ? d.status === 'PAID'
                          ? d.receiptSentAt
                            ? 'Receipt sent'
                            : 'Receipt not sent yet'
                          : 'Receipt requested'
                        : 'No receipt'}
                    </span>
                  </div>
                </div>
              </div>

              {hasFooter && (
                <div className="flex flex-wrap items-center gap-2 border-t border-line bg-violet-soft/40 px-4 py-3">
                  {open && (
                    <>
                      <label className="flex items-center gap-1.5 text-[12.5px] font-bold text-ink">
                        Amount received
                        <span className="flex items-center rounded-md border-[1.5px] border-line bg-input pl-2 focus-within:border-amber focus-within:bg-card focus-within:ring-4 focus-within:ring-amber/25">
                          <span className="text-sm text-muted">$</span>
                          <input
                            inputMode="decimal"
                            value={amounts[d.id] ?? String(d.amount)}
                            onChange={(e) =>
                              setAmounts((p) => ({ ...p, [d.id]: e.target.value.replace(/[^\d.]/g, '') }))
                            }
                            className="h-9 w-24 bg-transparent px-1.5 text-sm text-ink outline-none"
                          />
                        </span>
                      </label>
                      <div className="ml-auto flex flex-wrap gap-2">
                        <Button type="button" variant="ghost" disabled={busy === d.id} onClick={() => ask(d, 'reject')}>
                          Reject
                        </Button>
                        <Button type="button" disabled={busy === d.id} onClick={() => ask(d, 'confirm')}>
                          {d.wantsReceipt ? 'Confirm & send receipt' : 'Confirm'}
                        </Button>
                      </div>
                    </>
                  )}
                  {d.status === 'PAID' && (
                    <div className="ml-auto flex flex-wrap items-center gap-3">
                      {d.receiptToken && (
                        <a
                          href={`/receipt/${d.receiptToken}/pdf`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[13px] font-bold text-violet underline underline-offset-2"
                        >
                          View PDF
                        </a>
                      )}
                      {d.wantsReceipt && d.mobile && (
                        <Button type="button" variant="ghost" disabled={busy === d.id} onClick={() => void act(d, 'resend')}>
                          Resend receipt
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <Modal
        open={!!pending}
        title={pending?.kind === 'confirm' ? 'Confirm this donation?' : 'Reject this donation?'}
        onClose={() => setPending(null)}
      >
        {pending && (
          <div className="flex flex-col gap-5">
            <p className="text-[13px] leading-relaxed text-muted">
              {pending.kind === 'confirm' ? (
                <>
                  Confirm <span className="font-bold">${Number(amounts[pending.d.id] ?? pending.d.amount).toFixed(2)}</span>{' '}
                  from <span className="font-bold">{pending.d.name ?? 'an anonymous donor'}</span> (ref {pending.d.reference}).{' '}
                  {pending.d.wantsReceipt
                    ? 'The receipt number is assigned and the receipt is sent by WhatsApp.'
                    : 'No receipt is sent for this donation.'}
                </>
              ) : (
                <>
                  Reject the donation from <span className="font-bold">{pending.d.name ?? 'an anonymous donor'}</span> (ref{' '}
                  {pending.d.reference})? No receipt is sent, and this can&apos;t be undone.
                </>
              )}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPending(null)}
                className="flex-1 rounded-md border-[1.5px] border-line bg-card py-2.5 text-xs font-bold text-ink hover:bg-violet-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet focus-visible:ring-offset-2"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const { d, kind } = pending;
                  setPending(null);
                  void act(d, kind);
                }}
                className={clsx(
                  'flex-1 rounded-md py-2.5 text-xs font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                  pending.kind === 'confirm'
                    ? 'bg-violet hover:bg-violet-dark focus-visible:ring-violet'
                    : 'bg-[#B8262B] hover:bg-[#8A1C20] focus-visible:ring-[#B8262B]',
                )}
              >
                {pending.kind === 'confirm' ? (pending.d.wantsReceipt ? 'Confirm & send' : 'Confirm') : 'Reject'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}
