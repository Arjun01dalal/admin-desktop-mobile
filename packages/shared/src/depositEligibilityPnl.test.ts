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
          daysForSattaMatkaPlayers: 7,
          daysForOtherUsers: 45,
        },
      }),
    ).toEqual({
      enabled: true,
      pnlThreshold: 250000,
      skipPnlForSattaMatkaPlayers: true,
      daysForSattaMatkaPlayers: 7,
      daysForOtherUsers: 45,
    });
  });

  it('parses already-unwrapped data objects', () => {
    expect(
      parseDepositEligibilityPnlConfig({
        enabled: false,
        pnlThreshold: '300000',
        skipPnlForSattaMatkaPlayers: false,
        daysForSattaMatkaPlayers: '0',
        daysForOtherUsers: '60',
      }),
    ).toEqual({
      enabled: false,
      pnlThreshold: 300000,
      skipPnlForSattaMatkaPlayers: false,
      daysForSattaMatkaPlayers: 0,
      daysForOtherUsers: 60,
    });
  });

  it('parses legacy nested value payloads and fills day defaults', () => {
    expect(
      parseDepositEligibilityPnlConfig({
        value: { enabled: true, pnlThreshold: 300000 },
      }),
    ).toEqual({
      enabled: true,
      pnlThreshold: 300000,
      skipPnlForSattaMatkaPlayers: false,
      daysForSattaMatkaPlayers: 0,
      daysForOtherUsers: 60,
    });
  });

  it('builds POST body as flat config', () => {
    expect(
      buildDepositEligibilityPnlPayload({
        enabled: true,
        pnlThreshold: 250000.6,
        skipPnlForSattaMatkaPlayers: true,
        daysForSattaMatkaPlayers: 3.4,
        daysForOtherUsers: 60,
      }),
    ).toEqual({
      enabled: true,
      pnlThreshold: 250001,
      skipPnlForSattaMatkaPlayers: true,
      daysForSattaMatkaPlayers: 3,
      daysForOtherUsers: 60,
    });
  });

  it('formats threshold labels', () => {
    expect(formatPnlThresholdLabel(250000)).toBe('₹2,50,000 (2.5L)');
    expect(formatPnlThresholdLabel(300000)).toBe('₹3,00,000 (3L)');
  });
});
