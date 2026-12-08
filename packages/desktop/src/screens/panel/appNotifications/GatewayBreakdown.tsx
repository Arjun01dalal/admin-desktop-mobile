/**
 * Gateway-wise horizontal breakdown cards (admin AppNotifications parity).
 */
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import { formatNotifAmount, type AppNotificationBreakdownRow } from '@astro/shared';

export type GatewayBreakdownProps = {
  rows: AppNotificationBreakdownRow[];
  gatewayName: string;
  mid: string;
  isLight: boolean;
  onSelectGateway: (gateway: string) => void;
  onSelectMid: (gateway: string, mid: string) => void;
  onClearFilters: () => void;
};

export function GatewayBreakdown({
  rows,
  gatewayName,
  mid,
  isLight,
  onSelectGateway,
  onSelectMid,
  onClearFilters,
}: GatewayBreakdownProps) {
  if (!rows.length) return null;

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 1.75,
        borderRadius: 2.5,
        bgcolor: isLight ? '#f4f7fb' : 'rgba(255,255,255,0.03)',
        borderColor: isLight ? '#e6ebf2' : 'divider',
        boxShadow: isLight
          ? '0 1px 2px rgba(21,32,51,0.04), 0 8px 20px rgba(21,32,51,0.04)'
          : 'none',
      }}
    >
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        sx={{ mb: 1.5 }}
        gap={1}
      >
        <Stack direction="row" alignItems="center" gap={1} minWidth={0}>
          <Box
            sx={{
              width: 28,
              height: 28,
              borderRadius: 1.25,
              display: 'grid',
              placeItems: 'center',
              bgcolor: isLight ? '#fff4e8' : 'rgba(237,108,2,0.18)',
              color: isLight ? '#c56f14' : '#ffb74d',
              border: '1px solid',
              borderColor: isLight ? '#f0c48a' : 'rgba(237,108,2,0.35)',
              flexShrink: 0,
            }}
          >
            <AccountTreeOutlinedIcon sx={{ fontSize: 16 }} />
          </Box>
          <Box minWidth={0}>
            <Typography variant="subtitle2" fontWeight={800} letterSpacing="0.02em" lineHeight={1.2}>
              Gateway Wise
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Tap a card to filter · {rows.length} groups
            </Typography>
          </Box>
        </Stack>
        {gatewayName || mid ? (
          <Button
            size="small"
            variant="text"
            onClick={onClearFilters}
            sx={{ textTransform: 'none', fontWeight: 700, flexShrink: 0 }}
          >
            Clear filters
          </Button>
        ) : null}
      </Stack>

      <Box
        sx={{
          position: 'relative',
          mx: -0.25,
          '&::after': {
            content: '""',
            pointerEvents: 'none',
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 6,
            width: 28,
            background: isLight
              ? 'linear-gradient(90deg, transparent, #f4f7fb)'
              : 'linear-gradient(90deg, transparent, rgba(0,0,0,0.25))',
          },
        }}
      >
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'nowrap',
            gap: 1.25,
            overflowX: 'auto',
            overflowY: 'hidden',
            pb: 0.75,
            px: 0.25,
            scrollbarWidth: 'thin',
            '&::-webkit-scrollbar': { height: 6 },
            '&::-webkit-scrollbar-thumb': {
              bgcolor: isLight ? '#c9d2e0' : 'rgba(255,255,255,0.2)',
              borderRadius: 999,
            },
          }}
        >
          {rows.map((row) => {
            const activeGateway =
              gatewayName.trim().toLowerCase() === row.label.toLowerCase() &&
              row.label !== 'Unassigned';
            return (
              <Box
                key={row.key}
                role="button"
                tabIndex={0}
                onClick={() => {
                  const next = activeGateway ? '' : row.label === 'Unassigned' ? '' : row.label;
                  onSelectGateway(next);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    (e.currentTarget as HTMLElement).click();
                  }
                }}
                sx={{
                  flex: '0 0 300px',
                  width: 300,
                  maxWidth: 300,
                  p: 1.5,
                  borderRadius: 2,
                  border: '1px solid',
                  borderColor: activeGateway
                    ? isLight
                      ? '#e0a35a'
                      : 'rgba(237,108,2,0.65)'
                    : isLight
                      ? '#e6ebf2'
                      : 'divider',
                  bgcolor: activeGateway
                    ? isLight
                      ? '#fffaf4'
                      : 'rgba(237,108,2,0.12)'
                    : isLight
                      ? '#fff'
                      : 'background.paper',
                  boxShadow: activeGateway
                    ? isLight
                      ? '0 0 0 3px rgba(224,138,44,0.18), 0 8px 18px rgba(197,111,20,0.1)'
                      : '0 0 0 2px rgba(237,108,2,0.35)'
                    : isLight
                      ? '0 1px 2px rgba(21,32,51,0.04)'
                      : 'none',
                  cursor: 'pointer',
                  transition: 'border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease',
                  '&:hover': {
                    borderColor: isLight ? '#f0c48a' : 'rgba(237,108,2,0.45)',
                    transform: 'translateY(-1px)',
                    boxShadow: isLight
                      ? '0 8px 18px rgba(21,32,51,0.08)'
                      : '0 8px 18px rgba(0,0,0,0.25)',
                  },
                }}
              >
                <Stack direction="row" gap={0.75} alignItems="flex-start" minWidth={0}>
                  <StorefrontOutlinedIcon
                    sx={{
                      fontSize: 16,
                      mt: '2px',
                      color: activeGateway
                        ? isLight
                          ? '#c56f14'
                          : '#ffb74d'
                        : 'text.secondary',
                      flexShrink: 0,
                    }}
                  />
                  <Typography
                    variant="body2"
                    fontWeight={800}
                    title={row.label}
                    sx={{
                      fontSize: 12.5,
                      lineHeight: 1.35,
                      wordBreak: 'break-word',
                      minWidth: 0,
                    }}
                  >
                    {row.label}
                  </Typography>
                </Stack>

                <Stack direction="row" gap={0.75} sx={{ mt: 1.25 }} flexWrap="wrap" useFlexGap>
                  <MetricPill
                    label="COUNT"
                    value={String(row.count)}
                    isLight={isLight}
                    tone="accent"
                  />
                  <MetricPill
                    label="AMOUNT"
                    value={`₹${formatNotifAmount(row.totalAmount)}`}
                    isLight={isLight}
                    tone="info"
                  />
                </Stack>

                {row.nested.length ? (
                  <Box sx={{ mt: 1.25, pt: 1.25, borderTop: '1px dashed', borderColor: 'divider' }}>
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      sx={{ mb: 0.75 }}
                    >
                      <Typography
                        variant="caption"
                        fontWeight={800}
                        color="text.secondary"
                        sx={{ letterSpacing: '0.05em', textTransform: 'uppercase', fontSize: 10 }}
                      >
                        MID breakdown
                      </Typography>
                      <Typography variant="caption" color="text.secondary" fontWeight={700}>
                        {row.nested.length}
                      </Typography>
                    </Stack>
                    <Box
                      component="ul"
                      sx={{
                        listStyle: 'none',
                        m: 0,
                        p: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 0.25,
                        maxHeight: 132,
                        overflowY: 'auto',
                        pr: 0.25,
                        scrollbarWidth: 'thin',
                      }}
                    >
                      {row.nested.map((nested, i) => {
                        const midActive = mid.trim() === nested.label;
                        return (
                          <Box
                            key={`${nested.label}-${i}`}
                            component="li"
                            onClick={(e) => {
                              e.stopPropagation();
                              const nextGateway =
                                row.label !== 'Unassigned' ? row.label : gatewayName;
                              const nextMid = midActive ? '' : nested.label;
                              onSelectMid(nextGateway, nextMid);
                            }}
                            sx={{
                              display: 'grid',
                              gridTemplateColumns:
                                'minmax(0,1fr) minmax(28px,max-content) minmax(68px,max-content)',
                              alignItems: 'center',
                              columnGap: 1.25,
                              px: 0.75,
                              py: 0.5,
                              borderRadius: 1,
                              cursor: 'pointer',
                              bgcolor: midActive
                                ? isLight
                                  ? 'rgba(29,79,145,0.08)'
                                  : 'rgba(59,130,246,0.16)'
                                : 'transparent',
                              '&:hover': {
                                bgcolor: isLight
                                  ? 'rgba(21,32,51,0.04)'
                                  : 'rgba(255,255,255,0.05)',
                              },
                            }}
                          >
                            <Typography
                              variant="caption"
                              noWrap
                              title={`MID: ${nested.label}`}
                              sx={{
                                minWidth: 0,
                                fontWeight: midActive ? 800 : 600,
                                color: midActive
                                  ? isLight
                                    ? '#1d4f91'
                                    : '#93c5fd'
                                  : 'text.secondary',
                              }}
                            >
                              {nested.label}
                            </Typography>
                            <Typography
                              variant="caption"
                              fontWeight={700}
                              sx={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}
                            >
                              {nested.count}
                            </Typography>
                            <Typography
                              variant="caption"
                              fontWeight={800}
                              sx={{
                                textAlign: 'right',
                                color: isLight ? '#1d4f91' : '#93c5fd',
                                fontVariantNumeric: 'tabular-nums',
                              }}
                            >
                              ₹{formatNotifAmount(nested.totalAmount)}
                            </Typography>
                          </Box>
                        );
                      })}
                    </Box>
                  </Box>
                ) : null}
              </Box>
            );
          })}
        </Box>
      </Box>
    </Paper>
  );
}

