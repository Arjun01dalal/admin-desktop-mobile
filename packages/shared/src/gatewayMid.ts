/**
 * Set Gateway Mid — shared types & parsers (admin-panel-domains WhatsappMid / Gateway Mid).
 * Used by desktop + mobile. Parity with admin commits 6c7ecd1 + d256817.
 */

export const GATEWAY_MID_POSITION_LIMIT = 15;

export const WHATSAPP_UP_RAJ_NAME = 'whatsapp-UP-RAJ';
export const WHATSAPP_UP_RAJ_NUMBER = '+918040265069';

export type GatewayMidFormField =
  | 'name'
  | 'mid'
  | 'upiId'
  | 'maxDepositAllowed'
  | 'position'
  | 'type'
  | 'whatsappNumber';

/** Types that support per-UPI "Skip" (`update-gateway-upi-skip`). */
export const GATEWAY_MID_SKIP_TYPES = ['whatsapp', 'telegram', 'upi-payment'] as const;
export type GatewayMidSkipType = (typeof GATEWAY_MID_SKIP_TYPES)[number];

export const supportsGatewayMidSkip = (type: unknown): boolean => {
  const key = String(type || '')
    .trim()
    .toLowerCase();
  return (GATEWAY_MID_SKIP_TYPES as readonly string[]).includes(key);
};

export type GatewayMidRow = {
  _id?: string;
  id?: string;
  name: string;
  mid: string;
  midName?: string;
  upiId: string;
  maxDepositAllowed: number;
  position: number;
  isCurrentlyActive: boolean;
  /** Gateway/type running flag from get-all-gateway-upis (server-owned). */
  started?: boolean;
  /** Per-UPI skip flag (whatsapp / telegram / upi-payment). */
  skip?: boolean;
  type?: string;
  whatsappNumber?: string;
};

export type GatewayMidFormState = {
  name: string;
  mid: string;
  upiId: string;
  maxDepositAllowed: string;
  position: string;
  type: string;
  whatsappNumber: string;
};

export type GatewayMidFormErrors = Partial<Record<GatewayMidFormField, string>>;

export const EMPTY_GATEWAY_MID_FORM: GatewayMidFormState = {
  name: '',
  mid: '',
  upiId: '',
  maxDepositAllowed: '',
  position: '',
  type: '',
  whatsappNumber: '',
};

export const GATEWAY_MID_FIELD_LABELS: Record<GatewayMidFormField, string> = {
  name: 'Enter Name',
  mid: 'Enter MID',
  upiId: 'Enter UPI Id',
  maxDepositAllowed: 'Enter Max Deposit Allowed',
  position: 'Enter Position',
  type: 'Select Type',
  whatsappNumber: 'Enter WhatsApp Number',
};

export const getGatewayMidRowId = (item: Pick<GatewayMidRow, '_id' | 'id'>) =>
  String(item._id || item.id || '').trim();

export const dedupeStrings = (values: Array<string | undefined | null>) =>
  Array.from(new Set(values.filter((value): value is string => !!value?.trim()).map((v) => v.trim())));

export const isWhatsappType = (type: string) =>
  String(type || '')
    .trim()
    .toLowerCase() === 'whatsapp';

export const isWhatsappUpRajName = (name: string) =>
  String(name || '')
    .trim()
    .toLowerCase() === WHATSAPP_UP_RAJ_NAME.toLowerCase();

export const stripWhatsappCountryCode = (value: string) => {
  const raw = String(value || '')
    .trim()
    .replace(/[\s-]/g, '');
  if (raw.startsWith('+91')) return raw.slice(3);
  if (/^91\d{10}$/.test(raw)) return raw.slice(2);
  return raw.replace(/\D/g, '');
};

/** UP Raj → prefer entered value (keep +91 if present); empty falls back to fixed no.
 *  Other whatsapp → 91… */
export const formatWhatsappNumberForSave = (name: string, number: string) => {
  const trimmed = String(number || '').trim();
  if (isWhatsappUpRajName(name)) {
    if (!trimmed) return WHATSAPP_UP_RAJ_NUMBER;
    if (trimmed.startsWith('+')) return trimmed;
    const digits = stripWhatsappCountryCode(trimmed);
    return digits ? `+91${digits}` : WHATSAPP_UP_RAJ_NUMBER;
  }
  const digits = stripWhatsappCountryCode(trimmed);
  if (!digits) return '';
  return `91${digits}`;
};

