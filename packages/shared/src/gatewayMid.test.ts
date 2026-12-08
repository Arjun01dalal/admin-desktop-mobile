import { describe, expect, it } from 'vitest';
import {
  buildGatewayMidSavePayload,
  buildGatewayMidSkipPayload,
  buildGatewayMidStatusPayload,
  gatewayMidActivateBlockedMessage,
  gatewayMidGroupRunLabel,
  mergeTypesWithSettings,
  normalizeGatewayMid,
  parseGatewayUpisResponse,
  parseTypeActionResponse,
  parseTypeSettings,
  readStartedFlag,
  setTypeSettingStarted,
  supportsGatewayMidSkip,
} from './gatewayMid';

describe('normalizeGatewayMid', () => {
  it('trims and lowercases', () => {
    expect(normalizeGatewayMid('  ABC-Mid  ')).toBe('abc-mid');
  });
});

describe('readStartedFlag', () => {
  it('reads booleans and status tokens', () => {
    expect(readStartedFlag(true)).toBe(true);
    expect(readStartedFlag('stopped')).toBe(false);
    expect(readStartedFlag('running')).toBe(true);
    expect(readStartedFlag('start')).toBe(true);
    expect(readStartedFlag({ started: true })).toBe(true);
    expect(readStartedFlag({ rotationStopped: true })).toBe(false);
    expect(readStartedFlag({ rotationStopped: false })).toBe(true);
  });
});

describe('parseTypeSettings', () => {
  it('parses array and map shapes with started', () => {
    expect(parseTypeSettings([{ type: 'whatsapp', started: true }])).toEqual([
      { type: 'whatsapp', started: true },
    ]);
    expect(parseTypeSettings({ telegram: false, 'upi-payment': 'running' })).toEqual([
      { type: 'telegram', started: false },
      { type: 'upi-payment', started: true },
    ]);
  });
});

describe('mergeTypesWithSettings', () => {
  it('merges types list with settings map', () => {
    expect(
      mergeTypesWithSettings(['whatsapp', 'telegram'], [{ type: 'whatsapp', started: true }]),
    ).toEqual([
      { type: 'whatsapp', started: true },
      { type: 'telegram', started: false },
    ]);
  });
});

describe('parseGatewayUpisResponse', () => {
  it('returns merged typeSettings and inherits gateway.started', () => {
    const parsed = parseGatewayUpisResponse({
      gateways: [
        {
          name: 'g1',
          started: true,
          upis: [{ _id: 'u1', mid: 'M1', type: 'whatsapp' }],
        },
      ],
      types: ['whatsapp', 'telegram'],
      typeSettings: { whatsapp: { started: true } },
    });
    expect(parsed.typeSettings).toEqual([
      { type: 'whatsapp', started: true },
      { type: 'telegram', started: false },
    ]);
    expect(parsed.types).toEqual(['whatsapp', 'telegram']);
    expect(parsed.rows).toHaveLength(1);
    expect(parsed.rows[0]?.started).toBe(true);
    expect(parsed.rows[0]?.mid).toBe('M1');
  });
});

describe('setTypeSettingStarted', () => {
  it('updates or inserts type setting', () => {
    expect(setTypeSettingStarted([{ type: 'a', started: false }], 'a', true)).toEqual([
      { type: 'a', started: true },
    ]);
    expect(setTypeSettingStarted([], 'b', true)).toEqual([{ type: 'b', started: true }]);
  });
});

describe('gatewayMidActivateBlockedMessage', () => {
  it('blocks activate when type is stopped', () => {
    expect(
      gatewayMidActivateBlockedMessage({ type: 'whatsapp' }, [
        { type: 'whatsapp', started: false },
      ]),
    ).toMatch(/not started/i);
    expect(
      gatewayMidActivateBlockedMessage({ type: 'whatsapp' }, [
        { type: 'whatsapp', started: true },
      ]),
    ).toBeNull();
  });
});

describe('supportsGatewayMidSkip', () => {
  it('allows whatsapp, telegram, upi-payment only', () => {
    expect(supportsGatewayMidSkip('whatsapp')).toBe(true);
    expect(supportsGatewayMidSkip('Telegram')).toBe(true);
    expect(supportsGatewayMidSkip('upi-payment')).toBe(true);
    expect(supportsGatewayMidSkip('other')).toBe(false);
  });
});

describe('buildGatewayMid payloads', () => {
  it('normalizes mid on save and includes type on status', () => {
    const save = buildGatewayMidSavePayload(
      {
        name: 'g1',
        mid: '  MID-A  ',
        upiId: 'u@ok',
        maxDepositAllowed: '100',
        position: '1',
        type: 'whatsapp',
        whatsappNumber: '9876543210',
      },
      {},
    );
    expect(save.mid).toBe('mid-a');
    expect(save.midName).toBe('mid-a');
    expect((save as { started?: boolean }).started).toBeUndefined();

    const status = buildGatewayMidStatusPayload(
      {
        _id: 'id1',
        name: 'g1',
        mid: 'mid-a',
        upiId: 'u@ok',
        maxDepositAllowed: 100,
        position: 1,
        isCurrentlyActive: false,
        type: 'whatsapp',
      },
      true,
    );
    expect(status.type).toBe('whatsapp');
    expect(status.isCurrentlyActive).toBe(true);
  });

  it('builds skip payload with name, id, skip', () => {
    expect(
      buildGatewayMidSkipPayload(
        {
          _id: 'upi-1',
          name: 'gateway-name',
          mid: 'm1',
          upiId: 'u@ok',
          maxDepositAllowed: 1,
          position: 1,
          isCurrentlyActive: true,
          type: 'whatsapp',
        },
        true,
      ),
    ).toEqual({ name: 'gateway-name', id: 'upi-1', skip: true });
  });
});

describe('parseGatewayUpisResponse skip', () => {
  it('reads skip from upi items', () => {
    const parsed = parseGatewayUpisResponse({
      gateways: [
        {
          name: 'g1',
          upis: [{ _id: 'u1', mid: 'M1', type: 'telegram', skip: true }],
        },
      ],
    });
    expect(parsed.rows[0]?.skip).toBe(true);
  });
});

describe('parseTypeActionResponse', () => {
  it('parses success and plain failure', () => {
    expect(parseTypeActionResponse({ type: 'whatsapp', started: true })).toEqual({
      ok: true,
      type: 'whatsapp',
      started: true,
    });
    expect(parseTypeActionResponse({ success: false, message: 'No gateway' })).toEqual({
      ok: false,
      message: 'No gateway',
    });
  });
});

describe('gatewayMidGroupRunLabel', () => {
  it('returns Running / Stopped from row.started', () => {
    expect(gatewayMidGroupRunLabel([{ started: true } as never])).toBe('Running');
    expect(gatewayMidGroupRunLabel([{ started: false } as never])).toBe('Stopped');
    expect(gatewayMidGroupRunLabel([{} as never])).toBe('');
  });
});
