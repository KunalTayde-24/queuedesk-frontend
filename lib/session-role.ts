export type StaffRole = 'ADMIN' | 'QUEUE';

/**
 * Reads the role from the session token's payload. This only decides what the website shows;
 * the API checks the signed token itself, so a forged cookie gains nothing. Works in the Edge
 * runtime (middleware) as well as Node. Tokens from before roles existed were full admins.
 */
export function roleFromToken(token: string | undefined | null): StaffRole | null {
  if (!token) return null;
  try {
    const part = token.split('.')[1] ?? '';
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
    const role = (JSON.parse(json) as { role?: string }).role;
    return role === 'QUEUE' ? 'QUEUE' : 'ADMIN';
  } catch {
    return null;
  }
}
