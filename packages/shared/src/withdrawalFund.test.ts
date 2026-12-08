import { describe, expect, it } from 'vitest';
import {
  bankMatchSummaryFromTypes,
  filterWithdrawalsByMatchStatus,
  formatWithdrawalFundHandledBy,
  isPayshakLikeGateway,
  matchReasonLabel,
  matchStatusOf,
  normalizeWithdrawalSheetRow,
  peopleFromWithdrawalFundMid,
  pickPayshakOrderId,
  rowsLookLikePayshak,
  statsOfWithdrawalFundMid,
  transformWithdrawData,
} from './withdrawalFund';

describe('transformWithdrawData', () => {
  const grouped = {
    bank: {
      Payshack: {
        MID1: {
          totalAmount: 500,
          count: 2,
          bankSheet: { matched: 1, unmatched: 1, latestUploadAt: '2026-01-15T10:00:00.000Z' },
          docs: [
            {
              amount: 300,
              matchStatus: 'matched',
              approved: { name: 'Alice' },
            },
            {
              amount: 200,
              matchStatus: 'unmatched',
              matchReason: 'NOT_IN_BANK_SHEET',
              action: { name: 'Bob' },
            },
          ],
        },
      },
    },
  };

  it('parses bankSheet, handledBy, and match counts (desktop nesting)', () => {
    const types = transformWithdrawData(grouped);
    expect(types).toHaveLength(1);
    const mid = types[0].providers[0].gatewayNames[0].mids[0];
    expect(mid.mid).toBe('MID1');
    expect(mid.matched).toBe(1);
    expect(mid.dbNotInSheet).toBe(1);
    expect(mid.bankSheet?.latestUploadAt).toContain('2026');
    expect(formatWithdrawalFundHandledBy(peopleFromWithdrawalFundMid(mid))).toBe(
      'Alice, Bob',
    );
  });

  it('flatMids option puts mids on provider (mobile)', () => {
    const types = transformWithdrawData(grouped, { flatMids: true });
    expect(types[0].providers[0].mids?.[0].mid).toBe('MID1');
    expect(types[0].providers[0].gatewayNames).toEqual([]);
  });

  it('bankMatchSummaryFromTypes aggregates bankSheet', () => {
    const types = transformWithdrawData(grouped);
    expect(bankMatchSummaryFromTypes(types)).toBe('Matched: 1 · Unmatched: 1');
  });
});

describe('statsOfWithdrawalFundMid', () => {
  it('prefers bankSheet over latestReport summary', () => {
    const stats = statsOfWithdrawalFundMid(
      {
        mid: 'M',
        totalAmount: 100,
        count: 2,
        matched: 0,
        dbNotInSheet: 0,
        sheetNotInDb: 9,
        bankSheet: { matched: 1, unmatched: 1 },
        handledBy: [],
        withdrawals: [],
        providerName: 'P',
      },
      {
        bothInSheetAndDbCount: 99,
        dbButNotInSheetCount: 98,
        sheetButNotInDbCount: 97,
      },
    );
    expect(stats.matched).toBe(1);
    expect(stats.dbNotInSheet).toBe(1);
    expect(stats.sheetNotInDb).toBe(0);
  });
});

describe('filterWithdrawalsByMatchStatus', () => {
  const docs = [
    { matchStatus: 'matched', amount: 1 },
    { matchStatus: 'unmatched', amount: 2 },
    { amount: 3 },
  ];

  it('filters matched / unmatched / all', () => {
    expect(filterWithdrawalsByMatchStatus(docs, 'matched')).toHaveLength(1);
    expect(filterWithdrawalsByMatchStatus(docs, 'unmatched')).toHaveLength(1);
    expect(filterWithdrawalsByMatchStatus(docs, 'all')).toHaveLength(3);
  });
});

describe('match labels', () => {
  it('maps reason codes', () => {
    expect(matchStatusOf({ matchStatus: 'Matched' })).toBe('matched');
    expect(matchReasonLabel({ matchReason: 'AMOUNT_DIFFERS' })).toContain('different amount');
  });
});

describe('Payshack sheet helpers', () => {
  it('detects payshack-like gateways', () => {
    expect(isPayshakLikeGateway('Pay Shack')).toBe(true);
    expect(isPayshakLikeGateway('PSK Payout')).toBe(true);
    expect(isPayshakLikeGateway('Axis')).toBe(false);
  });

  it('picks PSKPAYOUT order ids', () => {
    expect(pickPayshakOrderId('note PSKPAYOUTABC123456789 more')).toBe('PSKPAYOUTABC123456789');
    expect(pickPayshakOrderId('ORD123456789012')).toBe('ORD123456789012');
  });

  it('normalizeWithdrawalSheetRow maps aliases + Payshack orderId', () => {
    const row = normalizeWithdrawalSheetRow(
      {
        'Beneficiary Name': 'Ravi',
        Amt: '100',
        'Order Id': 'PSKPAYOUTXYZ12345678',
        UTR: 'UTR1',
      },
      'Payshack',
    );
    expect(row.Name).toBe('Ravi');
    expect(row.Amount).toBe('100');
    expect(row.orderId).toBe('PSKPAYOUTXYZ12345678');
  });

  it('rowsLookLikePayshak detects order id cells', () => {
    expect(rowsLookLikePayshak([{ note: 'PSKPAYOUTABCDEFGH1234' }])).toBe(true);
    expect(rowsLookLikePayshak([{ amount: '10' }])).toBe(false);
  });
});
