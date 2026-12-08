/**
 * MID GST / commission controls.
 * Chips are presentational; one shared editor dialog is owned by the parent panel
 * (avoids N Dialog mounts in virtualized tables).
 */
import { useEffect, useState, type ReactNode } from 'react';
import { toast } from 'react-toastify';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Switch,
  TextField,
} from '@mui/material';
import { cn } from '@/lib/utils';
import {
  chargeFormFromInfo as sharedChargeFormFromInfo,
  defaultMidChargeInfo,
  emptyChargeForm as sharedEmptyChargeForm,
  formatMidChargeLabel,
  midChargeFromApiPayload,
  midChargeKindLabel,
  parseChargePercentage,
  planMidChargeSync,
  type ChargeFormSlice,
  type MidChargeInfo,
  type MidChargeKind,
  type MidChargePaymentStatus,
} from '@astro/shared/dailyAccountReport';
import { darApiErrorMessage, setMidCharge, setMidChargePaymentStatus } from './api';
import type { UpdatedBy } from './api';
import { dar } from './darStyles';

export type { ChargeFormSlice };

/** Minimal MID shape needed for GST / commission UI. */
export type MidChargeTarget = {
  _id: string;
  mid: string;
  displayName?: string;
  gst: MidChargeInfo | null;
  commission: MidChargeInfo | null;
};

export type MidChargeEditState = {
  row: MidChargeTarget;
  kind: MidChargeKind;
};

export const emptyChargeForm = sharedEmptyChargeForm;
export const chargeFormFromInfo = sharedChargeFormFromInfo;

export async function syncMidCharges({
  midId,
  gst,
  commission,
  updatedBy,
  previous,
}: {
  midId: string;
  gst: ChargeFormSlice;
  commission: ChargeFormSlice;
  updatedBy: UpdatedBy;
  previous?: {
    gst: MidChargeInfo | null;
    commission: MidChargeInfo | null;
  };
}) {
  const ops = planMidChargeSync({ gst, commission, previous });
  if (!ops.length) return;
  await Promise.all(
    ops.map((op) =>
      setMidCharge({
        midId,
        kind: op.kind,
        applicable: op.applicable,
        ...(op.applicable ? { percentage: op.percentage } : {}),
        updatedBy,
      }),
    ),
  );
}

export const MidChargeFormFields = ({
  gst,
  commission,
  onChange,
  disabled = false,
}: {
  gst: ChargeFormSlice;
  commission: ChargeFormSlice;
  onChange: (kind: MidChargeKind, next: ChargeFormSlice) => void;
  disabled?: boolean;
}) => {
  const renderBlock = (kind: MidChargeKind, slice: ChargeFormSlice) => {
    const percentError =
      slice.applicable && slice.percentage.trim() !== '' && parseChargePercentage(slice.percentage) == null;

    return (
      <div className={dar.chargeForm} key={kind}>
        <div className={dar.chargeFormHead}>
          <strong>{midChargeKindLabel(kind)}</strong>
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={slice.applicable}
                disabled={disabled}
                onChange={(_e, checked) =>
                  onChange(kind, {
                    ...slice,
                    applicable: checked,
                    percentage: checked ? slice.percentage || (kind === 'gst' ? '18' : '') : '',
                  })
                }
              />
            }
            label="Applicable"
          />
        </div>
        <TextField
          size="small"
          label="Percentage"
          value={slice.percentage}
          disabled={disabled || !slice.applicable}
          onChange={(event) =>
            onChange(kind, { ...slice, percentage: event.target.value.replace(/[^\d.]/g, '') })
          }
          inputProps={{ inputMode: 'decimal', min: 0, max: 100 }}
          placeholder={kind === 'gst' ? 'e.g. 18' : 'e.g. 2.5'}
          error={Boolean(percentError)}
          helperText={!slice.applicable ? 'Leave off until needed' : percentError ? 'Enter 0–100' : undefined}
        />
      </div>
    );
  };

  return (
    <div className={dar.chargeFormGrid}>
      {renderBlock('gst', gst)}
      {renderBlock('commission', commission)}
    </div>
  );
};

type ChipsProps = {
  row: MidChargeTarget;
  onEdit: (kind: MidChargeKind) => void;
  /** When false, only chips render (caller shows the MID name). */
  showName?: boolean;
  trailing?: ReactNode;
};

/** Compact GST / commission chips — no dialog (parent owns `MidChargeEditorDialog`). */
export function MidChargeChips({ row, onEdit, showName = true, trailing }: ChipsProps) {
  const Chip = ({ nextKind, info }: { nextKind: MidChargeKind; info: MidChargeInfo | null }) => {
    const unset = !info || !info.applicable;
    return (
      <button
        type="button"
        className={cn(
          dar.chargeChip,
          info?.applicable ? 'is-on' : 'is-add',
          info?.paymentStatus === 'paid' && 'is-paid',
          info?.paymentStatus === 'pending' && info?.applicable && 'is-pending',
        )}
        onClick={() => onEdit(nextKind)}
        aria-label={unset ? `Add ${midChargeKindLabel(nextKind)}` : `Edit ${midChargeKindLabel(nextKind)}`}
        title={unset ? `Add ${midChargeKindLabel(nextKind)}` : `Edit ${midChargeKindLabel(nextKind)} / payment`}
      >
        <em>{midChargeKindLabel(nextKind)}</em>
        <span>{formatMidChargeLabel(info)}</span>
      </button>
    );
  };

  return (
    <div className={dar.midCell}>
      {showName ? (
        <div className={dar.midCellTitle}>
          <span className={dar.name}>{row.mid || '-'}</span>
          {trailing}
        </div>
      ) : trailing ? (
        <div className={dar.midCellTitle}>{trailing}</div>
      ) : null}
      <div className={dar.chargeChips} role="group" aria-label="MID charges">
        <Chip nextKind="gst" info={row.gst} />
        <Chip nextKind="commission" info={row.commission} />
      </div>
    </div>
  );
}

