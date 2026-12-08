/**
 * Deposit → Bank Statement Lookup (UTR / VPA).
 * admin-panel-domains BankStatementCustomerModal parity.
 */
import { useCallback, useMemo, useState } from 'react';
import AccountBalanceOutlinedIcon from '@mui/icons-material/AccountBalanceOutlined';
import CloseIcon from '@mui/icons-material/Close';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  IconButton,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { toast } from 'react-toastify';
import {
  bankStatementMatchTone,
  buildBankStatementBody,
  formatBankStatementAmount,
  normalizeBankStatementPayload,
  type BankStatementMode,
  type BankStatementResult,
} from '@astro/shared';
import { secureApi } from '@/api/secureClient';
import { hasPermission, Permissions } from '@/auth/permissions';
import { maskMobile } from '@/screens/panel/shared';
import { formatDisplayDate, formatDisplayTime } from '@/utils/dates';

type Props = {
  open: boolean;
  onClose: () => void;
};

function toneColor(tone: 'ok' | 'warn' | 'neutral') {
  if (tone === 'ok') return 'success';
  if (tone === 'warn') return 'warning';
  return 'default';
}

function formatWhen(value: unknown): string {
  if (!value) return '—';
  const d = formatDisplayDate(value);
  const t = formatDisplayTime(value);
  const joined = [d, t].filter(Boolean).join(' ');
  return joined || String(value);
}

