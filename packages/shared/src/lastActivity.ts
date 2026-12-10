/**
 * Shared last-activity extractor — prefers the `engagement` array (latest entry),
 * falling back to `activeUser` / `lastActivity` / `lastActive` / `last_activity` / `lastLogin`.
 */

function extractEntryDate(entry: unknown): string | number | Date | null {
  if (entry == null) return null;
  if (entry instanceof Date) return Number.isNaN(entry.getTime()) ? null : entry;
  if (typeof entry === 'string') {
    const t = entry.trim();
    return t ? t : null;
  }
  if (typeof entry === 'number' && Number.isFinite(entry)) return entry;
  if (typeof entry === 'object' && !Array.isArray(entry)) {
    const obj = entry as Record<string, unknown>;
    const candidate =
      obj.date ??
      obj.Date ??
      obj.timestamp ??
      obj.time ??
      obj.lastActivity ??
      obj.last_activity ??
      obj.activeUser ??
      obj.updatedAt ??
      obj.createdAt ??
      obj.$date;
    return extractEntryDate(candidate);
  }
  return null;
}

/** Pick the latest timestamp from a user's `engagement` array (if present). */
export function pickEngagementLastActivity(engagement: unknown): string | number | Date | null {
  if (!Array.isArray(engagement) || engagement.length === 0) return null;
  let bestVal: string | number | Date | null = null;
  let bestMs = -Infinity;

  for (let i = engagement.length - 1; i >= 0; i -= 1) {
    const val = extractEntryDate(engagement[i]);
    if (val == null) continue;
    const ms =
      val instanceof Date
        ? val.getTime()
        : typeof val === 'number'
          ? val
          : Date.parse(String(val));
    if (Number.isFinite(ms)) {
      if (ms > bestMs) {
        bestMs = ms;
        bestVal = val;
      }
    } else if (bestVal == null) {
      bestVal = val;
    }
  }
  return bestVal;
}

/**
 * Resolve raw last-activity value from a user-like object:
 * 1) `engagement` array (latest entry)
 * 2) `activeUser` / `lastActivity` / `lastActive` / `last_activity` / `active_user` / `lastLogin`
 */
export function pickLastActivityRaw(source: unknown): string | number | Date | null {
  if (!source || typeof source !== 'object') return null;
  const obj = source as Record<string, unknown>;
  const fromEngagement = pickEngagementLastActivity(obj.engagement);
  if (fromEngagement != null) return fromEngagement;

  const fallbacks = [
    obj.activeUser,
    obj.lastActivity,
    obj.lastActive,
    obj.last_activity,
    obj.active_user,
    obj.lastLogin,
  ];
  for (const val of fallbacks) {
    const parsed = extractEntryDate(val);
    if (parsed != null) return parsed;
  }
  return null;
}