export const formatGatewayTypeLabel = (type: string) => {
  const key = String(type || '').trim();
  if (!key) return '';
  if (key === 'upi-payment') return 'UPI Payment';
  if (key === 'intent-pay') return 'Intent Pay';
  if (key === 'whatsapp') return 'WhatsApp';
  if (key === 'telegram') return 'Telegram';
  if (key === 'gateway') return 'Gateway';
  return key
    .split(/[-_]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
};

/** Trim + lowercase before saving / sending MID values (admin d256817). */
export const normalizeGatewayMid = (mid: unknown): string =>
  String(mid ?? '')
    .trim()
    .toLowerCase();

const readSkipFlag = (item: Record<string, unknown>): boolean | undefined => {
  if (typeof item.skip === 'boolean') return item.skip;
  if (typeof item.isSkip === 'boolean') return item.isSkip;
  if (typeof item.upiSkip === 'boolean') return item.upiSkip;
  if (typeof item.skipUpi === 'boolean') return item.skipUpi;
  return undefined;
};

const toGatewayMidRow = (item: Record<string, unknown>, groupName?: string): GatewayMidRow => ({
  ...item,
  name: String(groupName || item?.name || ''),
  mid: String(item?.mid || ''),
  midName: String(item?.midName || item?.mid || ''),
  upiId: String(item?.upiId || ''),
  maxDepositAllowed: Number(item?.maxDepositAllowed) || 0,
  position: Number(item?.position) || 0,
  isCurrentlyActive: Boolean(item?.isCurrentlyActive),
  started: typeof item?.started === 'boolean' ? item.started : undefined,
  skip: readSkipFlag(item),
  type: String(item?.type || item?.gatewayType || ''),
  whatsappNumber: String(
    item?.whatsappNumber || item?.whatsapp_number || item?.whatsAppNumber || '',
  ),
});

const flattenGatewayUpis = (list: unknown[]): GatewayMidRow[] =>
  list.flatMap((raw) => {
    if (!raw || typeof raw !== 'object') return [];
    const item = raw as Record<string, unknown>;
    if (Array.isArray(item.upis)) {
      const groupType = String(item.type || item.gatewayType || '');
      const gatewayStarted = typeof item.started === 'boolean' ? item.started : undefined;
      return item.upis.map((upi) => {
        const row = upi && typeof upi === 'object' ? (upi as Record<string, unknown>) : {};
        return toGatewayMidRow(
          {
            ...row,
            type: row.type || row.gatewayType || groupType,
            // Prefer gateway.started (type running flag for this gateway row)
            started: typeof row.started === 'boolean' ? row.started : gatewayStarted,
          },
          String(item.name || ''),
        );
      });
    }
    return [toGatewayMidRow(item)];
  });

/** Unwrap decrypted secureApi body → object or array root. */
const unwrapRoot = (body: unknown): unknown => {
  if (Array.isArray(body)) return body;
  if (!body || typeof body !== 'object') return {};
  const obj = body as Record<string, unknown>;
  // Plain unencrypted failure body
  if (typeof obj.success === 'boolean' && obj.data == null && obj.payload == null) {
    return obj;
  }
  const nested = obj.payload ?? obj.data;
  if (Array.isArray(nested) || (nested && typeof nested === 'object')) return nested;
  return obj;
};

export type GatewayMidTypeSetting = {
  type: string;
  /** true = type is running (from typeSettings[type].started) */
  started: boolean;
};

/** Read started flag — true means running (admin 6c7ecd1). */
export function readStartedFlag(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') {
    const key = value.trim().toLowerCase();
    if (
      ['true', '1', 'start', 'started', 'running', 'on', 'active', 'enabled'].includes(key)
    ) {
      return true;
    }
    return false;
  }
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (typeof obj.started === 'boolean') return obj.started;
    if (typeof obj.isActive === 'boolean') return obj.isActive;
    if (typeof obj.running === 'boolean') return obj.running;
    if (typeof obj.enabled === 'boolean') return obj.enabled;
    if (typeof obj.isStopped === 'boolean') return !obj.isStopped;
    if (typeof obj.stopped === 'boolean') return !obj.stopped;
    // Legacy: rotationStopped meant type was NOT running
    if (typeof obj.rotationStopped === 'boolean') return !obj.rotationStopped;
  }
  return false;
}

/** @deprecated Prefer readStartedFlag — kept for older call sites. */
export const readTypeActiveFlag = readStartedFlag;

