import { describe, expect, it } from 'vitest';
import { collectImpsRtnAmounts, dropImpsRtnMatchedRows } from './bankParsers';
import { compactShyamMatchName } from './nameUtils';

describe('IMPS-RTN helpers', () => {
  it('collects RTN amounts from Kotak text', () => {
    const text = 'IMPS-RTN FCM-ABC AMOUNT LIMIT EXCEEDED 1,250.00 CR something';
    expect(collectImpsRtnAmounts(text)).toContain(1250);
  });

  it('drops one payout per RTN amount', () => {
    const rows = [
      { Amount: 1250, Name: 'A' },
      { Amount: 500, Name: 'B' },
      { Amount: 1250, Name: 'C' },
    ];
    const kept = dropImpsRtnMatchedRows(rows, [1250]);
    expect(kept).toHaveLength(2);
    expect(kept.map((r) => r.Name)).toEqual(['B', 'C']);
  });
});

describe('compactShyamMatchName', () => {
  it('compacts spaced names and drops initials', () => {
    expect(compactShyamMatchName('VANTELA PEER BASHA')).toBe('vantelapeerbasha');
    expect(compactShyamMatchName('NARAYANAPPA H')).toBe('narayanappa');
  });
});
