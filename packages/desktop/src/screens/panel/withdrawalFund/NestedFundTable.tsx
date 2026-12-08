import { Fragment, useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  CircularProgress,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import UploadIcon from '@mui/icons-material/Upload';
import { toast } from 'react-toastify';
import {
  addWithdrawalFundTotals,
  emptyWithdrawalFundTotals,
  filterWithdrawalsByMatchStatus,
  formatWithdrawalFundHandledBy,
  formatWithdrawalFundUploadAt,
  hasWithdrawalFundBankSheet,
  peopleFromWithdrawalFundMid,
  statsOfWithdrawalFundMid,
  type WithdrawalFundMidRow,
  type WithdrawalFundTotals,
} from '@astro/shared/withdrawalFund';
import { secureApi } from '@/api/secureClient';
import { unpackPayload } from '@/screens/panel/transactions/shared';
import type { GatewayGroup, MidReportPayload, TypeGroup } from './types';

type Props = {
  apiData: TypeGroup[];
  startDate: string;
  endDate: string;
  onUpload: (gateway: string, mid: string) => void;
};

type MidCache = { mid: string; payload: MidReportPayload };

function getAllMids(gatewayNames: GatewayGroup[]): WithdrawalFundMidRow[] {
  const mids = gatewayNames?.flatMap((g) => g.mids || []) || [];
  const map = new Map<string, WithdrawalFundMidRow>();
  mids.forEach((m) => map.set(m.mid, m));
  return Array.from(map.values());
}

function chunkArray<T>(arr: T[], size: number): T[][] {
  const res: T[][] = [];
  for (let i = 0; i < arr.length; i += size) res.push(arr.slice(i, i + size));
  return res;
}

function handledByOfMids(mids: WithdrawalFundMidRow[]): string {
  const totals = new Map<string, number>();
  for (const mid of mids) {
    for (const person of peopleFromWithdrawalFundMid(mid)) {
      totals.set(person.name, (totals.get(person.name) || 0) + person.amount);
    }
  }
  return formatWithdrawalFundHandledBy(
    Array.from(totals.entries()).map(([name, amount]) => ({ name, amount })),
  );
}

const cellSx = {
  borderColor: 'rgba(255,255,255,0.08)',
  color: '#e8e8ea',
  fontSize: 12,
  py: 1,
} as const;

const headSx = {
  ...cellSx,
  bgcolor: '#ff9f0a',
  color: '#1a1200',
  fontWeight: 800,
  whiteSpace: 'nowrap' as const,
};

/** Expandable Type → Provider → MID table (admin NestedTable parity). */
export function NestedFundTable({ apiData, startDate, endDate, onUpload }: Props) {
  const navigate = useNavigate();
  const [openTypeIndex, setOpenTypeIndex] = useState<number | null>(null);
  const [openProviderIndex, setOpenProviderIndex] = useState<string | null>(null);
  const [midCache, setMidCache] = useState<MidCache[]>([]);
  const [loadingProviders, setLoadingProviders] = useState<Record<string, boolean>>({});

  const getPayload = useCallback(
    (mid: string) => midCache.find((item) => item.mid === mid)?.payload,
    [midCache],
  );

  const fetchMidData = useCallback(
    async (mid: string) => {
      const res = await secureApi('withdrawalFund.latestReport', {
        mid,
        startDate,
        endDate,
      });
      if (!res.ok) return {};
      return unpackPayload(res.data) as MidReportPayload;
    },
    [startDate, endDate],
  );

  const loadMidReports = useCallback(
    async (gatewayNames: GatewayGroup[]) => {
      const mids = getAllMids(gatewayNames);
      const chunks = chunkArray(mids, 10);
      let finalData: MidCache[] = [];

      for (const chunk of chunks) {
        const batch = await Promise.all(
          chunk.map(async (m) => {
            const existing = midCache.find((item) => item.mid === m.mid);
            if (existing) return existing;
            // Skip lazy latestReport when bankSheet already has match counts
            if (hasWithdrawalFundBankSheet(m.bankSheet)) {
              return { mid: m.mid, payload: {} };
            }
            try {
              const payload = await fetchMidData(m.mid);
              return { mid: m.mid, payload };
            } catch {
              return { mid: m.mid, payload: {} };
            }
          }),
        );
        finalData = [...finalData, ...batch];
      }

      setMidCache((prev) => {
        const map = new Map(prev.map((i) => [i.mid, i]));
        finalData.forEach((i) => map.set(i.mid, i));
        return Array.from(map.values());
      });
    },
    [fetchMidData, midCache],
  );

  const handleProviderClick = async (providerKey: string, gatewayNames: GatewayGroup[]) => {
    const isOpen = openProviderIndex === providerKey;
    setOpenProviderIndex(isOpen ? null : providerKey);
    if (isOpen) return;
    setLoadingProviders((prev) => ({ ...prev, [providerKey]: true }));
    try {
      await loadMidReports(gatewayNames);
    } catch {
      toast.error('Failed to load MID reports');
    } finally {
      setLoadingProviders((prev) => ({ ...prev, [providerKey]: false }));
    }
  };

  const statsOfMid = (mid: WithdrawalFundMidRow): WithdrawalFundTotals => {
    const payload = getPayload(mid.mid);
    const summary = payload?.summary;
    return statsOfWithdrawalFundMid(mid, summary);
  };

  const openMidDocs = (
    mid: WithdrawalFundMidRow,
    providerName: string,
    filter?: 'matched' | 'unmatched' | 'all',
  ) => {
    const filtered = filterWithdrawalsByMatchStatus(mid.withdrawals || [], filter);
    navigate('/withdraw-user-data', {
      state: {
        mid: mid.mid,
        name: mid.mid,
        withdrawals: filtered,
        list: filtered,
        totalAmount: mid.totalAmount,
        providerName: mid.providerName || providerName,
        bankSheet: mid.bankSheet,
      },
    });
  };

  const statsOfProvider = (gatewayNames: GatewayGroup[]): WithdrawalFundTotals =>
    getAllMids(gatewayNames).reduce(
      (total, mid) => addWithdrawalFundTotals(total, statsOfMid(mid)),
      emptyWithdrawalFundTotals(),
    );

  const statsOfType = (typeItem: TypeGroup): WithdrawalFundTotals =>
    (typeItem.providers || []).reduce(
      (total, provider) =>
        addWithdrawalFundTotals(total, statsOfProvider(provider.gatewayNames || [])),
      emptyWithdrawalFundTotals(),
    );

  const completeTotals = (apiData || []).reduce(
    (total, typeItem) => addWithdrawalFundTotals(total, statsOfType(typeItem)),
    emptyWithdrawalFundTotals(),
  );

  const totalCells = (stats: WithdrawalFundTotals) => (
    <>
      <TableCell sx={cellSx}>{stats.totalAmount}</TableCell>
      <TableCell sx={cellSx}>{stats.count}</TableCell>
      <TableCell sx={cellSx}>{stats.matched}</TableCell>
      <TableCell sx={cellSx}>{stats.dbNotInSheet}</TableCell>
      <TableCell sx={cellSx}>{stats.sheetNotInDb || '—'}</TableCell>
    </>
  );

  if (!apiData.length) {
    return (
      <Typography color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
        No withdrawal fund data for this date range
      </Typography>
    );
  }

  return (
    <Box
      sx={{
        overflowX: 'auto',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: 1.5,
        bgcolor: '#121218',
      }}
    >
      <Table size="small" stickyHeader>
        <TableHead>
          <TableRow>
            {[
              '#',
              'Type / Provider / MID',
              'Handled By',
              'Total Amount',
              'Count',
              'Matched',
              'Unmatched (vs last sheet)',
              'Txn in Acc. Statement not in system',
              'Action',
            ].map((h) => (
              <TableCell key={h} sx={headSx}>
                {h}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          <TableRow sx={{ bgcolor: 'rgba(255,159,10,0.12)' }}>
            <TableCell sx={cellSx} />
            <TableCell sx={cellSx}>
              <strong>Complete</strong>
            </TableCell>
            <TableCell sx={cellSx} />
            {totalCells(completeTotals)}
            <TableCell sx={cellSx} />
          </TableRow>

          {apiData.map((typeItem, typeIndex) => {
            const isTypeOpen = openTypeIndex === typeIndex;
            const typeTotals = statsOfType(typeItem);
            return (
              <Fragment key={typeItem.type}>
                <TableRow
                  hover
                  onClick={() => setOpenTypeIndex(isTypeOpen ? null : typeIndex)}
                  sx={{ cursor: 'pointer', bgcolor: 'rgba(255,159,10,0.08)' }}
                >
                  <TableCell sx={cellSx}>{typeIndex + 1}</TableCell>
                  <TableCell sx={cellSx}>
                    <strong>{String(typeItem.type).toUpperCase()}</strong>{' '}
                    {isTypeOpen ? '▲' : '▼'}
                  </TableCell>
                  <TableCell sx={cellSx} />
                  {totalCells(typeTotals)}
                  <TableCell sx={cellSx} />
                </TableRow>

                {isTypeOpen
                  ? typeItem.providers?.map((provider, pIndex) => {
                      const providerKey = `${typeIndex}-${pIndex}`;
                      const isProviderOpen = openProviderIndex === providerKey;
                      const mids = getAllMids(provider.gatewayNames);
                      const providerTotals = statsOfProvider(provider.gatewayNames);
                      return (
                        <Fragment key={providerKey}>
                          <TableRow
                            hover
                            onClick={() =>
                              void handleProviderClick(providerKey, provider.gatewayNames)
                            }
                            sx={{ cursor: 'pointer', bgcolor: 'rgba(255,255,255,0.03)' }}
                          >
                            <TableCell sx={cellSx} />
                            <TableCell sx={cellSx}>
                              {provider.withdrewalProviderName} {isProviderOpen ? '▲' : '▼'}
                            </TableCell>
                            <TableCell sx={cellSx}>{handledByOfMids(mids)}</TableCell>
                            {totalCells(providerTotals)}
                            <TableCell sx={cellSx}>
                              {loadingProviders[providerKey] ? (
                                <CircularProgress size={14} sx={{ color: '#ff9f0a' }} />
                              ) : null}
                            </TableCell>
                          </TableRow>

                          {isProviderOpen
                            ? mids.map((mid) => {
                                const payload = getPayload(mid.mid);
                                const midTotals = statsOfMid(mid);
                                const bankSheet = mid.bankSheet;
                                const hasBank = Boolean(bankSheet);
                                const latestUploadLabel = formatWithdrawalFundUploadAt(
                                  bankSheet?.latestUploadAt,
                                );
                                const providerName = provider.withdrewalProviderName;

                                return (
                                  <TableRow key={`${providerKey}-${mid.mid}`} hover>
                                    <TableCell sx={cellSx} />
                                    <TableCell
                                      sx={{ ...cellSx, cursor: 'pointer', color: '#ff9f0a' }}
                                      onClick={() => openMidDocs(mid, providerName, 'all')}
                                    >
                                      {mid.mid}
                                      {latestUploadLabel ? (
                                        <Typography
                                          component="div"
                                          sx={{ fontSize: 11, color: 'text.secondary', mt: 0.25 }}
                                        >
                                          Last sheet: {latestUploadLabel}
                                        </Typography>
                                      ) : hasBank ? (
                                        <Typography
                                          component="div"
                                          sx={{ fontSize: 11, color: 'text.secondary', mt: 0.25 }}
                                        >
                                          Last sheet: —
                                        </Typography>
                                      ) : null}
                                    </TableCell>
                                    <TableCell sx={cellSx}>
                                      {formatWithdrawalFundHandledBy(
                                        peopleFromWithdrawalFundMid(mid),
                                      )}
                                    </TableCell>
                                    <TableCell sx={cellSx}>{midTotals.totalAmount}</TableCell>
                                    <TableCell sx={cellSx}>{midTotals.count}</TableCell>
                                    <TableCell
                                      sx={{ ...cellSx, cursor: 'pointer' }}
                                      onClick={() => {
                                        if (hasBank) {
                                          openMidDocs(mid, providerName, 'matched');
                                          return;
                                        }
                                        navigate('/withdraw-user-data', {
                                          state: {
                                            type: 'filterRecord',
                                            key: 'bothInSheetAndDb',
                                            record: payload,
                                          },
                                        });
                                      }}
                                    >
                                      {midTotals.matched}
                                    </TableCell>
                                    <TableCell
                                      sx={{ ...cellSx, cursor: 'pointer' }}
                                      onClick={() => {
                                        if (hasBank) {
                                          openMidDocs(mid, providerName, 'unmatched');
                                          return;
                                        }
                                        navigate('/withdraw-user-data', {
                                          state: {
                                            type: 'filterRecord',
                                            key: 'dbButNotInSheet',
                                            record: payload,
                                          },
                                        });
                                      }}
                                    >
                                      {midTotals.dbNotInSheet}
                                      {hasBank ? (
                                        <Typography
                                          component="div"
                                          sx={{ fontSize: 11, color: 'text.secondary', mt: 0.25 }}
                                        >
                                          vs last uploaded sheet
                                          {latestUploadLabel ? ` (${latestUploadLabel})` : ''}
                                        </Typography>
                                      ) : null}
                                    </TableCell>
                                    <TableCell
                                      sx={{
                                        ...cellSx,
                                        cursor: hasBank ? 'default' : 'pointer',
                                      }}
                                      onClick={() => {
                                        if (hasBank) return;
                                        navigate('/withdraw-user-data', {
                                          state: {
                                            type: 'filterRecord',
                                            key: 'sheetButNotInDb',
                                            record: payload,
                                          },
                                        });
                                      }}
                                    >
                                      {hasBank ? '—' : midTotals.sheetNotInDb}
                                    </TableCell>
                                    <TableCell sx={cellSx}>
                                      <IconButton
                                        size="small"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onUpload(providerName, mid.mid);
                                        }}
                                        sx={{ color: '#ff9f0a' }}
                                      >
                                        <UploadIcon fontSize="small" />
                                      </IconButton>
                                    </TableCell>
                                  </TableRow>
                                );
                              })
                            : null}
                        </Fragment>
                      );
                    })
                  : null}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </Box>
  );
}
