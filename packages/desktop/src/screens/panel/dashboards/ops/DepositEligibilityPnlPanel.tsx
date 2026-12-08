/**
 * Dashboard control for deposit eligibility PnL gate.
 * GET/PUT /User/deposit-eligibility-config
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Paper,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { toast } from 'react-toastify';
import {
  DEPOSIT_ELIGIBILITY_PNL_PRESETS,
  buildDepositEligibilityPnlPayload,
  formatPnlThresholdLabel,
  parseDepositEligibilityPnlConfig,
  type DepositEligibilityPnlConfig,
} from '@astro/shared';
import { secureApi } from '@/api/secureClient';
import { orangeBtnSx } from '@/screens/panel/transactions/shared';

const DEFAULT_CONFIG: DepositEligibilityPnlConfig = {
  enabled: false,
  pnlThreshold: 250_000,
  skipPnlForSattaMatkaPlayers: false,
};

const secondaryBtnSx = {
  ...orangeBtnSx,
  bgcolor: 'transparent',
  color: '#ff9f0a',
  border: '1px solid rgba(255,159,10,0.65)',
  '&:hover': {
    bgcolor: 'rgba(255,159,10,0.08)',
    borderColor: '#ff9f0a',
  },
} as const;

export function DepositEligibilityPnlPanel() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [config, setConfig] = useState<DepositEligibilityPnlConfig>(DEFAULT_CONFIG);
  const [draftEnabled, setDraftEnabled] = useState(DEFAULT_CONFIG.enabled);
  const [draftSkipSatta, setDraftSkipSatta] = useState(DEFAULT_CONFIG.skipPnlForSattaMatkaPlayers);
  const [draftThreshold, setDraftThreshold] = useState(String(DEFAULT_CONFIG.pnlThreshold));

  const applyParsed = useCallback((parsed: DepositEligibilityPnlConfig) => {
    setConfig(parsed);
    setDraftEnabled(parsed.enabled);
    setDraftSkipSatta(parsed.skipPnlForSattaMatkaPlayers);
    setDraftThreshold(String(parsed.pnlThreshold));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await secureApi('depositEligibility.getPnlConfig', {});
      if (!res.ok) {
        toast.error(res.message || 'Failed to load PnL config');
        return;
      }
      applyParsed(parseDepositEligibilityPnlConfig(res.data) || DEFAULT_CONFIG);
    } catch {
      toast.error('Failed to load PnL config');
    } finally {
      setLoading(false);
    }
  }, [applyParsed]);

  useEffect(() => {
    void load();
  }, [load]);

  const openModal = () => {
    setDraftEnabled(config.enabled);
    setDraftSkipSatta(config.skipPnlForSattaMatkaPlayers);
    setDraftThreshold(String(config.pnlThreshold));
    setOpen(true);
  };

  const closeModal = () => {
    if (saving) return;
    setOpen(false);
  };

  const parsedDraftThreshold = useMemo(() => {
    const n = Number(String(draftThreshold).replace(/,/g, '').trim());
    return Number.isFinite(n) ? Math.max(0, Math.round(n)) : NaN;
  }, [draftThreshold]);

  const dirty = useMemo(() => {
    if (!Number.isFinite(parsedDraftThreshold)) return true;
    return (
      draftEnabled !== config.enabled ||
      draftSkipSatta !== config.skipPnlForSattaMatkaPlayers ||
      parsedDraftThreshold !== config.pnlThreshold
    );
  }, [
    config.enabled,
    config.pnlThreshold,
    config.skipPnlForSattaMatkaPlayers,
    draftEnabled,
    draftSkipSatta,
    parsedDraftThreshold,
  ]);

  const save = async () => {
    if (!Number.isFinite(parsedDraftThreshold)) {
      toast.error('Enter a valid PnL threshold');
      return;
    }
    const next: DepositEligibilityPnlConfig = {
      enabled: draftEnabled,
      pnlThreshold: parsedDraftThreshold,
      skipPnlForSattaMatkaPlayers: draftSkipSatta,
    };
    setSaving(true);
    try {
      const res = await secureApi(
        'depositEligibility.setPnlConfig',
        buildDepositEligibilityPnlPayload(next),
      );
      if (!res.ok) {
        toast.error(res.message || 'Failed to save PnL config');
        return;
      }
      applyParsed(parseDepositEligibilityPnlConfig(res.data) || next);
      toast.success(res.message || 'PnL config saved');
      setOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Paper
        sx={{
          p: 1.75,
          mb: 2,
          bgcolor: 'background.paper',
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 2,
          backgroundImage: (t) =>
            t.palette.mode === 'dark'
              ? 'linear-gradient(135deg, rgba(255,159,10,0.08), transparent 55%)'
              : 'linear-gradient(135deg, rgba(255,159,10,0.1), transparent 55%)',
        }}
      >
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          justifyContent="space-between"
          gap={1.5}
        >
          <Stack direction="row" spacing={1.25} alignItems="flex-start" sx={{ minWidth: 0 }}>
            <Box
              sx={{
                width: 36,
                height: 36,
                borderRadius: 1.5,
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
                bgcolor: 'rgba(255,159,10,0.14)',
                border: '1px solid rgba(255,159,10,0.35)',
                color: '#ff9f0a',
              }}
            >
              <AccountBalanceWalletOutlinedIcon sx={{ fontSize: 20 }} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="subtitle2" fontWeight={800}>
                Deposit Eligibility · PnL
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                Gate deposits when player PnL crosses the threshold.
              </Typography>
              <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" sx={{ mt: 1 }}>
                {loading ? (
                  <CircularProgress size={16} />
                ) : (
                  <>
                    <Chip
                      size="small"
                      label={config.enabled ? 'Enabled' : 'Disabled'}
                      color={config.enabled ? 'success' : 'default'}
                      sx={{ fontWeight: 700 }}
                    />
                    <Chip
                      size="small"
                      variant="outlined"
                      label={`Threshold ${formatPnlThresholdLabel(config.pnlThreshold)}`}
                      sx={{ fontWeight: 700 }}
                    />
                    <Chip
                      size="small"
                      variant="outlined"
                      label={
                        config.skipPnlForSattaMatkaPlayers
                          ? 'Skip Satta/Matka'
                          : 'Include Satta/Matka'
                      }
                      sx={{ fontWeight: 700 }}
                    />
                  </>
                )}
              </Stack>
            </Box>
          </Stack>

          <Button
            size="small"
            variant="contained"
            sx={{ ...orangeBtnSx, flexShrink: 0, alignSelf: { xs: 'stretch', sm: 'center' } }}
            onClick={openModal}
            disabled={loading}
          >
            Configure
          </Button>
        </Stack>
      </Paper>

      <Dialog open={open} onClose={closeModal} fullWidth maxWidth="sm">
        <DialogTitle sx={{ pr: 6, fontWeight: 800 }}>
          Deposit Eligibility · PnL Config
          <IconButton
            aria-label="Close"
            onClick={closeModal}
            disabled={saving}
            sx={{ position: 'absolute', right: 8, top: 8 }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2.25} sx={{ pt: 0.5 }}>
            <Box
              sx={{
                p: 1.5,
                borderRadius: 2,
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: (t) =>
                  t.palette.mode === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
              }}
            >
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                Current
              </Typography>
              <Typography variant="body2" fontWeight={700} sx={{ mt: 0.25 }}>
                {config.enabled ? 'Enabled' : 'Disabled'} ·{' '}
                {formatPnlThresholdLabel(config.pnlThreshold)}
                {config.skipPnlForSattaMatkaPlayers ? ' · Skip Satta/Matka' : ''}
              </Typography>
            </Box>

            <FormControlLabel
              control={
                <Switch
                  checked={draftEnabled}
                  onChange={(e) => setDraftEnabled(e.target.checked)}
                  color="warning"
                  disabled={saving}
                />
              }
              label={
                <Box>
                  <Typography fontWeight={700} fontSize={14}>
                    Enable PnL eligibility gate
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    When on, deposits can be blocked above the threshold.
                  </Typography>
                </Box>
              }
              sx={{ alignItems: 'flex-start', ml: 0, gap: 1 }}
            />

            <FormControlLabel
              control={
                <Switch
                  checked={draftSkipSatta}
                  onChange={(e) => setDraftSkipSatta(e.target.checked)}
                  color="warning"
                  disabled={saving}
                />
              }
              label={
                <Box>
                  <Typography fontWeight={700} fontSize={14}>
                    Skip PnL for Satta/Matka players
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    When on, Satta/Matka players are not blocked by this PnL gate.
                  </Typography>
                </Box>
              }
              sx={{ alignItems: 'flex-start', ml: 0, gap: 1 }}
            />

            <TextField
              label="PnL Threshold"
              size="small"
              fullWidth
              value={draftThreshold}
              onChange={(e) => setDraftThreshold(e.target.value.replace(/[^\d]/g, ''))}
              disabled={saving}
              helperText={
                Number.isFinite(parsedDraftThreshold)
                  ? formatPnlThresholdLabel(parsedDraftThreshold)
                  : 'Enter amount in rupees'
              }
              InputProps={{
                startAdornment: (
                  <Typography sx={{ mr: 0.75, color: 'text.secondary', fontWeight: 700 }}>
                    ₹
                  </Typography>
                ),
              }}
            />

            <Box>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                Quick presets
              </Typography>
              <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 0.75 }}>
                {DEPOSIT_ELIGIBILITY_PNL_PRESETS.map((preset) => {
                  const active = parsedDraftThreshold === preset.value;
                  return (
                    <Chip
                      key={preset.value}
                      label={`${preset.label} · ${preset.value.toLocaleString('en-IN')}`}
                      clickable
                      color={active ? 'warning' : 'default'}
                      variant={active ? 'filled' : 'outlined'}
                      onClick={() => setDraftThreshold(String(preset.value))}
                      disabled={saving}
                      sx={{ fontWeight: 700 }}
                    />
                  );
                })}
              </Stack>
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.5 }}>
          <Button onClick={closeModal} disabled={saving} sx={secondaryBtnSx}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={() => void save()}
            disabled={saving || !dirty || !Number.isFinite(parsedDraftThreshold)}
            sx={orangeBtnSx}
            startIcon={saving ? <CircularProgress size={14} color="inherit" /> : undefined}
          >
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
