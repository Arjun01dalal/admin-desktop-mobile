/** Styles for WebRegisteredUsersScreen. */
import { makeStyles } from '../../../styles/common';
import { colors, radius, spacing } from '../../../theme';

export const styles = makeStyles({
  filterWrap: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing(3),
    gap: spacing(2),
    marginTop: spacing(3),
  },
  chipsRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: spacing(2),
    alignItems: 'center' as const,
  },
  chipsLabel: { color: colors.muted, fontSize: 11, fontWeight: '600' as const },
  chip: {
    paddingHorizontal: spacing(3),
    paddingVertical: spacing(1.5),
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: { color: colors.muted, fontSize: 12, fontWeight: '600' as const },
  chipTextActive: { color: colors.primaryForeground, fontWeight: '700' as const },
  dateRow: {
    flexDirection: 'row' as const,
    gap: spacing(2),
  },
  dateField: {
    flex: 1,
    minWidth: 0,
  },
  dateLabel: { color: colors.muted, fontSize: 11, fontWeight: '600' as const, marginBottom: 4 },
  dateInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing(2.5),
    paddingVertical: spacing(2),
    color: colors.foreground,
    backgroundColor: colors.surfaceAlt,
    fontSize: 13,
  },
  perPageRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: spacing(2),
    marginTop: spacing(3),
    marginBottom: spacing(3),
  },
  cardSplitRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: spacing(2),
    marginBottom: spacing(0.5),
  },
  cardSplitLeft: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600' as const,
    flex: 1,
    minWidth: 0,
  },
  cardSplitRight: {
    color: colors.foreground,
    fontSize: 11,
    fontWeight: '700' as const,
    flexShrink: 0,
    textAlign: 'right' as const,
  },
  playedPill: {
    alignSelf: 'flex-start' as const,
    backgroundColor: 'rgba(79,195,247,0.16)',
    borderRadius: 999,
    paddingHorizontal: spacing(2),
    paddingVertical: spacing(0.5),
  },
  playedPillText: { color: '#4fc3f7', fontSize: 11, fontWeight: '800' as const },
});
