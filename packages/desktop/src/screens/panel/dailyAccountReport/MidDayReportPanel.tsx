import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material';
import {
  buildMidLedgerChart,
  formatAllotmentTime,
  formatBalanceAmount,
} from '@astro/shared/dailyAccountReport';
import { darApiErrorMessage } from './api';
import { downloadLedgerExcel } from './darLedgerExport';
import { dash, directionClass, lineAccount, lineParty, lineRef } from './darLedgerFormat';
import DarPie3D from './DarPie3D';
import { useMidLedger } from './useMidLedger';
import { EmptyState, SoftPill, TableLoader } from './darUi';
import { dar } from './darStyles';

type Props = {
  open: boolean;
  onClose: () => void;
  midId: string;
  midLabel?: string;
  initialDate?: string;
};

export default function MidDayReportPanel({ open, onClose, midId, midLabel = '', initialDate }: Props) {
  const { lockedMidId, date, setDate, loading, ledger, loadLedger } = useMidLedger({
    open,
    midId,
    initialDate,
    errorFallback: 'Failed to load day report',
  });
  const [exporting, setExporting] = useState(false);

  const titleMid = ledger?.displayName || ledger?.mid || midLabel || lockedMidId || 'MID';
  const chartPoints = useMemo(() => (ledger ? buildMidLedgerChart(ledger) : []), [ledger]);

  const handleDownloadExcel = async () => {
    if (!ledger) {
      toast.error('No report data to download');
      return;
    }
    setExporting(true);
    try {
      await downloadLedgerExcel(ledger);
    } catch (error) {
      toast.error(darApiErrorMessage(error, 'Excel download failed'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth={false}
      scroll="paper"
      PaperProps={{
        className: `${dar.dialog} ${dar.dialogWide} ${dar.dialogList} dar-dialog--entries dar-dialog--ledger dar-dialog--day-report`,
      }}
      slotProps={{ backdrop: { className: dar.dialogBackdrop } }}
    >
      <DialogTitle className={dar.dialogTitle}>
        <strong className={dar.dialogTitleStrong}>Day report</strong>
        <span className={dar.dialogTitleSpan}>
          {titleMid}
          {lockedMidId ? ` · ${lockedMidId}` : ''}
        </span>
      </DialogTitle>
      <DialogContent className={dar.modalList}>
        <div className={`${dar.toolbarModal} dar-entry-toolbar`}>
          <TextField
            className={dar.date}
            type="date"
            size="small"
            label="Date"
            InputLabelProps={{ shrink: true }}
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
          <Button className={dar.btnGhost} variant="outlined" onClick={() => void loadLedger()}>
            Refresh
          </Button>
          <Button
            className={dar.btn}
            variant="contained"
            disabled={!ledger || exporting}
            onClick={() => void handleDownloadExcel()}
          >
            {exporting ? 'Preparing…' : 'Download Excel'}
          </Button>
        </div>

        {loading ? (
          <TableLoader />
        ) : !ledger ? (
          <EmptyState title="No report data" subtitle="Nothing returned for this MID / date" />
        ) : (
          <div className="dar-ledger dar-day-report">
            <div className="dar-ledger__head">
              <div className="dar-ledger__identity">
                <h3>{ledger.displayName || ledger.mid || titleMid}</h3>
                <p>
                  <span>{ledger.date || date}</span>
                  {ledger.mid && ledger.displayName ? (
                    <span className={dar.muted}> · {ledger.mid}</span>
                  ) : null}
                </p>
              </div>
              <SoftPill>{ledger.lines.length} txn</SoftPill>
            </div>

            <div className="dar-ledger__hero">
              <div className="dar-ledger__hero-card">
                <em>Opening</em>
                <strong>{formatBalanceAmount(ledger.opening.amount)}</strong>
                <span>{formatAllotmentTime(ledger.opening.time)}</span>
              </div>
              <div className="dar-ledger__hero-arrow" aria-hidden>
                →
              </div>
              <div className="dar-ledger__hero-card is-expected">
                <em>Expected closing</em>
                <strong>{formatBalanceAmount(ledger.expectedClosing)}</strong>
                <span>Debits {formatBalanceAmount(ledger.totals.debits)}</span>
              </div>
              <div className="dar-ledger__hero-card">
                <em>Entered closing</em>
                <strong>{formatBalanceAmount(ledger.enteredClosing)}</strong>
                <span>Diff {formatBalanceAmount(ledger.difference)}</span>
              </div>
            </div>

            <div className="dar-day-report__chart-wrap">
              <div className="dar-day-report__chart-head">
                <h3>3D pie summary</h3>
                <span>Withdrawals · expenses · credits · deposits</span>
              </div>
              <DarPie3D points={chartPoints} />
            </div>

            <div className="dar-ledger__section-head">
              <h3 className="dar-entry-section-title">Transactions (by time)</h3>
              <SoftPill>{ledger.lines.length}</SoftPill>
            </div>

            {!ledger.lines.length ? (
              <EmptyState title="No transactions" subtitle="No ledger lines for this date" />
            ) : (
              <div className="table-responsive dar-table-wrap dar-table-wrap--modal dar-ledger__table-wrap">
                <table className="table table-view mb-0 dar-ledger__table">
                  <thead>
                    <tr>
                      <th>Sr</th>
                      <th>Time</th>
                      <th>Kind</th>
                      <th>Direction</th>
                      <th>Amount</th>
                      <th>Running bal.</th>
                      <th>Party / Payee</th>
                      <th>Account</th>
                      <th>Bank / IFSC</th>
                      <th>Txn / UTR</th>
                      <th>Approved by</th>
                      <th>Remark</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledger.lines.map((line, index) => {
                      const tone = directionClass(line.direction, line.type || line.kind);
                      return (
                        <tr key={`rpt-${line.id}-${index}`}>
                          <td>{line.seq ?? index + 1}</td>
                          <td>{formatAllotmentTime(line.time)}</td>
                          <td>
                            <span className={`dar-ledger__type ${tone}`}>{dash(line.kind || line.type)}</span>
                          </td>
                          <td>
                            <span className={`dar-ledger__type ${tone}`}>{dash(line.direction)}</span>
                          </td>
                          <td className={`dar-balance-amount ${tone}`}>{formatBalanceAmount(line.amount)}</td>
                          <td className={dar.mono}>{formatBalanceAmount(line.runningBalance)}</td>
                          <td>{lineParty(line)}</td>
                          <td className={dar.mono}>{lineAccount(line)}</td>
                          <td>
                            {dash(line.bankName)}
                            {line.ifscCode ? <div className={`${dar.mono} ${dar.muted}`}>{line.ifscCode}</div> : null}
                          </td>
                          <td className={dar.mono}>{lineRef(line)}</td>
                          <td>{dash(line.approvedByName)}</td>
                          <td>{dash(line.remark)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </DialogContent>
      <DialogActions className={dar.dialogActions}>
        <Button className={dar.btn} variant="contained" onClick={onClose}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
