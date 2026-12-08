import { describe, expect, it } from 'vitest';
import {
  buildConsentGetAllBody,
  extractConsentList,
  isConsentWithdrawalGet,
  pickConsentActorName,
  pickConsentMobile,
  pickConsentTxnId,
} from './withdrawalConsent';

describe('buildConsentGetAllBody', () => {
  it('omits withdrawalGet when all', () => {
    const body = buildConsentGetAllBody({
      startDate: '2026-11-30',
      endDate: '2026-11-30',
      userId: ' u1 ',
      transactionId: '',
      mid: '',
      gatewayName: '',
      withdrawalGet: '',
      pageNo: 1,
      itemsPerPage: 50,
    });
    expect(body.userId).toBe('u1');
    expect(body.withdrawalGet).toBeUndefined();
  });

  it('sets boolean withdrawalGet', () => {
    expect(
      buildConsentGetAllBody({
        startDate: '2026-11-30',
        endDate: '2026-11-30',
        userId: '',
        transactionId: '',
        mid: '',
        gatewayName: '',
        withdrawalGet: 'true',
        pageNo: 1,
        itemsPerPage: 20,
      }).withdrawalGet,
    ).toBe(true);
  });
});

describe('extractConsentList', () => {
  it('reads nested items + totalPages', () => {
    const parsed = extractConsentList({
      data: { items: [{ transactionId: 'T1' }], total: 3, itemsPerPage: 50, totalPages: 1 },
    });
    expect(parsed.items).toHaveLength(1);
    expect(parsed.total).toBe(3);
    expect(pickConsentTxnId(parsed.items[0])).toBe('T1');
  });
});

describe('pick helpers', () => {
  it('picks mobile and actor name', () => {
    expect(pickConsentMobile({ mobileNo: '999' })).toBe('999');
    expect(pickConsentMobile({ userMobile: '888' })).toBe('888');
    expect(pickConsentActorName({ name: 'Alice' })).toBe('Alice');
    expect(pickConsentActorName('Bob')).toBe('Bob');
  });
});

describe('isConsentWithdrawalGet', () => {
  it('normalizes bool / string / number', () => {
    expect(isConsentWithdrawalGet({ withdrawalGet: true })).toBe(true);
    expect(isConsentWithdrawalGet({ withdrawalGet: false })).toBe(false);
    expect(isConsentWithdrawalGet({ withdrawalGet: 'false' as unknown as boolean })).toBe(false);
    expect(isConsentWithdrawalGet({ withdrawalGet: 'true' as unknown as boolean })).toBe(true);
    expect(isConsentWithdrawalGet({})).toBe(false);
  });
});
