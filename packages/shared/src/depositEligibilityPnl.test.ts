import { describe, expect, it } from 'vitest';
import {
  buildDepositEligibilityPnlPayload,
  formatPnlThresholdLabel,
  parseDepositEligibilityPnlConfig,
} from './depositEligibilityPnl';

describe('depositEligibilityPnl', () => {
  it('parses User/deposit-eligibility-config data payloads', () => {
    expect(
      parseDepositEligibilityPnlConfig({
        success: true,
        data: {
          enabled: true,
          pnlThreshold: 250000,
          skipPnlForSattaMatkaPlayers: true,
        },
      }),
    ).toEqual({
      enabled: true,
      pnlThreshold: 250000,
      skipPnlForSattaMatkaPlayers: true,
    });
  });

  it('parses already-unwrapped data objects', () => {
    expect(
      parseDepositEligibilityPnlConfig({
        enabled: false,
        pnlThreshold: '300000',
        skipPnlForSattaMatkaPlayers: false,
      }),
    ).toEqual({
      enabled: false,
      pnlThreshold: 300000,
      skipPnlForSattaMatkaPlayers: false,
    });
  });

  it('parses legacy nested value payloads', () => {
    expect(
      parseDepositEligibilityPnlConfig({
        value: { enabled: true, pnlThreshold: 300000 },
      }),
    ).toEqual({
      enabled: true,
      pnlThreshold: 300000,
      skipPnlForSattaMatkaPlayers: false,
    });
  });

  it('builds PUT body as flat config', () => {
    expect(
      buildDepositEligibilityPnlPayload({
        enabled: true,
        pnlThreshold: 250000.6,
        skipPnlForSattaMatkaPlayers: true,
      }),
    ).toEqual({
      enabled: true,
      pnlThreshold: 250001,
      skipPnlForSattaMatkaPlayers: true,
    });
  });

  it('formats threshold labels', () => {
    expect(formatPnlThresholdLabel(250000)).toBe('₹2,50,000 (2.5L)');
    expect(formatPnlThresholdLabel(300000)).toBe('₹3,00,000 (3L)');
  });
});