/** Parse typeSettings map/array — prefers { started: boolean }. */
export function parseTypeSettings(raw: unknown): GatewayMidTypeSetting[] {
  if (!raw) return [];

  if (Array.isArray(raw)) {
    const out: GatewayMidTypeSetting[] = [];
    for (const item of raw) {
      if (typeof item === 'string') {
        const type = item.trim();
        if (type) out.push({ type, started: false });
        continue;
      }
      if (!item || typeof item !== 'object') continue;
      const row = item as Record<string, unknown>;
      const type = String(row.type || row.name || row.key || '').trim();
      if (!type) continue;
      out.push({ type, started: readStartedFlag(item) });
    }
    return out;
  }

  if (typeof raw === 'object') {
    return Object.entries(raw as Record<string, unknown>)
      .map(([type, value]) => {
        const key = String(type || '').trim();
        if (!key) return null;
        return { type: key, started: readStartedFlag(value) };
      })
      .filter((item): item is GatewayMidTypeSetting => !!item);
  }

  return [];
}

/**
 * Merge `types[]` with `typeSettings` so every known type has a started flag.
 * Source of truth for running state: typeSettings[type].started
 */
export function mergeTypesWithSettings(
  types: string[],
  settings: GatewayMidTypeSetting[],
): GatewayMidTypeSetting[] {
  const byType = new Map(settings.map((item) => [item.type, item.started]));
  const ordered = types.map((type) => ({
    type,
    started: byType.has(type) ? !!byType.get(type) : false,
  }));
  for (const item of settings) {
    if (!types.includes(item.type)) ordered.push(item);
  }
  return ordered;
}

/** Optimistic flip for one type's Running/Stopped control. */
export function setTypeSettingStarted(
  list: GatewayMidTypeSetting[],
  type: string,
  started: boolean,
): GatewayMidTypeSetting[] {
  const typeKey = String(type || '').trim();
  if (!typeKey) return list;
  let found = false;
  const next = list.map((item) => {
    if (item.type !== typeKey) return item;
    found = true;
    return { ...item, started };
  });
  return found ? next : [...next, { type: typeKey, started }];
}

/** @deprecated Prefer setTypeSettingStarted. */
export function setTypeSettingActive(
  list: GatewayMidTypeSetting[],
  type: string,
  isActive: boolean,
): GatewayMidTypeSetting[] {
  return setTypeSettingStarted(list, type, isActive);
}

/**
 * Block activate when the UPI's type is stopped (admin + server enforce).
 * Returns an error message, or null when activation is allowed.
 */
export function gatewayMidActivateBlockedMessage(
  row: Pick<GatewayMidRow, 'type'>,
  typeSettings: GatewayMidTypeSetting[],
): string | null {
  const typeKey = String(row.type || '').trim();
  if (!typeKey) return null;
  const typeSetting = typeSettings.find((item) => item.type === typeKey);
  if (typeSetting && !typeSetting.started) {
    const label = formatGatewayTypeLabel(typeKey) || typeKey;
    return `Type ${label} is not started. Start it before activating a UPI.`;
  }
  return null;
}

export function getGatewayMidApiErrorMessage(payload: unknown, fallback: string): string {
  if (!payload) return fallback;
  if (typeof payload === 'string') return payload;
  if (typeof payload !== 'object') return fallback;
  const obj = payload as Record<string, unknown>;
  const nested =
    obj.payload && typeof obj.payload === 'object'
      ? (obj.payload as Record<string, unknown>)
      : null;
  return String(obj.message || nested?.message || obj.error || fallback);
}

/**
 * start/stop-gateway-upi-type success → { type, started }
 * failure → { success: false, message }
 */
export function parseTypeActionResponse(
  body: unknown,
): { ok: true; type: string; started: boolean } | { ok: false; message: string } {
  if (body && typeof body === 'object' && (body as Record<string, unknown>).success === false) {
    return {
      ok: false,
      message: getGatewayMidApiErrorMessage(body, 'Request failed'),
    };
  }

  const root = unwrapRoot(body);
  if (root && typeof root === 'object' && !Array.isArray(root)) {
    const obj = root as Record<string, unknown>;
    if (obj.success === false) {
      return {
        ok: false,
        message: getGatewayMidApiErrorMessage(root, 'Request failed'),
      };
    }
    const type = String(obj.type || '').trim();
    if (!type) {
      return { ok: false, message: 'Invalid start/stop response' };
    }
    const started = typeof obj.started === 'boolean' ? obj.started : readStartedFlag(root);
    return { ok: true, type, started };
  }

  return { ok: false, message: 'Invalid start/stop response' };
}

