import { describe, expect, it } from 'vitest';
import {
  buildDepositEligibilityPnlPayload,
  formatPnlThresholdLabel,
  parseDepositEligibilityPnlConfig,
} from './depositEligibilityPnl';

describe('depositEligibilityPnl', () => {
  it('parses nested value payloads', () => {
    expect(
      parseDepositEligibilityPnlConfig({
        value: { enabled: true, pnlThreshold: 300000 },
      }),
    ).toEqual({ enabled: true, pnlThreshold: 300000 });
  });

  it('parses wrapped data.value payloads', () => {
    expect(
      parseDepositEligibilityPnlConfig({
        data: { value: { enabled: false, pnlThreshold: '250000' } },
      }),
    ).toEqual({ enabled: false, pnlThreshold: 250000 });
  });

  it('builds PUT body', () => {
    expect(buildDepositEligibilityPnlPayload({ enabled: true, pnlThreshold: 250000.6 })).toEqual({
      value: { enabled: true, pnlThreshold: 250001 },
    });
  });

  it('formats threshold labels', () => {
    expect(formatPnlThresholdLabel(250000)).toBe('₹2,50,000 (2.5L)');
    expect(formatPnlThresholdLabel(300000)).toBe('₹3,00,000 (3L)');
  });
});
