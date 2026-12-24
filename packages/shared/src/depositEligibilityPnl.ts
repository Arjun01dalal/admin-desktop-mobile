/** Deposit eligibility PnL config — GET/POST /User/deposit-eligibility-config */

export type DepositEligibilityPnlConfig = {
  enabled: boolean;
  pnlThreshold: number;
  skipPnlForSattaMatkaPlayers: boolean;
  daysForSattaMatkaPlayers: number;
  daysForOtherUsers: number;
};

export const DEPOSIT_ELIGIBILITY_PNL_DEFAULT: DepositEligibilityPnlConfig = {
  enabled: false,
  pnlThreshold: 250_000,
  skipPnlForSattaMatkaPlayers: false,
  daysForSattaMatkaPlayers: 0,
  daysForOtherUsers: 60,
};

export const DEPOSIT_ELIGIBILITY_PNL_PRESETS = [
  { label: '2.5L', value: 250_000 },
  { label: '3L', value: 300_000 },
  { label: '5L', value: 500_000 },
] as const;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function num(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const n = Number(value.replace(/,/g, '').trim());
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function bool(value: unknown, fallback = false): boolean {
  if (typeof value === 'boolean') return value;
  const raw = String(value ?? '')
    .trim()
    .toLowerCase();
  if (raw === 'true' || raw === '1' || raw === 'yes') return true;
  if (raw === 'false' || raw === '0' || raw === 'no') return false;
  return fallback;
}

function toNonNegativeInt(value: unknown, fallback: number): number {
  const n = num(value);
  if (n == null || n < 0) return fallback;
  return Math.round(n);
}

function looksLikeConfig(obj: Record<string, unknown> | null): obj is Record<string, unknown> {
  if (!obj) return false;
  return (
    obj.pnlThreshold != null ||
    obj.enabled != null ||
    obj.daysForSattaMatkaPlayers != null ||
    obj.daysForOtherUsers != null
  );
}

function pickConfigObject(data: unknown): Record<string, unknown> | null {
  const root = asRecord(data);
  if (!root) return null;
  const fromValue = asRecord(root.value);
  if (looksLikeConfig(fromValue)) return fromValue;
  const fromData = asRecord(root.data);
  const fromDataValue = asRecord(fromData?.value);
  if (looksLikeConfig(fromDataValue)) return fromDataValue;
  if (looksLikeConfig(fromData)) return fromData;
  const fromPayload = asRecord(root.payload);
  const fromPayloadValue = asRecord(fromPayload?.value);
  if (looksLikeConfig(fromPayloadValue)) return fromPayloadValue;
  if (looksLikeConfig(fromPayload)) return fromPayload;
  if (looksLikeConfig(root)) return root;
  return fromValue || fromDataValue || fromPayloadValue || fromData || fromPayload || root;
}

/** Normalize API payloads into the deposit eligibility PnL config shape. */
export function parseDepositEligibilityPnlConfig(
  data: unknown,
): DepositEligibilityPnlConfig | null {
  const obj = pickConfigObject(data);
  if (!obj) return null;
  const threshold = num(obj.pnlThreshold ?? obj.threshold ?? obj.pnl);
  if (threshold == null) return null;
  const enabled = bool(obj.enabled ?? obj.isEnabled ?? obj.active, false);
  const skipPnlForSattaMatkaPlayers = bool(
    obj.skipPnlForSattaMatkaPlayers ??
      obj.skipPnlForSatta ??
      obj.skipSattaMatkaPlayers ??
      obj.skipSattaMatka,
    false,
  );
  return {
    enabled,
    pnlThreshold: Math.max(0, Math.round(threshold)),
    skipPnlForSattaMatkaPlayers,
    daysForSattaMatkaPlayers: toNonNegativeInt(
      obj.daysForSattaMatkaPlayers,
      DEPOSIT_ELIGIBILITY_PNL_DEFAULT.daysForSattaMatkaPlayers,
    ),
    daysForOtherUsers: toNonNegativeInt(
      obj.daysForOtherUsers,
      DEPOSIT_ELIGIBILITY_PNL_DEFAULT.daysForOtherUsers,
    ),
  };
}

/** POST body for /User/deposit-eligibility-config */
export function buildDepositEligibilityPnlPayload(
  config: DepositEligibilityPnlConfig,
): DepositEligibilityPnlConfig {
  return {
    enabled: Boolean(config.enabled),
    pnlThreshold: Math.max(0, Math.round(Number(config.pnlThreshold) || 0)),
    skipPnlForSattaMatkaPlayers: Boolean(config.skipPnlForSattaMatkaPlayers),
    daysForSattaMatkaPlayers: toNonNegativeInt(
      config.daysForSattaMatkaPlayers,
      DEPOSIT_ELIGIBILITY_PNL_DEFAULT.daysForSattaMatkaPlayers,
    ),
    daysForOtherUsers: toNonNegativeInt(
      config.daysForOtherUsers,
      DEPOSIT_ELIGIBILITY_PNL_DEFAULT.daysForOtherUsers,
    ),
  };
}

/** Indian-style amount label, e.g. ₹2,50,000 (2.5L). */
export function formatPnlThresholdLabel(value: number): string {
  const n = Math.max(0, Math.round(Number(value) || 0));
  const inr = n.toLocaleString('en-IN');
  if (n >= 100_000 && n % 100_000 === 0) {
    const lakhs = n / 100_000;
    const lakhLabel = Number.isInteger(lakhs) ? String(lakhs) : lakhs.toFixed(1);
    return `₹${inr} (${lakhLabel}L)`;
  }
  if (n >= 100_000) {
    const lakhs = (n / 100_000).toFixed(1).replace(/\.0$/, '');
    return `₹${inr} (${lakhs}L)`;
  }
  return `₹${inr}`;
}
