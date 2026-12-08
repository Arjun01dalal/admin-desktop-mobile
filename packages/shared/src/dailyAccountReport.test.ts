import { describe, expect, it } from 'vitest';
import {
  filterDarSubAdminOptions,
  formatDarSubAdminOptionTitle,
  idOf,
  listMidCharges,
  midChargeFromApiPayload,
  normalizeDaySheetItem,
  normalizeMid,
  normalizeMidCharge,
  normalizeMidLedger,
  parseChargePercentage,
  parseSubAdminOptions,
  parseSubAdminsFromByRole,
  planMidChargeSync,
} from './dailyAccountReport';

describe('parseSubAdminsFromByRole', () => {
  it('flattens byRole.subAdmins and skips blocked', () => {
    const options = parseSubAdminsFromByRole({
      byRole: [
        {
          roleName: 'Caller',
          subAdmins: [
            { _id: 'a1', name: 'Alice', empCode: '100' },
            { _id: 'a2', name: 'Blocked', block: true },
          ],
        },
        {
          roleName: 'Manager',
          subAdmins: [{ _id: 'a1', name: 'Alice Dup' }, { _id: 'b1', name: 'Bob' }],
        },
      ],
    });
    expect(options.map((o) => o.id).sort()).toEqual(['a1', 'b1']);
    expect(options.find((o) => o.id === 'a1')?.name).toBe('Alice');
  });
});

describe('parseSubAdminOptions', () => {
  it('reads payload.items', () => {
    const options = parseSubAdminOptions({
      payload: { items: [{ _id: 'x1', name: 'X', Block: false }] },
    });
    expect(options).toHaveLength(1);
    expect(options[0].id).toBe('x1');
  });

  it('reads users array envelopes', () => {
    const options = parseSubAdminOptions({
      users: [{ _id: 'u1', Name: 'Uma' }],
    });
    expect(options).toHaveLength(1);
    expect(options[0].name).toBe('Uma');
  });

  it('keeps realName / pseudoName for search', () => {
    const options = parseSubAdminOptions({
      items: [{ _id: 's1', realName: 'Riya Sharma', name: 'RiyaChat', empCode: '42' }],
    });
    expect(options[0].realName).toBe('Riya Sharma');
    expect(options[0].pseudoName).toBe('RiyaChat');
    expect(formatDarSubAdminOptionTitle(options[0])).toContain('Riya Sharma');
    expect(filterDarSubAdminOptions(options, 'riyaChat')).toHaveLength(1);
    expect(filterDarSubAdminOptions(options, '42')).toHaveLength(1);
    expect(filterDarSubAdminOptions(options, 'nope')).toHaveLength(0);
  });
});

describe('idOf', () => {
  it('unwraps nested {_id} / {id} objects', () => {
    expect(idOf({ _id: 'abc' })).toBe('abc');
    expect(idOf({ id: 'xyz' })).toBe('xyz');
    expect(idOf('plain')).toBe('plain');
  });
});

describe('normalizeMidCharge', () => {
  it('returns null for missing / non-object input', () => {
    expect(normalizeMidCharge(null)).toBeNull();
    expect(normalizeMidCharge(undefined)).toBeNull();
    expect(normalizeMidCharge('18')).toBeNull();
  });

  it('normalizes applicable / percentage / paymentStatus / paidOn', () => {
    const info = normalizeMidCharge({
      applicable: true,
      percentage: '18',
      paymentStatus: 'PAID',
      paidOn: '2026-11-28T00:00:00.000Z',
      effectiveFrom: '2026-11-01',
    });
    expect(info).toEqual({
      applicable: true,
      percentage: 18,
      paymentStatus: 'paid',
      paidOn: '2026-11-28T00:00:00.000Z',
      effectiveFrom: '2026-11-01',
    });
  });

  it('falls back to null percentage and empty paymentStatus when invalid', () => {
    const info = normalizeMidCharge({ applicable: false, paymentStatus: 'bogus' });
    expect(info?.percentage).toBeNull();
    expect(info?.paymentStatus).toBe('');
    expect(info?.paidOn).toBeNull();
  });
});