export function BankStatementCustomerDialog({ open, onClose }: Props) {
  const canShowMobile = hasPermission(Permissions.show_mobile);
  const [mode, setMode] = useState<BankStatementMode>('utrs');
  const [utrsText, setUtrsText] = useState('');
  const [vpa, setVpa] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<BankStatementResult | null>(null);

  const reset = useCallback(() => {
    setMode('utrs');
    setUtrsText('');
    setVpa('');
    setAmount('');
    setDate('');
    setResult(null);
  }, []);

  const handleClose = () => {
    if (submitting) return;
    reset();
    onClose();
  };

  const submit = async () => {
    const built = buildBankStatementBody(mode, { utrsText, vpa, amount, date });
    if (!built.ok) {
      toast.error(built.message);
      return;
    }
    setSubmitting(true);
    setResult(null);
    try {
      const res = await secureApi('deposits.bankStatementCustomer', built.body);
      if (!res.ok) {
        toast.error(res.message || 'Bank statement lookup failed');
        return;
      }
      const payload = normalizeBankStatementPayload(res.data);
      setResult(payload);
      const hasHits =
        (payload.matches?.length || 0) > 0 || (payload.customers?.length || 0) > 0;
      if (hasHits) toast.success(res.message || 'Lookup successful');
      else toast.info(res.message || 'Lookup completed');
    } finally {
      setSubmitting(false);
    }
  };

  const summary = result?.summary || {};
  const matches = result?.matches || [];
  const customers = result?.customers || [];
  const unmatchedUtrs = result?.unmatchedUtrs || [];

  const stats = useMemo(
    () => [
      { label: 'Matches', value: summary.matchCount ?? matches.length },
      { label: 'Customers', value: summary.uniqueCustomerCount ?? customers.length },
      { label: 'UTR matches', value: summary.utrMatchCount ?? 0 },
      { label: 'Unmatched UTRs', value: summary.unmatchedUtrCount ?? unmatchedUtrs.length },
    ],
    [summary, matches.length, customers.length, unmatchedUtrs.length],
  );

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="md">
      <Box
        sx={{
          px: 2,
          py: 1.5,
          display: 'flex',
          alignItems: 'center',
          gap: 1.25,
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: 1.5,
            display: 'grid',
            placeItems: 'center',
            bgcolor: 'action.hover',
            color: 'text.secondary',
          }}
        >
          <AccountBalanceOutlinedIcon fontSize="small" />
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography fontWeight={800} fontSize={15}>
            Bank Statement Lookup
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Search customers by UTR list, or by VPA + amount + date
          </Typography>
        </Box>
        <IconButton size="small" onClick={handleClose} disabled={submitting} aria-label="Close">
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      <DialogContent sx={{ pt: 2 }}>
        <Tabs
          value={mode}
          onChange={(_e, value: BankStatementMode) => setMode(value)}
          sx={{ mb: 1.5, minHeight: 36 }}
        >
          <Tab value="utrs" label="By UTRs" sx={{ minHeight: 36, textTransform: 'none' }} />
          <Tab
            value="vpa"
            label="By VPA + Amount + Date"
            sx={{ minHeight: 36, textTransform: 'none' }}
          />
        </Tabs>

        {mode === 'utrs' ? (
          <TextField
            fullWidth
            multiline
            minRows={2}
            size="small"
            label="UTRs"
            placeholder="Paste UTRs — one per line or comma-separated"
            value={utrsText}
            onChange={(e) => setUtrsText(e.target.value)}
          />
        ) : (
          <Stack spacing={1.25}>
            <TextField
              fullWidth
              size="small"
              label="VPA"
              placeholder="9876543210@ybl"
              value={vpa}
              onChange={(e) => setVpa(e.target.value)}
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
              <TextField
                fullWidth
                size="small"
                type="number"
                label="Amount"
                placeholder="5000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <TextField
                fullWidth
                size="small"
                type="date"
                label="Date"
                InputLabelProps={{ shrink: true }}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </Stack>
          </Stack>
        )}

        <Stack direction="row" justifyContent="flex-end" spacing={1} sx={{ mt: 2 }}>
          <Button onClick={handleClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="warning"
            onClick={() => void submit()}
            disabled={submitting}
            startIcon={submitting ? <CircularProgress size={14} color="inherit" /> : null}
          >
            {submitting ? 'Searching…' : 'Search'}
          </Button>
        </Stack>

        {result ? (
          <Box sx={{ mt: 2.5 }}>
            <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mb: 2 }}>
              {stats.map((s) => (
                <Chip
                  key={s.label}
                  size="small"
                  label={`${s.label}: ${s.value}`}
                  sx={{ fontWeight: 700 }}
                />
              ))}
            </Stack>

            <Typography fontWeight={800} fontSize={13} sx={{ mb: 1 }}>
              Matches ({matches.length})
            </Typography>
            {matches.length ? (
              <Stack spacing={1.25} sx={{ mb: 2 }}>
                {matches.map((row, index) => {
                  const txn = (row.transaction || {}) as Record<string, unknown>;
                  const cust = (row.customer || {}) as Record<string, unknown>;
                  const mobile = String(cust.mobile || txn.userMobile || '');
                  return (
                    <Box
                      key={`match-${index}`}
                      sx={{
                        border: '1px solid',
                        borderColor: 'divider',
                        borderRadius: 1.5,
                        p: 1.25,
                      }}
                    >
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        alignItems="flex-start"
                        gap={1}
                        sx={{ mb: 1 }}
                      >
                        <Stack direction="row" spacing={1} alignItems="center" minWidth={0}>
                          <Chip
                            size="small"
                            color={toneColor(bankStatementMatchTone(row.matchType))}
                            label={String(row.matchType || 'match')}
                          />
                          <Box minWidth={0}>
                            <Typography fontWeight={700} fontSize={13} noWrap>
                              {String(cust.userName || txn.userName || '—')}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" noWrap>
                              {String(row.utr || txn.utr || '—')}
                            </Typography>
                          </Box>
                        </Stack>
                        <Chip size="small" label={String(txn.status || '—')} />
                      </Stack>
                      <Box
                        sx={{
                          display: 'grid',
                          gridTemplateColumns: {
                            xs: '1fr 1fr',
                            sm: 'repeat(3, minmax(0, 1fr))',
                          },
                          gap: 1,
                        }}
                      >
                        {[
                          ['Amount', formatBankStatementAmount(txn.amount ?? row.amount)],
                          ['Mobile', maskMobile(mobile, canShowMobile)],
                          [
                            'Gateway',
                            String(txn.paymentGatewayName || row.paymentGatewayName || '—'),
                          ],
                          ['City', String(txn.userCity || cust.city || cust.userCity || '—')],
                          ['State', String(txn.userState || cust.state || cust.userState || '—')],
                          ['MID', String(txn.mid || '—')],
                          ['Order Id', String(txn.orderId || '—')],
                          ['User Id', String(cust.userId || txn.userId || '—')],
                          [
                            'Created',
                            formatWhen(txn.createAt || txn.createdAt || txn.createdOn),
                          ],
                          [
                            'Updated',
                            formatWhen(txn.updateAt || txn.updatedAt || txn.updatedOn),
                          ],
                        ].map(([label, value]) => (
                          <Box key={label}>
                            <Typography variant="caption" color="text.secondary">
                              {label}
                            </Typography>
                            <Typography fontSize={12} fontWeight={600} sx={{ wordBreak: 'break-all' }}>
                              {value}
                            </Typography>
                          </Box>
                        ))}
                      </Box>
                    </Box>
                  );
                })}
              </Stack>
            ) : (
              <Typography color="text.secondary" fontSize={13} sx={{ mb: 2 }}>
                No matches found
              </Typography>
            )}

            {customers.length ? (
              <>
                <Typography fontWeight={800} fontSize={13} sx={{ mb: 1 }}>
                  Customers ({customers.length})
                </Typography>
                <Stack spacing={1}>
                  {customers.map((row, index) => (
                    <Box
                      key={`cust-${index}`}
                      sx={{
                        border: '1px solid',
                        borderColor: 'divider',
                        borderRadius: 1.5,
                        p: 1.25,
                      }}
                    >
                      <Typography fontWeight={700} fontSize={13}>
                        {String(row.userName || row.name || '—')}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" display="block">
                        {maskMobile(row.mobile || row.userMobile, canShowMobile)} ·{' '}
                        {String(row.userId || '—')}
                      </Typography>
                      <Box
                        sx={{
                          display: 'grid',
                          gridTemplateColumns: {
                            xs: '1fr 1fr',
                            sm: 'repeat(3, minmax(0, 1fr))',
                          },
                          gap: 1,
                          mt: 1,
                        }}
                      >
                        {[
                          ['City', String(row.city || row.userCity || '—')],
                          ['State', String(row.state || row.userState || '—')],
                          ['Account', String(row.accountNumber || row.accountNo || '—')],
                          ['IFSC', String(row.ifsc || row.ifscCode || '—')],
                          ['Bank', String(row.bankName || '—')],
                          ['Emp Code', String(row.empCode || '—')],
                        ].map(([label, value]) => (
                          <Box key={label}>
                            <Typography variant="caption" color="text.secondary">
                              {label}
                            </Typography>
                            <Typography
                              fontSize={12}
                              fontWeight={600}
                              sx={{ wordBreak: 'break-all' }}
                            >
                              {value}
                            </Typography>
                          </Box>
                        ))}
                      </Box>
                    </Box>
                  ))}
                </Stack>
              </>
            ) : null}

            {unmatchedUtrs.length ? (
              <Box sx={{ mt: 2 }}>
                <Typography fontWeight={800} fontSize={13} sx={{ mb: 0.75 }}>
                  Unmatched UTRs
                </Typography>
                <Typography variant="body2" sx={{ fontFamily: 'ui-monospace, monospace' }}>
                  {unmatchedUtrs.map((u) => String(u)).join(', ')}
                </Typography>
              </Box>
            ) : null}
          </Box>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
