/** Dashboard / Call / Call Start — shared orange pill hero actions. */

import type { ReactNode } from 'react';

import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import PhoneInTalkOutlinedIcon from '@mui/icons-material/PhoneInTalkOutlined';
import PlayArrowOutlinedIcon from '@mui/icons-material/PlayArrowOutlined';
import { Button, Stack, Tooltip } from '@mui/material';
import { gtelHeroBtnSx } from './styles';

export type GtelHeroActionId = 'dashboard' | 'call' | 'callStart';

type ActionDef = {
  id: GtelHeroActionId;
  label: string;
  icon: ReactNode;
  show: boolean;
  onClick: () => void;
  disabled?: boolean;
  title?: string;
};

const ICONS: Record<GtelHeroActionId, ReactNode> = {
  dashboard: <DashboardOutlinedIcon sx={{ fontSize: 18 }} />,
  call: <PhoneInTalkOutlinedIcon sx={{ fontSize: 18 }} />,
  callStart: <PlayArrowOutlinedIcon sx={{ fontSize: 18 }} />,
};

type Props = {
  showDashboard?: boolean;
  showCall?: boolean;
  onDashboard?: () => void;
  onCall?: () => void;
  onCallStart?: () => void;
  callDisabled?: boolean;
  callDisabledTitle?: string;
};

export function GtelHeroActions({
  showDashboard = false,
  showCall = false,
  onDashboard,
  onCall,
  onCallStart,
  callDisabled = false,
  callDisabledTitle,
}: Props) {
  const actions: ActionDef[] = (
    [
      {
        id: 'dashboard' as const,
        label: 'Dashboard',
        icon: ICONS.dashboard,
        show: showDashboard && Boolean(onDashboard),
        onClick: () => onDashboard?.(),
      },
      {
        id: 'call' as const,
        label: callDisabled ? 'On Break' : 'Call',
        icon: ICONS.call,
        show: showCall && Boolean(onCall),
        onClick: () => onCall?.(),
        disabled: callDisabled,
        title: callDisabledTitle,
      },
      {
        id: 'callStart' as const,
        label: callDisabled ? 'On Break' : 'Call Start',
        icon: ICONS.callStart,
        show: showCall && Boolean(onCallStart),
        onClick: () => onCallStart?.(),
        disabled: callDisabled,
        title: callDisabledTitle,
      },
    ] satisfies ActionDef[]
  ).filter((a) => a.show);

  if (!actions.length) return null;

  return (
    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
      {actions.map((action) => {
        const btn = (
          <Button
            key={action.id}
            variant="contained"
            disableElevation
            disabled={action.disabled}
            startIcon={action.icon}
            onClick={action.onClick}
            sx={gtelHeroBtnSx}
          >
            {action.label}
          </Button>
        );
        return action.title ? (
          <Tooltip key={action.id} title={action.title}>
            <span>{btn}</span>
          </Tooltip>
        ) : (
          btn
        );
      })}
    </Stack>
  );
}
