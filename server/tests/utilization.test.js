import { describe, expect, it } from 'vitest';
import {
  computeReductionPaise,
  computeUtilizationPercent,
  paiseToRupees,
  rupeesToPaise,
} from '../src/utils/money.js';
import {
  calculateUtilization,
  simulateUtilizationChange,
} from '../src/services/analysis/utilizationService.js';

describe('Monetary precision helpers (integer paise)', () => {
  it('converts rupee strings and decimals without floating-point drift', () => {
    expect(rupeesToPaise('1000.10')).toBe(100010);
    expect(rupeesToPaise('70,000.50')).toBe(7000050);
    expect(rupeesToPaise(0.1) + rupeesToPaise(0.2)).toBe(30); // classic 0.1 + 0.2 check
    expect(paiseToRupees(100010)).toBe(1000.1);
  });

  it('handles rounding safely with BigInt basis points', () => {
    expect(computeUtilizationPercent(100000, 300000)).toBe(33.33);
    expect(computeUtilizationPercent(200000, 300000)).toBe(66.67);
    expect(computeUtilizationPercent(0, 10000000)).toBe(0);
    expect(computeUtilizationPercent(7000000, 10000000)).toBe(70);
  });

  it('never divides by zero or treats missing limits as zero', () => {
    expect(computeUtilizationPercent(500000, 0)).toBeNull();
    expect(computeUtilizationPercent(500000, null)).toBeNull();
    expect(computeUtilizationPercent(500000, -100)).toBeNull();
  });

  it('calculates exact reduction needed to reach educational target', () => {
    expect(computeReductionPaise(7000000, 10000000, 30)).toBe(4000000); // ₹70k -> ₹30k = ₹40k
    expect(computeReductionPaise(2500000, 10000000, 30)).toBe(0);
  });
});

describe('Utilization service', () => {
  it('handles zero balance cleanly', () => {
    const res = calculateUtilization([
      {
        id: 1,
        account_type: 'credit_card',
        account_status: 'active',
        lender_name: 'Card A',
        credit_limit_paise: 10000000,
        outstanding_balance_paise: 0,
      },
    ]);
    expect(res.aggregateUtilizationPercent).toBe(0);
    expect(res.isPartial).toBe(false);
    expect(res.isOverLimit).toBe(false);
    expect(res.cards[0].aboveThreshold).toBe(false);
  });

  it('excludes zero/missing limits and labels aggregate as partial', () => {
    const res = calculateUtilization([
      {
        id: 1,
        account_type: 'credit_card',
        account_status: 'active',
        lender_name: 'Known Card',
        credit_limit_paise: 10000000,
        outstanding_balance_paise: 5000000,
      },
      {
        id: 2,
        account_type: 'credit_card',
        account_status: 'active',
        lender_name: 'Zero Limit Card',
        credit_limit_paise: 0,
        outstanding_balance_paise: 2000000,
      },
      {
        id: 3,
        account_type: 'credit_card',
        account_status: 'active',
        lender_name: 'Missing Limit Card',
        credit_limit_paise: null,
        outstanding_balance_paise: 1500000,
      },
    ]);
    expect(res.includedCardCount).toBe(1);
    expect(res.excludedCardCount).toBe(2);
    expect(res.isPartial).toBe(true);
    expect(res.aggregateUtilizationPercent).toBe(50);
  });

  it('flags over-limit accounts above 100%', () => {
    const res = calculateUtilization([
      {
        id: 1,
        account_type: 'credit_card',
        account_status: 'active',
        lender_name: 'Maxed Card',
        credit_limit_paise: 5000000,
        outstanding_balance_paise: 5750000,
      },
    ]);
    expect(res.cards[0].utilizationPercent).toBe(115);
    expect(res.cards[0].isOverLimit).toBe(true);
    expect(res.isOverLimit).toBe(true);
    expect(res.overLimitCardCount).toBe(1);
  });

  it('simulates multiple-card paydown accurately without score prediction claims', () => {
    const accounts = [
      {
        id: 10,
        account_type: 'credit_card',
        account_status: 'active',
        lender_name: 'Card 1',
        credit_limit_paise: 10000000,
        outstanding_balance_paise: 8000000,
      },
      {
        id: 20,
        account_type: 'credit_card',
        account_status: 'active',
        lender_name: 'Card 2',
        credit_limit_paise: 10000000,
        outstanding_balance_paise: 2000000,
      },
    ];
    const sim = simulateUtilizationChange(
      accounts,
      [{ accountId: 10, paymentPaise: 5000000 }],
      30
    );
    expect(sim.before.aggregateUtilizationPercent).toBe(50);
    expect(sim.after.aggregateUtilizationPercent).toBe(25);
    expect(sim.deltaPercent).toBe(-25);
    expect(sim.disclaimer).toMatch(/Does not predict or guarantee/i);
  });
});
