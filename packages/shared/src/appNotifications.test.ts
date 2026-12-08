import { describe, expect, it } from 'vitest';
import {
  appNotifGatewayName,
  appNotifMid,
  appNotifStatusKind,
  appNotifTransactionStatus,
  appNotifUtr,
  buildGatewayBreakdownRows,
  isAppNotifSuccessStatus,
  parseAppNotificationsResponse,
  resolveSourceIconKind,
} from './appNotifications';

describe('appNotifStatusKind / isAppNotifSuccessStatus', () => {
  it('classifies success variants', () => {
    expect(appNotifStatusKind('Approved')).toBe('success');
    expect(appNotifStatusKind('SUCCESS')).toBe('success');
    expect(appNotifStatusKind('successful')).toBe('success');
    expect(isAppNotifSuccessStatus('approved-clr')).toBe(true);
  });

  it('classifies pending / failed / other', () => {
    expect(appNotifStatusKind('Pending')).toBe('pending');
    expect(appNotifStatusKind('Processing')).toBe('pending');
    expect(appNotifStatusKind('Rejected')).toBe('failed');
    expect(appNotifStatusKind('Failed')).toBe('failed');
    expect(appNotifStatusKind('Unknown')).toBe('other');
    expect(appNotifStatusKind('')).toBe('other');
  });
});

describe('field extractors', () => {
  it('reads gateway / mid / utr / status across key casings', () => {
    const row = {
      GatewayName: 'PayU',
      MID: 'MID-9',
      UTR: 'UTR123',
      TransactionStatus: 'Approved',
    };
    expect(appNotifGatewayName(row)).toBe('PayU');
    expect(appNotifMid(row)).toBe('MID-9');
    expect(appNotifUtr(row)).toBe('UTR123');
    expect(appNotifTransactionStatus(row)).toBe('Approved');
  });
});

describe('resolveSourceIconKind', () => {
  it('maps known sources', () => {
    expect(resolveSourceIconKind('GPay')).toBe('gpay');
    expect(resolveSourceIconKind('PhonePe')).toBe('phonepe');
    expect(resolveSourceIconKind('Something')).toBe('other');
  });
});

describe('parseAppNotificationsResponse', () => {
  it('unwraps payload and builds totals', () => {
    const parsed = parseAppNotificationsResponse({
      payload: {
        items: [{ _id: '1', notificationBody: 'Hi', source: 'GPay' }],
        gatewayWise: [{ gatewayName: 'PayU', count: 2, totalAmount: 100 }],
        total: 1,
        totalPages: 3,
      },
    });
    expect(parsed.items).toHaveLength(1);
    expect(parsed.gatewayWise[0]?.gatewayName).toBe('PayU');
    expect(parsed.total).toBe(1);
    expect(parsed.totalPages).toBe(3);
  });

  it('falls back safely on empty body', () => {
    const parsed = parseAppNotificationsResponse(null);
    expect(parsed.items).toEqual([]);
    expect(parsed.gatewayWise).toEqual([]);
    expect(parsed.totalPages).toBe(1);
  });
});

describe('buildGatewayBreakdownRows', () => {
  it('maps midWise nested rows', () => {
    const rows = buildGatewayBreakdownRows([
      {
        gatewayName: 'PayU',
        count: 3,
        totalAmount: '150',
        midWise: [{ mid: 'A1', count: 2, totalAmount: 100 }],
      },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.label).toBe('PayU');
    expect(rows[0]?.nested[0]?.label).toBe('A1');
    expect(rows[0]?.totalAmount).toBe(150);
  });
});