type EditorProps = {
  open: boolean;
  row: MidChargeTarget | null;
  kind: MidChargeKind;
  updatedBy: UpdatedBy;
  onClose: () => void;
  onUpdated: (next: MidChargeTarget) => void;
};

/** Single shared charge editor — mount once per panel. */
export function MidChargeEditorDialog({ open, row, kind, updatedBy, onClose, onUpdated }: EditorProps) {
  const [applicable, setApplicable] = useState(false);
  const [percentage, setPercentage] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<MidChargePaymentStatus>('pending');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !row) return;
    const info = kind === 'gst' ? row.gst : row.commission;
    setApplicable(Boolean(info?.applicable));
    setPercentage(
      info?.percentage == null || Number.isNaN(Number(info.percentage))
        ? kind === 'gst'
          ? '18'
          : ''
        : String(info.percentage),
    );
    setPaymentStatus(
      info?.paymentStatus === 'paid' || info?.paymentStatus === 'pending' ? info.paymentStatus : 'pending',
    );
  }, [open, row, kind]);

  const applyLocal = (patch: Partial<MidChargeInfo>) => {
    if (!row) return null;
    const current = (kind === 'gst' ? row.gst : row.commission) || defaultMidChargeInfo();
    const nextInfo: MidChargeInfo = { ...current, ...patch };
    const next: MidChargeTarget = { ...row, [kind]: nextInfo };
    onUpdated(next);
    return next;
  };

  const save = async () => {
    if (!row) return;
    if (applicable) {
      const pct = parseChargePercentage(percentage);
      if (pct == null) {
        toast.error('Enter a valid percentage (0–100)');
        return;
      }
    }

    setSaving(true);
    try {
      const rateRes = await setMidCharge({
        midId: row._id,
        kind,
        applicable,
        percentage: applicable ? parseChargePercentage(percentage) : undefined,
        updatedBy,
      });
      const fromRate = midChargeFromApiPayload(rateRes.data);

      let nextPatch: Partial<MidChargeInfo> = fromRate
        ? fromRate
        : {
            applicable,
            percentage: applicable ? parseChargePercentage(percentage) ?? null : null,
          };

      if (applicable) {
        const payRes = await setMidChargePaymentStatus({
          midId: row._id,
          kind,
          paymentStatus,
          updatedBy,
        });
        const fromPay = midChargeFromApiPayload(payRes.data);
        nextPatch = {
          ...nextPatch,
          ...(fromPay
            ? {
                paymentStatus: fromPay.paymentStatus || paymentStatus,
                paidOn: fromPay.paidOn,
                effectiveFrom: fromPay.effectiveFrom || nextPatch.effectiveFrom || '',
              }
            : {
                paymentStatus,
                paidOn: paymentStatus === 'paid' ? nextPatch.paidOn || null : null,
              }),
        };
      } else {
        nextPatch = {
          ...nextPatch,
          paymentStatus: '',
          paidOn: null,
        };
      }

      applyLocal(nextPatch);
      toast.success(`${midChargeKindLabel(kind)} saved`);
      onClose();
    } catch (error) {
      toast.error(darApiErrorMessage(error, `Failed to save ${midChargeKindLabel(kind)}`));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={() => !saving && onClose()}
      fullWidth
      maxWidth="xs"
      PaperProps={{ className: dar.dialog }}
      slotProps={{ backdrop: { className: dar.dialogBackdrop } }}
    >
      <DialogTitle className={dar.dialogTitle}>
        <strong className={dar.dialogTitleStrong}>{midChargeKindLabel(kind)}</strong>
        <span className={dar.dialogTitleSpan}>{row?.displayName || row?.mid || row?._id || ''}</span>
      </DialogTitle>
      <DialogContent className={dar.formSingle}>
        <FormControlLabel
          className={dar.span2}
          control={
            <Switch checked={applicable} disabled={saving} onChange={(_e, checked) => setApplicable(checked)} />
          }
          label="Applicable"
        />
        <TextField
          className={dar.span2}
          size="small"
          label="Percentage"
          value={percentage}
          disabled={saving || !applicable}
          onChange={(event) => setPercentage(event.target.value.replace(/[^\d.]/g, ''))}
          inputProps={{ inputMode: 'decimal', min: 0, max: 100 }}
        />
        <TextField
          className={dar.span2}
          select
          size="small"
          label="Payment status"
          value={paymentStatus}
          disabled={saving || !applicable}
          InputLabelProps={{ shrink: true }}
          onChange={(event) => setPaymentStatus(event.target.value as MidChargePaymentStatus)}
        >
          <MenuItem value="pending">Pending</MenuItem>
          <MenuItem value="paid">Paid</MenuItem>
        </TextField>
      </DialogContent>
      <DialogActions className={dar.dialogActions}>
        <Button className={dar.btnGhost} disabled={saving} onClick={onClose}>
          Cancel
        </Button>
        <Button className={dar.btn} variant="contained" disabled={saving || !row} onClick={() => void save()}>
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/** @deprecated Prefer `MidChargeChips` + one `MidChargeEditorDialog` per panel. */
export { MidChargeChips as default };