function MetricPill({
  label,
  value,
  isLight,
  tone,
}: {
  label: string;
  value: string;
  isLight: boolean;
  tone: 'accent' | 'info';
}) {
  const accent = tone === 'accent';
  return (
    <Box
      title={label}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.5,
        px: 1,
        py: '3px',
        borderRadius: 999,
        bgcolor: accent
          ? isLight
            ? '#fff4e5'
            : 'rgba(237,108,2,0.2)'
          : isLight
            ? '#eaf2ff'
            : 'rgba(59,130,246,0.2)',
        color: accent
          ? isLight
            ? '#b45309'
            : '#ffb74d'
          : isLight
            ? '#1d4f91'
            : '#93c5fd',
        border: '1px solid',
        borderColor: accent
          ? isLight
            ? '#fde6c8'
            : 'rgba(237,108,2,0.3)'
          : isLight
            ? '#d6e4ff'
            : 'rgba(59,130,246,0.3)',
      }}
    >
      <Typography
        component="span"
        sx={{ fontSize: 9, fontWeight: 800, letterSpacing: '0.06em', opacity: 0.8 }}
      >
        {label}
      </Typography>
      <Typography
        component="span"
        sx={{
          fontSize: 12,
          fontWeight: 900,
          lineHeight: 1.2,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {value}
      </Typography>
    </Box>
  );
}
