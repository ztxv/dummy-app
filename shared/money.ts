/** All money is held as whole cents so that sums never drift. */

export const MAX_AMOUNT_CENTS = 100_000_000; // $1,000,000.00

/**
 * Turns what someone typed into cents. Accepts "12", "12.5", "$1,234.50" and ".75".
 * Returns null for anything else, including "12,50", which must not be read as 1250.
 */
export function parseAmount(input: string): number | null {
  const text = input.trim().replace(/^\$/, '').trim();
  if (!/^(\d{1,3}(,\d{3})+|\d+)(\.\d{1,2})?$|^\.\d{1,2}$/.test(text)) return null;
  const [whole = '', fraction = ''] = text.replaceAll(',', '').split('.');
  const cents = Number(whole || '0') * 100 + Number(fraction.padEnd(2, '0'));
  return cents > 0 && cents <= MAX_AMOUNT_CENTS ? cents : null;
}

export function formatCents(cents: number): string {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

/** Splits a total into `count` shares that add up exactly. Earlier shares take the spare cents. */
export function splitEvenly(totalCents: number, count: number): number[] {
  const base = Math.floor(totalCents / count);
  const spare = totalCents - base * count;
  return Array.from({ length: count }, (_, i) => base + (i < spare ? 1 : 0));
}
