import { describe, expect, it } from 'vitest';
import {
  calculateCompletionPercentage,
  calculateEngagementRate,
  calculateGrowthPercentage,
  calculateInvoiceBalance,
  calculateInvoiceTotals,
  calculateNetFollowerGrowth,
  calculatePendingDeliverables,
} from '../utils/calculations';

describe('USEROX FLOW Calculation Engine', () => {
  it('handles content completion and pending deliverables safely including zero targets', () => {
    expect(calculateCompletionPercentage(0, 0)).toBe(0);
    expect(calculateCompletionPercentage(5, 0)).toBe(0);
    expect(calculateCompletionPercentage(6, 12)).toBe(50);
    expect(calculateCompletionPercentage(1, 3)).toBe(33.33);
    expect(calculatePendingDeliverables(6, 12)).toBe(6);
    expect(calculatePendingDeliverables(15, 12)).toBe(0);
    expect(calculatePendingDeliverables(0, 0)).toBe(0);
  });

  it('calculates net follower growth without converting missing values to zero', () => {
    expect(calculateNetFollowerGrowth({})).toBeNull();
    expect(calculateNetFollowerGrowth({ followers: 1200 })).toBeNull();
    expect(calculateNetFollowerGrowth({ followersGained: 150, followersLost: 30 })).toBe(120);
    expect(calculateNetFollowerGrowth({ followers: 1000, previousFollowers: 1050 })).toBe(-50);
  });

  it('calculates growth percentage and returns null when previous is zero or missing', () => {
    expect(calculateGrowthPercentage(150, 0)).toBeNull();
    expect(calculateGrowthPercentage(150, null)).toBeNull();
    expect(calculateGrowthPercentage(undefined, 100)).toBeNull();
    expect(calculateGrowthPercentage(1250, 1000)).toBe(25);
    expect(calculateGrowthPercentage(900, 1000)).toBe(-10);
    expect(calculateGrowthPercentage(10000000, 5000000)).toBe(100);
  });

  it('calculates reach-based engagement rate consistently and safely', () => {
    expect(calculateEngagementRate({ likes: 100, reach: 0 })).toBeNull();
    expect(calculateEngagementRate({ likes: 100, reach: null })).toBeNull();
    expect(calculateEngagementRate({ reach: 1000 })).toBeNull();
    expect(
      calculateEngagementRate({ likes: 120, comments: 15, shares: 10, saves: 5, reach: 3000 })
    ).toBe(5);
  });

  it('computes decimal-safe GST and invoice totals without floating point drift', () => {
    const res1 = calculateInvoiceTotals({ taxableAmount: 19.99, gstRate: 18 });
    expect(res1.taxableAmount).toBe(19.99);
    expect(res1.gstAmount).toBe(3.6);
    expect(res1.totalAmount).toBe(23.59);

    const res2 = calculateInvoiceTotals({ taxableAmount: 25000, gstRate: 18 });
    expect(res2.gstAmount).toBe(4500);
    expect(res2.totalAmount).toBe(29500);
  });

  it('computes invoice outstanding balances, partial payments, and prevents negative balances', () => {
    const partial = calculateInvoiceBalance({
      totalAmount: 29500.55,
      payments: [{ amount: 10000.25 }, { amount: 5000.1 }],
    });
    expect(partial.paidAmount).toBe(15000.35);
    expect(partial.outstandingBalance).toBe(14500.2);
    expect(partial.derivedStatus).toBe('PARTIALLY_PAID');

    const settled = calculateInvoiceBalance({
      totalAmount: 29500,
      payments: [{ amount: 15000 }, { amount: 14500 }],
    });
    expect(settled.outstandingBalance).toBe(0);
    expect(settled.derivedStatus).toBe('PAID');

    const overpaid = calculateInvoiceBalance({
      totalAmount: 1000,
      payments: [{ amount: 1200 }],
    });
    expect(overpaid.outstandingBalance).toBe(0);
    expect(overpaid.derivedStatus).toBe('PAID');

    const unpaid = calculateInvoiceBalance({
      totalAmount: 5000,
      payments: [],
      currentStatus: 'OVERDUE',
    });
    expect(unpaid.outstandingBalance).toBe(5000);
    expect(unpaid.derivedStatus).toBe('OVERDUE');
  });
});
