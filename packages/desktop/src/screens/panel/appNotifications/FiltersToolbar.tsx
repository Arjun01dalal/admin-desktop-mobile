/**
 * Date / source / gateway / MID filters for App Notifications.
 */
import {
  Autocomplete,
  Button,
  MenuItem,
  Paper,
  Stack,
  TextField,
} from '@mui/material';
import { APP_NOTIF_PAGE_SIZES } from '@astro/shared';
import { fieldSx } from '@/screens/panel/transactions/shared';

export type FiltersToolbarProps = {
  fromDate: string;
  toDate: string;
  source: string;
  gatewayName: string;
  mid: string;
  itemsPerPage: number;
  loading: boolean;
  sourceOptions: string[];
  gatewayOptions: string[];
  midOptions: string[];
  onFromDateChange: (v: string) => void;
  onToDateChange: (v: string) => void;
  onSourceChange: (v: string) => void;
  onGatewayChange: (v: string) => void;
  onMidChange: (v: string) => void;
  onItemsPerPageChange: (v: number) => void;
  onSearch: () => void;
};

export function FiltersToolbar({
  fromDate,
  toDate,
  source,
  gatewayName,
  mid,
  itemsPerPage,
  loading,
  sourceOptions,
  gatewayOptions,
  midOptions,
  onFromDateChange,
  onToDateChange,
  onSourceChange,
  onGatewayChange,
  onMidChange,
  onItemsPerPageChange,
  onSearch,
}: FiltersToolbarProps) {
  return (
    <Paper variant="outlined" sx={{ p: 1.5 }}>
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
        <TextField
          label="From"
          type="date"
          size="small"
          value={fromDate}
          onChange={(e) => onFromDateChange(e.target.value)}
          InputLabelProps={{ shrink: true }}
          sx={{ ...fieldSx, width: 150 }}
        />
        <TextField
          label="To"
          type="date"
          size="small"
          value={toDate}
          onChange={(e) => onToDateChange(e.target.value)}
          InputLabelProps={{ shrink: true }}
          sx={{ ...fieldSx, width: 150 }}
        />
        <TextField
          select
          label="Source"
          size="small"
          value={source}
          onChange={(e) => onSourceChange(e.target.value)}
          sx={{ ...fieldSx, width: 140 }}
        >
          <MenuItem value="">All Sources</MenuItem>
          {sourceOptions.map((opt) => (
            <MenuItem key={opt} value={opt}>
              {opt}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Gateway Name"
          size="small"
          value={gatewayName}
          onChange={(e) => onGatewayChange(e.target.value)}
          sx={{ ...fieldSx, width: 180 }}
        >
          <MenuItem value="">All Gateways</MenuItem>
          {gatewayOptions.map((opt) => (
            <MenuItem key={opt} value={opt}>
              {opt}
            </MenuItem>
          ))}
        </TextField>
        <Autocomplete
          size="small"
          options={midOptions}
          value={mid || null}
          onChange={(_e, value) => onMidChange(value || '')}
          renderInput={(params) => (
            <TextField {...params} label="MID" placeholder="All MIDs" sx={fieldSx} />
          )}
          sx={{ width: 180, minWidth: 160 }}
          clearOnEscape
          ListboxProps={{ style: { maxHeight: 280 } }}
        />
        <TextField
          select
          label="Per page"
          size="small"
          value={itemsPerPage}
          onChange={(e) => onItemsPerPageChange(Number(e.target.value) || 10)}
          sx={{ ...fieldSx, width: 110 }}
        >
          {APP_NOTIF_PAGE_SIZES.map((n) => (
            <MenuItem key={n} value={n}>
              {n}
            </MenuItem>
          ))}
        </TextField>
        <Button
          variant="contained"
          disabled={loading}
          onClick={onSearch}
          sx={{ textTransform: 'none', fontWeight: 800, height: 40 }}
        >
          {loading ? 'Searching…' : 'Search'}
        </Button>
      </Stack>
    </Paper>
  );
}
