import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
} from '@mui/material';
import {
  categoryLabel,
  darLedgerDirectionTone,
  darLedgerStatusTone,
  filterLedgerLines,
  formatAllotmentTime,
  formatBalanceAmount,
  formatDarLedgerStatus,
  PAYMENT_ENTRY_CATEGORY_OPTIONS,
  PAYMENT_ENTRY_TYPE_OPTIONS,
  type MidLedger,
  type MidLedgerLine,
} from '@astro/shared/dailyAccountReport';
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

type SectionFilter = 'all' | 'withdrawals' | 'entries';

const dash = (value?: string | null) => {
  const text = String(value || '').trim();
  return text || '-';
};

const MetaCell = ({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) => (
  <div>
    <em>{label}</em>
    <strong className={mono ? dar.mono : undefined}>{dash(value)}</strong>
  </div>
);

const SectionHead = ({ title, count }: { title: string; count: number }) => (
  <div className="dar-ledger__section-head">
    <h3 className="dar-entry-section-title">{title}</h3>
    <SoftPill>{count}</SoftPill>
  </div>
);

const LedgerTableShell = ({ children }: { children: ReactNode }) => (
  <div className="table-responsive dar-table-wrap dar-table-wrap--modal dar-ledger__table-wrap">
    <table className="table table-view mb-0 dar-ledger__table">{children}</table>
  </div>
);

const ViewButton = ({ onClick }: { onClick: () => void }) => (
  <Button className={dar.link} size="small" onClick={onClick}>
    View
  </Button>
);

const directionClass = (direction?: string, type?: string, fallback = '') => {
  const tone = darLedgerDirectionTone(direction, type);
  if (tone === 'debit') return 'is-debit';
  if (tone === 'credit') return 'is-credit';
  return fallback;
};

const statusClass = (status?: string) => {
  const tone = darLedgerStatusTone(status);
  if (tone === 'on') return 'is-on';
  if (tone === 'off') return 'is-off';
  return 'is-soft';
};

const WithdrawalsTable = ({
  rows,
  onView,
}: {
  rows: MidLedgerLine[];
  onView: (line: MidLedgerLine) => void;
}) => (
  <LedgerTableShell>
    <thead>
      <tr>
        <th>Sr</th>
        <th>Amount</th>
        <th>Account holder</th>
        <th>Account no</th>
        <th>Direction</th>
        <th>Bank</th>
        <th>Transaction ID</th>
        <th>Time</th>
        <th>Action</th>
      </tr>
    </thead>
    <tbody>
      {rows.map((line, index) => {
        const tone = directionClass(line.direction, line.type, 'is-debit');
        return (
          <tr key={`wd-${line.id}-${index}`}>
            <td>{index + 1}</td>
            <td className={`dar-balance-amount ${tone}`}>{formatBalanceAmount(line.amount)}</td>
            <td>{dash(line.accountHolderName || line.payeeName)}</td>
            <td className={dar.mono}>{dash(line.accountNo)}</td>
            <td>
              <span className={`dar-ledger__type ${tone}`}>{dash(line.direction)}</span>
            </td>
            <td>{dash(line.bankName)}</td>
            <td className={dar.mono}>{dash(line.transactionId)}</td>
            <td>{formatAllotmentTime(line.time)}</td>
            <td>
              <ViewButton onClick={() => onView(line)} />
            </td>
          </tr>
        );
      })}
    </tbody>
  </LedgerTableShell>
);

const EntriesTable = ({
  rows,
  onView,
}: {
  rows: MidLedgerLine[];
  onView: (line: MidLedgerLine) => void;
}) => (
  <LedgerTableShell>
    <thead>
      <tr>
        <th>Sr</th>
        <th>Amount</th>
        <th>Payee name</th>
        <th>Type</th>
        <th>Category</th>
        <th>Direction</th>
        <th>Account no</th>
        <th>Entry ID</th>
        <th>Image</th>
        <th>Time</th>
        <th>Action</th>
      </tr>
    </thead>
    <tbody>
      {rows.map((line, index) => {
        const tone = directionClass(line.direction, line.type, 'is-credit');
        return (
          <tr key={`en-${line.id}-${index}`}>
            <td>{index + 1}</td>
            <td className={`dar-balance-amount ${tone}`}>{formatBalanceAmount(line.amount)}</td>
            <td>{dash(line.payeeName || line.label)}</td>
            <td>
              <span className={`dar-ledger__type ${tone}`}>{dash(line.type)}</span>
            </td>
            <td>{line.category ? categoryLabel(line.category) : '-'}</td>
            <td>
              <span className={`dar-ledger__type ${tone}`}>{dash(line.direction)}</span>
            </td>
            <td className={dar.mono}>{dash(line.accountNumber)}</td>
            <td className={dar.mono}>{dash(line.entryId)}</td>
            <td>
              {line.imageUrl ? (
                <a className="dar-img-link" href={line.imageUrl} target="_blank" rel="noreferrer">
                  View
                </a>
              ) : (
                '-'
              )}
            </td>
            <td>{formatAllotmentTime(line.time)}</td>
            <td>
              <ViewButton onClick={() => onView(line)} />
            </td>
          </tr>
        );
      })}
    </tbody>
  </LedgerTableShell>
);

const OtherLinesTable = ({
  rows,
  onView,
}: {
  rows: MidLedgerLine[];
  onView: (line: MidLedgerLine) => void;
}) => (
  <LedgerTableShell>
    <thead>
      <tr>
        <th>Sr</th>
        <th>Type</th>
        <th>Amount</th>
        <th>Direction</th>
        <th>Time</th>
        <th>Action</th>
      </tr>
    </thead>
    <tbody>
      {rows.map((line, index) => {
        const tone = directionClass(line.direction, line.type);
        return (
          <tr key={`ot-${line.id}-${index}`}>
            <td>{index + 1}</td>
            <td>
              <span className={`dar-ledger__type ${tone}`}>{dash(line.type)}</span>
            </td>
            <td className={`dar-balance-amount ${tone}`}>{formatBalanceAmount(line.amount)}</td>
            <td>
              <span className={`dar-ledger__type ${tone}`}>{dash(line.direction)}</span>
            </td>
            <td>{formatAllotmentTime(line.time)}</td>
            <td>
              <ViewButton onClick={() => onView(line)} />
            </td>
          </tr>
        );
      })}
    </tbody>
  </LedgerTableShell>
);

const LedgerLines = ({
  ledger,
  sectionFilter,
  typeFilter,
  categoryFilter,
  onView,
}: {
  ledger: MidLedger;
  sectionFilter: SectionFilter;
  typeFilter: string;
  categoryFilter: string;
  onView: (line: MidLedgerLine) => void;
}) => {
  const withdrawals = filterLedgerLines(ledger.withdrawals, typeFilter, categoryFilter);
  const entries = filterLedgerLines(ledger.entries, typeFilter, categoryFilter);
  const otherLines = filterLedgerLines(ledger.otherLines, typeFilter, categoryFilter);
  const totalVisible = withdrawals.length + entries.length + otherLines.length;

  if (!ledger.lines.length) {
    return <EmptyState title="No ledger lines" subtitle="No entries found for this date" />;
  }

  if (!totalVisible) {
    return <EmptyState title="No matching lines" subtitle="Try changing Type / Category filters" />;
  }

  const showWithdrawals = sectionFilter === 'all' || sectionFilter === 'withdrawals';
  const showEntries = sectionFilter === 'all' || sectionFilter === 'entries';
  const showOther = sectionFilter === 'all';

  return (
    <>
      {showWithdrawals ? (
        <>
          <SectionHead title="Withdrawals" count={withdrawals.length} />
          {withdrawals.length ? (
            <WithdrawalsTable rows={withdrawals} onView={onView} />
          ) : (
            <EmptyState title="No withdrawals" subtitle="No withdrawal records for this filter" />
          )}
        </>
      ) : null}

      {showEntries ? (
        <>
          <SectionHead title="Entries" count={entries.length} />
          {entries.length ? (
            <EntriesTable rows={entries} onView={onView} />
          ) : (
            <EmptyState title="No entries" subtitle="No payment entries for this filter" />
          )}
        </>
      ) : null}

      {showOther && otherLines.length ? (
        <>
          <SectionHead title="Other lines" count={otherLines.length} />
          <OtherLinesTable rows={otherLines} onView={onView} />
        </>
      ) : null}
    </>
  );
};

const LineDetailDialog = ({
  line,
  onClose,
}: {
  line: MidLedgerLine | null;
  onClose: () => void;
}) => {
  const isWithdrawal = line?.kind === 'withdrawal';
  return (
    <Dialog
      open={Boolean(line)}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      PaperProps={{ className: dar.dialog }}
      slotProps={{ backdrop: { className: dar.dialogBackdrop } }}
    >
      <DialogTitle className={dar.dialogTitle}>
        <strong className={dar.dialogTitleStrong}>Ledger line</strong>
        <span className={dar.dialogTitleSpan}>{line?.type || ''}</span>
      </DialogTitle>
      <DialogContent>
        {line ? (
          <div className="dar-entry-detail">
            <div className="dar-entry-detail__meta">
              <MetaCell label="Type" value={line.type} />
              <MetaCell label="Category" value={line.category ? categoryLabel(line.category) : ''} />
              <MetaCell label="Instrument" value={line.instrument} />
              <MetaCell label="Amount" value={formatBalanceAmount(line.amount)} />
              <MetaCell label="Direction" value={line.direction} />
              <MetaCell label="Time" value={formatAllotmentTime(line.time)} />
              {isWithdrawal ? (
                <>
                  <MetaCell
                    label="Account holder"
                    value={line.accountHolderName || line.payeeName}
                  />
                  <MetaCell label="Account no" value={line.accountNo} mono />
                  <MetaCell label="Bank" value={line.bankName} />
                  <MetaCell label="Transaction ID" value={line.transactionId} mono />
                  <MetaCell label="Withdrawal ID" value={line.withdrawalId} mono />
                </>
              ) : (
                <>
                  <MetaCell label="Payee" value={line.payeeName || line.label} />
                  <MetaCell label="Account no" value={line.accountNumber} mono />
                  <MetaCell label="IFSC" value={line.ifscCode} mono />
                  <MetaCell label="UPI" value={line.upiId} />
                  <MetaCell label="Entry ID" value={line.entryId} mono />
                  <MetaCell label="UTR" value={line.utr} mono />
                </>
              )}
              <MetaCell label="Remark" value={line.remark} />
            </div>
            {line.imageUrl ? (
              <a className="dar-img-link" href={line.imageUrl} target="_blank" rel="noreferrer">
                Open image
              </a>
            ) : null}
          </div>
        ) : null}
      </DialogContent>
      <DialogActions className={dar.dialogActions}>
        <Button className={dar.btn} variant="contained" onClick={onClose}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default function MidLedgerPanel({
  open,
  onClose,
  midId,
  midLabel,
  initialDate,
}: Props) {
  const { lockedMidId, date, setDate, loading, ledger, loadLedger } = useMidLedger({
    open,
    midId,
    initialDate,
    errorFallback: 'Failed to load ledger',
  });
  const [selected, setSelected] = useState<MidLedgerLine | null>(null);
  const [sectionFilter, setSectionFilter] = useState<SectionFilter>('all');
  const [typeFilter, setTypeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  useEffect(() => {
    if (!open) return;
    setSelected(null);
    setSectionFilter('all');
    setTypeFilter('');
    setCategoryFilter('');
  }, [open, lockedMidId, initialDate]);

  const toggleSectionFilter = (next: Exclude<SectionFilter, 'all'>) => {
    setSectionFilter((current) => (current === next ? 'all' : next));
  };

  const titleMid = ledger?.displayName || ledger?.mid || midLabel || lockedMidId || 'MID';

  const filteredCounts = useMemo(() => {
    if (!ledger) return { withdrawals: 0, entries: 0, lines: 0 };
    const withdrawals = filterLedgerLines(ledger.withdrawals, typeFilter, categoryFilter).length;
    const entries = filterLedgerLines(ledger.entries, typeFilter, categoryFilter).length;
    const other = filterLedgerLines(ledger.otherLines, typeFilter, categoryFilter).length;
    return { withdrawals, entries, lines: withdrawals + entries + other };
  }, [ledger, typeFilter, categoryFilter]);

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        fullWidth
        maxWidth={false}
        scroll="paper"
        PaperProps={{
          className: `${dar.dialog} ${dar.dialogWide} ${dar.dialogList} dar-dialog--entries dar-dialog--ledger`,
        }}
        slotProps={{ backdrop: { className: dar.dialogBackdrop } }}
      >
        <DialogTitle className={dar.dialogTitle}>
          <strong className={dar.dialogTitleStrong}>Payment entries</strong>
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
            <TextField
              select
              size="small"
              label="Type"
              value={typeFilter}
              InputLabelProps={{ shrink: true }}
              SelectProps={{ displayEmpty: true }}
              onChange={(event) => setTypeFilter(event.target.value)}
              sx={{ minWidth: 140 }}
            >
              <MenuItem value="">All types</MenuItem>
              {PAYMENT_ENTRY_TYPE_OPTIONS.map((option) => (
                <MenuItem key={option} value={option}>
                  {option}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="Category"
              value={categoryFilter}
              InputLabelProps={{ shrink: true }}
              SelectProps={{ displayEmpty: true }}
              onChange={(event) => setCategoryFilter(event.target.value)}
              sx={{ minWidth: 190 }}
            >
              <MenuItem value="">All categories</MenuItem>
              {PAYMENT_ENTRY_CATEGORY_OPTIONS.map((option) => (
                <MenuItem key={option} value={option}>
                  {categoryLabel(option)}
                </MenuItem>
              ))}
            </TextField>
            <Button className={dar.btnGhost} variant="outlined" onClick={() => void loadLedger()}>
              Refresh
            </Button>
            {(typeFilter || categoryFilter) && ledger ? <SoftPill>{filteredCounts.lines} match</SoftPill> : null}
          </div>

          {loading ? (
            <TableLoader />
          ) : !ledger ? (
            <EmptyState title="No ledger data" subtitle="Nothing returned for this MID / date" />
          ) : (
            <div className="dar-ledger">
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
                <span className={`dar-pill ${statusClass(ledger.status)}`}>
                  {formatDarLedgerStatus(ledger.status)}
                </span>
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

              <div className="dar-ledger__stats">
                <button
                  type="button"
                  className={`dar-ledger__stat-btn${
                    sectionFilter === 'withdrawals' ? ' is-active' : ''
                  }`}
                  onClick={() => toggleSectionFilter('withdrawals')}
                >
                  <em>Withdrawals</em>
                  <strong>{formatBalanceAmount(ledger.totals.withdrawals.amount)}</strong>
                  <span>
                    {ledger.totals.withdrawals.count == null
                      ? '—'
                      : `${ledger.totals.withdrawals.count} txn`}
                  </span>
                </button>
                <button
                  type="button"
                  className={`dar-ledger__stat-btn${
                    sectionFilter === 'entries' ? ' is-active' : ''
                  }`}
                  onClick={() => toggleSectionFilter('entries')}
                >
                  <em>Entries</em>
                  <strong>{formatBalanceAmount(ledger.totals.entries.amount)}</strong>
                  <span>
                    {ledger.totals.entries.count == null
                      ? '—'
                      : `${ledger.totals.entries.count} txn`}
                  </span>
                </button>
                <div>
                  <em>Debits</em>
                  <strong>{formatBalanceAmount(ledger.totals.debits)}</strong>
                  <span>Total outflow</span>
                </div>
                <div>
                  <em>Closing</em>
                  <strong>{formatBalanceAmount(ledger.closing)}</strong>
                  <span>{ledger.closing == null ? 'Not entered' : 'Recorded'}</span>
                </div>
              </div>

              <LedgerLines
                ledger={ledger}
                sectionFilter={sectionFilter}
                typeFilter={typeFilter}
                categoryFilter={categoryFilter}
                onView={setSelected}
              />

              {ledger.unmatchedEvidence.length ? (
                <>
                  <SectionHead
                    title="Unmatched evidence"
                    count={ledger.unmatchedEvidence.length}
                  />
                  <pre className="dar-ledger__raw">
                    {JSON.stringify(ledger.unmatchedEvidence, null, 2)}
                  </pre>
                </>
              ) : null}

              <div className="dar-ledger__foot">
                <span>
                  Window{' '}
                  {ledger.window.from || ledger.window.to
                    ? `${formatAllotmentTime(ledger.window.from)} → ${formatAllotmentTime(
                        ledger.window.to,
                      )}`
                    : '—'}
                </span>
                <span>Generated {formatAllotmentTime(ledger.generatedAt)}</span>
              </div>
            </div>
          )}
        </DialogContent>
        <DialogActions className={dar.dialogActions}>
          <Button className={dar.btn} variant="contained" onClick={onClose}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      <LineDetailDialog line={selected} onClose={() => setSelected(null)} />
    </>
  );
}
