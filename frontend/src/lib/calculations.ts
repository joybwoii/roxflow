/**
 * Frontend calculation helpers matching backend/src/utils/calculations.ts.
 */

export function toMinorUnits(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round(amount * 100);
}

export function fromMinorUnits(minor: number): number {
  if (!Number.isFinite(minor)) return 0;
  return Math.round(minor) / 100;
}

export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateCompletionPercentage(
  postedItems: number,
  totalDeliverables: number
): number {
  if (!Number.isFinite(totalDeliverables) || totalDeliverables <= 0) return 0;
  if (!Number.isFinite(postedItems) || postedItems <= 0) return 0;
  return round2((postedItems / totalDeliverables) * 100);
}

export function calculateEngagementRate(params: {
  likes?: number | null;
  comments?: number | null;
  shares?: number | null;
  saves?: number | null;
  reach?: number | null;
}): number | null {
  const { likes, comments, shares, saves, reach } = params;
  if (typeof reach !== 'number' || !Number.isFinite(reach) || reach <= 0) {
    return null;
  }
  const hasAny = [likes, comments, shares, saves].some(
    (v) => typeof v === 'number' && Number.isFinite(v)
  );
  if (!hasAny) return null;

  const totalInteractions =
    (typeof likes === 'number' && Number.isFinite(likes) ? Math.max(0, likes) : 0) +
    (typeof comments === 'number' && Number.isFinite(comments) ? Math.max(0, comments) : 0) +
    (typeof shares === 'number' && Number.isFinite(shares) ? Math.max(0, shares) : 0) +
    (typeof saves === 'number' && Number.isFinite(saves) ? Math.max(0, saves) : 0);

  return round2((totalInteractions / reach) * 100);
}

export function calculateInvoiceTotals(params: {
  taxableAmount: number;
  gstRate?: number;
}): {
  taxableAmount: number;
  gstRate: number;
  gstAmount: number;
  totalAmount: number;
} {
  const taxableMinor = Math.max(0, toMinorUnits(params.taxableAmount));
  const gstRate =
    typeof params.gstRate === 'number' && Number.isFinite(params.gstRate) && params.gstRate >= 0
      ? round2(params.gstRate)
      : 0;
  const gstMinor = Math.round((taxableMinor * gstRate) / 100);
  const totalMinor = taxableMinor + gstMinor;

  return {
    taxableAmount: fromMinorUnits(taxableMinor),
    gstRate,
    gstAmount: fromMinorUnits(gstMinor),
    totalAmount: fromMinorUnits(totalMinor),
  };
}