describe('planMidChargeSync', () => {
  it('skips unset charges on first create', () => {
    expect(
      planMidChargeSync({
        gst: { applicable: false, percentage: '' },
        commission: { applicable: false, percentage: '' },
      }),
    ).toEqual([]);
  });

  it('turns off a previously applicable charge', () => {
    expect(
      planMidChargeSync({
        gst: { applicable: false, percentage: '' },
        commission: { applicable: false, percentage: '' },
        previous: {
          gst: {
            applicable: true,
            percentage: 18,
            paymentStatus: 'pending',
            paidOn: null,
            effectiveFrom: '',
          },
          commission: null,
        },
      }),
    ).toEqual([{ kind: 'gst', applicable: false }]);
  });

  it('queues applicable percentages and rejects invalid input', () => {
    expect(
      planMidChargeSync({
        gst: { applicable: true, percentage: '18' },
        commission: { applicable: true, percentage: '2.5' },
      }),
    ).toEqual([
      { kind: 'gst', applicable: true, percentage: 18 },
      { kind: 'commission', applicable: true, percentage: 2.5 },
    ]);
    expect(() =>
      planMidChargeSync({
        gst: { applicable: true, percentage: '101' },
        commission: { applicable: false, percentage: '' },
      }),
    ).toThrow(/GST percentage/);
  });
});

describe('midChargeFromApiPayload', () => {
  it('reads nested charge envelopes', () => {
    expect(
      midChargeFromApiPayload({
        charge: { applicable: true, percentage: 18, paymentStatus: 'paid', paidOn: '2026-12-01' },
      }),
    ).toMatchObject({ applicable: true, percentage: 18, paymentStatus: 'paid', paidOn: '2026-12-01' });
  });
});

describe('parseChargePercentage', () => {
  it('accepts values within 0–100', () => {
    expect(parseChargePercentage('18')).toBe(18);
    expect(parseChargePercentage('0')).toBe(0);
    expect(parseChargePercentage('100')).toBe(100);
    expect(parseChargePercentage('2.5')).toBe(2.5);
  });

  it('rejects out-of-range or non-numeric values', () => {
    expect(parseChargePercentage('-1')).toBeUndefined();
    expect(parseChargePercentage('101')).toBeUndefined();
    expect(parseChargePercentage('abc')).toBeUndefined();
  });

  it('treats an empty string as 0 (Number("") is finite)', () => {
    // Matches admin parity: callers gate on `slice.applicable` before calling this.
    expect(parseChargePercentage('')).toBe(0);
  });
});

describe('normalizeMid charges', () => {
  it('attaches gst / commission from the raw mid document', () => {
    const mid = normalizeMid({
      _id: 'm1',
      mid: 'MID-1',
      gst: { applicable: true, percentage: 18, paymentStatus: 'pending' },
      commission: null,
    });
    expect(mid.gst).toEqual({
      applicable: true,
      percentage: 18,
      paymentStatus: 'pending',
      paidOn: null,
      effectiveFrom: '',
    });
    expect(mid.commission).toBeNull();
  });
});

describe('normalizeDaySheetItem charges', () => {
  it('prefers row-level charges, falling back to the embedded mid object', () => {
    const fromRow = normalizeDaySheetItem({
      midId: 'm1',
      mid: 'MID-1',
      gst: { applicable: true, percentage: 18 },
    });
    expect(fromRow.gst?.applicable).toBe(true);

    const fromMidObj = normalizeDaySheetItem({
      mid: { mid: 'MID-2', _id: 'm2', commission: { applicable: true, percentage: 2.5 } },
    });
    expect(fromMidObj.commission?.percentage).toBe(2.5);
    expect(fromMidObj.gst).toBeNull();
  });
});

describe('listMidCharges', () => {
  it('maps history rows and filters out entries without an id', () => {
    const items = listMidCharges({
      items: [
        {
          _id: 'c1',
          midId: 'm1',
          kind: 'GST',
          applicable: true,
          percentage: 18,
          paymentStatus: 'Paid',
          createdOn: '2026-11-28',
        },
        { kind: 'commission' },
      ],
    });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ _id: 'c1', kind: 'gst', paymentStatus: 'paid', percentage: 18 });
  });
});

describe('normalizeMidLedger', () => {
  it('partitions withdrawals and entries', () => {
    const ledger = normalizeMidLedger({
      midId: 'm1',
      mid: 'MID-1',
      date: '2026-11-28',
      status: 'balanced',
      opening: { amount: 1000, time: '2026-11-28T04:00:00.000Z' },
      expectedClosing: 700,
      enteredClosing: 700,
      difference: 0,
      closing: 700,
      lines: [
        {
          type: 'withdrawal',
          direction: 'debit',
          amount: 200,
        },
        {
          type: 'entry',
          direction: 'debit',
          amount: 100,
          entryId: 'e1',
        },
      ],
      totals: {
        withdrawals: { count: 1, amount: 200 },
        entries: { count: 1, amount: 100 },
        debits: 300,
      },
    });
    expect(ledger.midId).toBe('m1');
    expect(ledger.withdrawals).toHaveLength(1);
    expect(ledger.entries).toHaveLength(1);
    expect(ledger.totals.debits).toBe(300);
  });
});
