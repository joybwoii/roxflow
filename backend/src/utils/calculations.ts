/**
 * Canonical calculation utilities for USEROX FLOW.
 * All monetary arithmetic uses integer minor currency units (paise/cents)
 * to eliminate IEEE-754 floating-point drift.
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

/**
 * Content completion percentage: (postedItems / totalDeliverables) * 100
 * Safely handles zero or negative deliverables.
 */
export function calculateCompletionPercentage(
  postedItems: number,
  totalDeliverables: number
): number {
  if (!Number.isFinite(totalDeliverables) || totalDeliverables <= 0) return 0;
  if (!Number.isFinite(postedItems) || postedItems <= 0) return 0;
  return round2((postedItems / totalDeliverables) * 100);
}

/**
 * Pending content: max(0, totalDeliverables - postedItems)
 */
export function calculatePendingDeliverables(
  postedItems: number,
  totalDeliverables: number
): number {
  const total = Number.isFinite(totalDeliverables) ? Math.max(0, totalDeliverables) : 0;
  const posted = Number.isFinite(postedItems) ? Math.max(0, postedItems) : 0;
  return Math.max(0, total - posted);
}

/**
 * Net follower growth:
 * Prefers explicit (followersGained - followersLost) when both are provided,
 * otherwise falls back to (followers - previousFollowers) when both are provided.
 * Missing values remain null (never silently converted to 0).
 */
export function calculateNetFollowerGrowth(params: {
  followers?: number | null;
  previousFollowers?: number | null;
  followersGained?: number | null;
  followersLost?: number | null;
}): number | null {
  const { followers, previousFollowers, followersGained, followersLost } = params;
  if (
    typeof followersGained === 'number' &&
    Number.isFinite(followersGained) &&
    typeof followersLost === 'number' &&
    Number.isFinite(followersLost)
  ) {
    return followersGained - followersLost;
  }
  if (
    typeof followers === 'number' &&
    Number.isFinite(followers) &&
    typeof previousFollowers === 'number' &&
    Number.isFinite(previousFollowers)
  ) {
    return followers - previousFollowers;
  }
  return null;
}

/**
 * Follower / metric growth percentage:
 * ((current - previous) / previous) * 100
 * Returns null when previous is 0 or missing to avoid Infinity / NaN.
 */
export function calculateGrowthPercentage(
  current?: number | null,
  previous?: number | null
): number | null {
  if (
    typeof current !== 'number' ||
    !Number.isFinite(current) ||
    typeof previous !== 'number' ||
    !Number.isFinite(previous) ||
    previous <= 0
  ) {
    return null;
  }
  return round2(((current - previous) / previous) * 100);
}

/**
 * Reach-based Engagement Rate:
 * ((likes + comments + shares + saves) / reach) * 100
 * Returns null when reach is 0 or missing, or when all engagement inputs are missing.
 */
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

/**
 * Decimal-safe GST & Invoice Total calculation using integer minor units (paise).
 */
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

export type DerivedInvoiceStatus = 'PAID' | 'PENDING' | 'PARTIALLY_PAID' | 'OVERDUE';

/**
 * Decimal-safe invoice balance calculation:
 * Outstanding = Invoice Total - Payments Received
 * Prevents negative balances unless explicitly overridden for credit adjustments.
 */
export function calculateInvoiceBalance(params: {
  totalAmount: number;
  payments: Array<{ amount: number }>;
  dueDate?: Date | string;
  currentStatus?: DerivedInvoiceStatus;
  allowCreditBalance?: boolean;
}): {
  totalAmount: number;
  paidAmount: number;
  outstandingBalance: number;
  derivedStatus: DerivedInvoiceStatus;
} {
  const totalMinor = Math.max(0, toMinorUnits(params.totalAmount));
  const paidMinor = params.payments.reduce((sum, p) => {
    const amt = typeof p.amount === 'number' && Number.isFinite(p.amount) ? p.amount : 0;
    return sum + Math.max(0, toMinorUnits(amt));
  }, 0);

  const rawDiffMinor = totalMinor - paidMinor;
  const outstandingMinor = params.allowCreditBalance ? rawDiffMinor : Math.max(0, rawDiffMinor);

  let derivedStatus: DerivedInvoiceStatus = 'PENDING';
  if (totalMinor > 0 && paidMinor >= totalMinor) {
    derivedStatus = 'PAID';
  } else if (paidMinor > 0 && paidMinor < totalMinor) {
    derivedStatus = 'PARTIALLY_PAID';
  } else if (params.currentStatus === 'OVERDUE') {
    derivedStatus = 'OVERDUE';
  } else {
    derivedStatus = 'PENDING';
  }

  return {
    totalAmount: fromMinorUnits(totalMinor),
    paidAmount: fromMinorUnits(paidMinor),
    outstandingBalance: fromMinorUnits(outstandingMinor),
    derivedStatus,
  };
}
