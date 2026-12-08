import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { darTodayIstDate, isAbortError, type MidLedger } from '@astro/shared/dailyAccountReport';
import { darApiErrorMessage, fetchMidLedger } from './api';

type Options = {
  open: boolean;
  midId: string;
  initialDate?: string;
  errorFallback?: string;
};

/** Shared ledger fetch for the ledger + day-report dialogs; stale responses are dropped by generation. */
export function useMidLedger({
  open,
  midId,
  initialDate,
  errorFallback = 'Failed to load ledger',
}: Options) {
  const lockedMidId = String(midId || '').trim();
  const [date, setDate] = useState(initialDate || darTodayIstDate());
  const [loading, setLoading] = useState(false);
  const [ledger, setLedger] = useState<MidLedger | null>(null);
  const genRef = useRef(0);

  useEffect(() => {
    if (!open) return;
    setDate(initialDate || darTodayIstDate());
    setLedger(null);
  }, [open, lockedMidId, initialDate]);

  const loadLedger = useCallback(async () => {
    if (!open || !lockedMidId) return;
    const gen = ++genRef.current;
    setLoading(true);
    try {
      const result = await fetchMidLedger({ midId: lockedMidId, date: date || darTodayIstDate() });
      if (gen !== genRef.current) return;
      setLedger(result);
    } catch (error) {
      if (gen !== genRef.current) return;
      if (!isAbortError(error)) toast.error(darApiErrorMessage(error, errorFallback));
      setLedger(null);
    } finally {
      if (gen === genRef.current) setLoading(false);
    }
  }, [open, lockedMidId, date, errorFallback]);

  useEffect(() => {
    void loadLedger();
    return () => {
      genRef.current += 1;
    };
  }, [loadLedger]);

  return { lockedMidId, date, setDate, loading, ledger, loadLedger };
}