/**
 * get-all-gateway-upis → { gateways, types, typeSettings }
 * Thin fallback: root array treated as gateways.
 */
export const parseGatewayUpisResponse = (
  body: unknown,
): { rows: GatewayMidRow[]; types: string[]; typeSettings: GatewayMidTypeSetting[] } => {
  const root = unwrapRoot(body);
  const rootObj =
    root && typeof root === 'object' && !Array.isArray(root)
      ? (root as Record<string, unknown>)
      : null;
  const gateways = Array.isArray(rootObj?.gateways)
    ? (rootObj!.gateways as unknown[])
    : Array.isArray(root)
      ? root
      : [];
  const rows = flattenGatewayUpis(gateways);
  const rawTypes = Array.isArray(root) ? undefined : rootObj?.types;
  const types = Array.isArray(rawTypes)
    ? dedupeStrings(rawTypes.map((t) => String(t ?? '').trim()))
    : [];

  // typeSettings may live on payload root or decrypt wrapper
  const bodyObj = body && typeof body === 'object' ? (body as Record<string, unknown>) : null;
  const nestedPayload =
    bodyObj?.payload && typeof bodyObj.payload === 'object' && !Array.isArray(bodyObj.payload)
      ? (bodyObj.payload as Record<string, unknown>)
      : null;
  const typeSettingsRaw =
    (rootObj && !Array.isArray(root) ? rootObj.typeSettings : undefined) ??
    (bodyObj && !Array.isArray(body) ? bodyObj.typeSettings : undefined) ??
    nestedPayload?.typeSettings;

  const parsedSettings = parseTypeSettings(typeSettingsRaw);
  const resolvedTypes = types.length
    ? types
    : dedupeStrings([...rows.map((row) => row.type), ...parsedSettings.map((item) => item.type)]);

  return {
    rows,
    types: resolvedTypes,
    typeSettings: mergeTypesWithSettings(resolvedTypes, parsedSettings),
  };
};

export const parseGatewayNameOptions = (body: unknown): string[] => {
  const root = unwrapRoot(body);
  const providers = Array.isArray(root)
    ? root
    : Array.isArray((root as Record<string, unknown>)?.payload)
      ? ((root as Record<string, unknown>).payload as unknown[])
      : [];
  return dedupeStrings(
    providers.map((gateway) => {
      if (!gateway || typeof gateway !== 'object') return '';
      const g = gateway as Record<string, unknown>;
      return String(g.name || g.displayName || '');
    }),
  );
};

/** Parse getAllDistinctMids / distinct MID list responses. */
export const parseDistinctMidOptions = (body: unknown): string[] => {
  const root = unwrapRoot(body);
  const candidate =
    root && typeof root === 'object' && !Array.isArray(root)
      ? ((root as Record<string, unknown>).payload ??
        (root as Record<string, unknown>).midList ??
        root)
      : root;

  const list = Array.isArray(candidate)
    ? candidate
    : candidate && typeof candidate === 'object'
      ? Array.isArray((candidate as Record<string, unknown>).mids)
        ? ((candidate as Record<string, unknown>).mids as unknown[])
        : Array.isArray((candidate as Record<string, unknown>).data)
          ? ((candidate as Record<string, unknown>).data as unknown[])
          : Array.isArray((candidate as Record<string, unknown>).items)
            ? ((candidate as Record<string, unknown>).items as unknown[])
            : []
      : [];

  return dedupeStrings(
    list.map((item) => {
      if (typeof item === 'string' || typeof item === 'number') return String(item).trim();
      if (!item || typeof item !== 'object') return '';
      const row = item as Record<string, unknown>;
      return String(row.mid ?? row.midName ?? '').trim();
    }),
  );
};

export const validateGatewayMidForm = (form: GatewayMidFormState): GatewayMidFormErrors => {
  const next: GatewayMidFormErrors = {};
  const whatsapp = isWhatsappType(form.type);
  (Object.keys(GATEWAY_MID_FIELD_LABELS) as GatewayMidFormField[]).forEach((field) => {
    if (field === 'whatsappNumber') {
      if (whatsapp && !String(form.whatsappNumber || '').trim()) {
        next.whatsappNumber = GATEWAY_MID_FIELD_LABELS.whatsappNumber;
      }
      return;
    }
    if (!String(form[field] || '').trim()) next[field] = GATEWAY_MID_FIELD_LABELS[field];
  });
  return next;
};

