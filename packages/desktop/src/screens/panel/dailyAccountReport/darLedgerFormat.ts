/**
 * Desktop-only ledger cell formatting (CSS tone classes + '-' placeholders).
 * Data helpers live in @astro/shared/dailyAccountReport.
 */
import {
  darLedgerDirectionTone,
  darLedgerStatusTone,
  ledgerLineAccount,
  ledgerLineParty,
  ledgerLineRef,
  type MidLedgerLine,
} from '@astro/shared/dailyAccountReport';

export const dash = (value?: string | null) => {
  const text = String(value || '').trim();
  return text || '-';
};

export const directionClass = (direction?: string, type?: string, fallback = '') => {
  const tone = darLedgerDirectionTone(direction, type);
  if (tone === 'debit') return 'is-debit';
  if (tone === 'credit') return 'is-credit';
  return fallback;
};

export const statusClass = (status?: string) => {
  const tone = darLedgerStatusTone(status);
  if (tone === 'on') return 'is-on';
  if (tone === 'off') return 'is-off';
  return 'is-soft';
};

export const lineParty = (line: MidLedgerLine) => dash(ledgerLineParty(line));

export const lineAccount = (line: MidLedgerLine) => dash(ledgerLineAccount(line));

export const lineRef = (line: MidLedgerLine) => dash(ledgerLineRef(line));
