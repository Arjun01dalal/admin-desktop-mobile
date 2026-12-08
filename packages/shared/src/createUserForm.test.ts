import { describe, expect, it } from 'vitest';
import {
  EMPTY_CREATE_USER_FORM,
  buildCreateUserPayload,
  createUserRequiresOtp,
} from './createUserForm';

describe('createUserRequiresOtp', () => {
  it('requires OTP for live normal users', () => {
    expect(createUserRequiresOtp('user', false, false)).toBe(true);
  });

  it('skips OTP for testing / master / admin', () => {
    expect(createUserRequiresOtp('user', false, true)).toBe(false);
    expect(createUserRequiresOtp('user', true, false)).toBe(false);
    expect(createUserRequiresOtp('admin', false, false)).toBe(false);
  });
});

describe('buildCreateUserPayload', () => {
  it('includes isTesting only when true', () => {
    const live = buildCreateUserPayload(
      { ...EMPTY_CREATE_USER_FORM, name: 'A', mobile: '9999999999', password: 'secret1', clientName: 'App', state: 'Goa', city: 'Panaji', isTesting: false },
      'user',
    );
    expect(live.isTesting).toBeUndefined();

    const testing = buildCreateUserPayload(
      { ...EMPTY_CREATE_USER_FORM, name: 'A', mobile: '9999999999', password: 'secret1', clientName: 'App', state: 'Goa', city: 'Panaji', isTesting: true },
      'user',
    );
    expect(testing.isTesting).toBe(true);
  });
});