export const buildGatewayMidSavePayload = (
  form: GatewayMidFormState,
  options: { editingId?: string; editingRow?: GatewayMidRow | null },
) => {
  const isUpdate = Boolean(options.editingId);
  const type = form.type.trim() || 'whatsapp';
  const whatsapp = isWhatsappType(type);
  const mid = normalizeGatewayMid(form.mid);
  // Do not send `started` — server owns it
  return {
    name: form.name.trim(),
    upiId: form.upiId.trim(),
    mid,
    midName: mid,
    maxDepositAllowed: Number(form.maxDepositAllowed),
    position: Number(form.position),
    type,
    whatsappNumber: whatsapp
      ? formatWhatsappNumberForSave(form.name, form.whatsappNumber)
      : '',
    isCurrentlyActive: isUpdate ? Boolean(options.editingRow?.isCurrentlyActive) : true,
    ...(isUpdate ? { id: options.editingId } : {}),
  };
};

export const buildGatewayMidStatusPayload = (row: GatewayMidRow, checked: boolean) => ({
  name: row.name || '',
  id: getGatewayMidRowId(row),
  upiId: row.upiId,
  mid: row.mid,
  midName: row.midName || row.mid,
  maxDepositAllowed: Number(row.maxDepositAllowed),
  position: Number(row.position),
  type: row.type,
  isCurrentlyActive: checked,
});

/** POST /SubAdmin/update-gateway-upi-skip */
export const buildGatewayMidSkipPayload = (row: GatewayMidRow, skip: boolean) => ({
  name: String(row.name || '').trim(),
  id: getGatewayMidRowId(row),
  skip: Boolean(skip),
});

export const formStateFromGatewayMidRow = (row: GatewayMidRow): GatewayMidFormState => ({
  name: row.name || '',
  mid: row.mid || '',
  upiId: row.upiId || '',
  maxDepositAllowed: String(row.maxDepositAllowed ?? ''),
  position: String(row.position ?? ''),
  type: row.type || '',
  whatsappNumber: isWhatsappUpRajName(row.name)
    ? WHATSAPP_UP_RAJ_NUMBER
    : stripWhatsappCountryCode(row.whatsappNumber || ''),
});

export const availableGatewayMidPositions = (
  rows: GatewayMidRow[],
  name: string,
  editingId = '',
): number[] => {
  if (!name) return [];
  const taken = new Set(
    rows
      .filter((item) => {
        if ((item.name || '') !== name) return false;
        if (editingId && getGatewayMidRowId(item) === editingId) return false;
        return true;
      })
      .map((item) => Number(item.position)),
  );
  return Array.from({ length: GATEWAY_MID_POSITION_LIMIT }, (_, i) => i + 1).filter(
    (pos) => !taken.has(pos),
  );
};

export type GatewayMidGroup = { name: string; rows: GatewayMidRow[] };

export const groupGatewayMids = (
  midData: GatewayMidRow[],
): { groups: GatewayMidGroup[]; totalUpis: number; activeCount: number } => {
  const sorted = [...midData].sort((a, b) => {
    const byName = (a.name || '').localeCompare(b.name || '');
    if (byName !== 0) return byName;
    return (Number(a.position) || 0) - (Number(b.position) || 0);
  });
  const groups: GatewayMidGroup[] = [];
  let active = 0;

  for (const item of sorted) {
    if (item.isCurrentlyActive) active += 1;
    const groupName = item.name || 'Untitled';
    const last = groups[groups.length - 1];
    if (!last || last.name !== groupName) {
      groups.push({ name: groupName, rows: [item] });
    } else {
      last.rows.push(item);
    }
  }

  return { groups, totalUpis: sorted.length, activeCount: active };
};

/** Group header Running / Stopped label from row.started flags. */
export function gatewayMidGroupRunLabel(rows: GatewayMidRow[]): '' | 'Running' | 'Stopped' {
  if (!rows.length) return '';
  const gatewayStopped = rows.every((row) => row.started === false);
  if (gatewayStopped) return 'Stopped';
  const gatewayStarted = rows.some((row) => row.started === true);
  if (gatewayStarted) return 'Running';
  return '';
}
