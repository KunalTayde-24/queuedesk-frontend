'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PhoneInput } from '@/components/ui/PhoneInput';
import { DEFAULT_COUNTRY, isValidMobile, mobileErrorMessage } from '@/lib/phone';
import { buildPayNowPayload, PAYNOW } from '@/lib/paynow';

type Step = 'form' | 'qr' | 'done';

interface Created {
  id: string;
  /** Short code used as the PayNow payment reference. */
  reference: string;
  amount: number;
}

async function post<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? 'Something went wrong');
  }
  return data as T;
}

/**
 * Donate flow. All state lives in memory only (no storage), so a page refresh always
 * returns to a blank form: people may donate more than once.
 */
export function DonateForm() {
  const [step, setStep] = useState<Step>('form');
  const [anonymous, setAnonymous] = useState(false);
  /** Anonymous donors can still ask for a receipt, which needs their name and mobile. */
  const [wantsReceipt, setWantsReceipt] = useState(false);
  // Name and mobile are needed for every named donation, and for anonymous ones that want a receipt.
  const needsDetails = !anonymous || wantsReceipt;
  const [name, setName] = useState('');
  const [country, setCountry] = useState(DEFAULT_COUNTRY);
  const [national, setNational] = useState('');
  const [amount, setAmount] = useState('');
  const [errors, setErrors] = useState<{ name?: string; mobile?: string; amount?: string }>({});
  const [submitError, setSubmitError] = useState('');
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);
  const [qr, setQr] = useState<string | null>(null);

  // Build the PayNow QR once a donation exists; fall back to the static QR image on failure.
  useEffect(() => {
    if (step !== 'qr' || !created) return;
    let cancelled = false;
    setQr(null);
    import('qrcode')
      .then((m) =>
        m.toDataURL(buildPayNowPayload(created.amount, created.reference), {
          width: 260,
          margin: 1,
          errorCorrectionLevel: 'M',
        }),
      )
      .then((url) => !cancelled && setQr(url))
      .catch(() => !cancelled && setQr('/images/paynow-qr.jpeg'));
    return () => {
      cancelled = true;
    };
  }, [step, created]);

  function reset() {
    setStep('form');
    setAnonymous(false);
    setWantsReceipt(false);
    setName('');
    setCountry(DEFAULT_COUNTRY);
    setNational('');
    setAmount('');
    setErrors({});
    setSubmitError('');
    setCreated(null);
    setQr(null);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    const value = Number(amount);
    if (!amount.trim() || !Number.isFinite(value) || value < 1) next.amount = 'Enter an amount of at least $1';
    else if (Math.round(value * 100) / 100 !== value) next.amount = 'Use at most 2 decimal places';
    const full = `${country}${national}`;
    if (needsDetails) {
      if (!name.trim()) next.name = 'Please enter your name';
      if (!isValidMobile(full)) next.mobile = mobileErrorMessage(full);
    }
    setErrors(next);
    setSubmitError('');
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    try {
      const res = await post<Created>('/api/donations', {
        amount: value,
        anonymous,
        ...(anonymous ? { receipt: wantsReceipt } : {}),
        ...(needsDetails ? { name: name.trim(), mobile: full } : {}),
      });
      setCreated(res);
      setStep('qr');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Could not start your donation');
    } finally {
      setBusy(false);
    }
  }

  async function onPaid() {
    if (!created) return;
    setBusy(true);
    setSubmitError('');
    try {
      await post(`/api/donations/${created.id}/paid`);
      setStep('done');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Could not confirm. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (step === 'qr' && created) {
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <p className="text-sm leading-6 text-ink">
          Scan with your banking app to donate <strong>${created.amount.toFixed(2)}</strong>.
        </p>
        <figure className="rounded-xl border border-line bg-white p-3">
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} alt={`PayNow QR code for ${PAYNOW.displayName}`} width={260} height={260} className="h-[260px] w-[260px] max-w-full" />
          ) : (
            <div className="grid h-[260px] w-[260px] place-items-center text-sm text-muted">Preparing QR…</div>
          )}
          <figcaption className="mt-2 text-[12px] leading-5 text-muted">
            PayNow &middot; {PAYNOW.displayName}
            <br />
            UEN {PAYNOW.uen}
            {qr === '/images/paynow-qr.jpeg' && (
              <>
                <br />
                Please enter ${created.amount.toFixed(2)} in your app.
              </>
            )}
          </figcaption>
        </figure>
        {needsDetails && (
          <p className="max-w-[44ch] rounded-md border border-amber/50 bg-amber/10 px-3 py-2 text-[13px] leading-5 text-ink">
            If you would like a receipt, please enter your <strong>name</strong> in the transaction reference / remarks when
            you pay.
          </p>
        )}
        {submitError && (
          <p role="alert" className="text-[13px] font-semibold text-coral-dark">
            {submitError}
          </p>
        )}
        <Button type="button" onClick={onPaid} disabled={busy} className="w-full sm:w-auto">
          {busy ? 'Please wait…' : "I've paid"}
        </Button>
        <button type="button" onClick={reset} className="text-[13px] font-bold text-violet underline underline-offset-2">
          Cancel
        </button>
      </div>
    );
  }

  if (step === 'done') {
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <p className="text-lg font-bold text-violet-dark">Thank you for your donation!</p>
        <p className="max-w-[44ch] text-sm leading-6 text-ink">
          {needsDetails
            ? 'We will verify your payment, then send your receipt link to your WhatsApp.'
            : 'Your anonymous donation has been recorded. No receipt is sent for anonymous donations.'}
        </p>
        <Button type="button" onClick={reset}>
          Donate again
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <label className="flex items-center gap-2 text-sm font-bold text-ink">
        <input
          type="checkbox"
          checked={anonymous}
          onChange={(e) => {
            setAnonymous(e.target.checked);
            if (!e.target.checked) setWantsReceipt(false);
            setErrors((prev) => ({ ...prev, name: undefined, mobile: undefined }));
          }}
          className="h-4 w-4 accent-[rgb(var(--color-violet))]"
        />
        Donate anonymously
      </label>

      {anonymous && (
        <label className="-mt-2 ml-6 flex items-start gap-2 text-[13px] font-semibold leading-5 text-ink">
          <input
            type="checkbox"
            checked={wantsReceipt}
            onChange={(e) => {
              setWantsReceipt(e.target.checked);
              setErrors((prev) => ({ ...prev, name: undefined, mobile: undefined }));
            }}
            className="mt-0.5 h-4 w-4 accent-[rgb(var(--color-violet))]"
          />
          <span>
            I need a receipt
            <span className="block font-normal text-muted">Your name and mobile number are then required.</span>
          </span>
        </label>
      )}

      <div className={!needsDetails ? 'pointer-events-none opacity-40' : undefined} aria-disabled={!needsDetails}>
        <div className="grid gap-4">
          <Input
            id="donor-name"
            label="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={!needsDetails}
            maxLength={80}
            autoComplete="name"
            error={errors.name}
          />
          <PhoneInput
            id="donor-mobile"
            label="Mobile number (for your receipt)"
            country={country}
            national={national}
            onChange={(v) => {
              setCountry(v.country);
              setNational(v.national);
            }}
            error={errors.mobile}
            placeholder="9123 4567"
          />
        </div>
      </div>

      <Input
        id="donor-amount"
        label="Amount (SGD) *"
        prefix="$"
        inputMode="decimal"
        value={amount}
        onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
        placeholder="20.00"
        error={errors.amount}
      />

      {submitError && (
        <p role="alert" className="text-[13px] font-semibold text-coral-dark">
          {submitError}
        </p>
      )}
      <Button type="submit" disabled={busy}>
        {busy ? 'Please wait…' : 'Continue'}
      </Button>
    </form>
  );
}
