// Builds a PayNow (SGQR / EMVCo) payload for a company UEN with a fixed amount.

export const PAYNOW = {
  uen: '202557151C',
  /** Same name as the registered static PayNow QR (upper case, as banks expect). */
  merchantName: 'CI LEI GONG LTD.',
  /** The merchant name shown to people on the page. */
  displayName: 'Ci Lei Gong Ltd',
};

/** Singapore date (YYYYMMDD) `days` from now, used as the QR expiry. */
function sgDate(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Singapore',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
  return parts.replace(/-/g, '');
}

function field(id: string, value: string): string {
  return `${id}${String(value.length).padStart(2, '0')}${value}`;
}

/** CRC-16/CCITT-FALSE as required by the EMVCo QR spec. */
function crc16(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** `reference` is shown to the donor's bank (max 25 chars, A-Z 0-9 and - only). */
export function buildPayNowPayload(amount: number, reference: string): string {
  const ref = reference.replace(/[^A-Za-z0-9-]/g, '').slice(0, 25);
  const merchantAccount =
    field('00', 'SG.PAYNOW') +
    field('01', '2') + // 2 = UEN
    field('02', PAYNOW.uen) +
    field('03', '0') + // amount cannot be edited
    field('04', sgDate(1)); // expires tomorrow (Singapore time)
  const body =
    field('00', '01') +
    field('01', '12') + // dynamic QR (has an amount)
    field('26', merchantAccount) +
    field('52', '0000') +
    field('53', '702') + // SGD
    field('54', amount.toFixed(2)) +
    field('58', 'SG') +
    field('59', PAYNOW.merchantName.slice(0, 25)) +
    field('60', 'Singapore') +
    field('62', field('01', ref)) +
    '6304';
  return body + crc16(body);
}
