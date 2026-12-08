/** Shared auth / role flags for Gtel screens. */

import { useEffect, useMemo, useState } from 'react';

import {
  getRoleId,
  getRoleName,
  getSessionUser,
  hasPermission,
  isCallerRole,
  isFullAccessNavRole,
} from '@/auth/permissions';
import {
  canShowGtelC2c,
  canShowGtelMobile,
  getNumericExtension,
  isEmpCodeScopedCallerRole,
  isGtelCallerHeadDashboardRole,
} from '@astro/shared';

export function useGtelAuth() {
  // Re-read session when responsibilities / profile update (don't freeze empty mount).
  const [sessionTick, setSessionTick] = useState(0);
  useEffect(() => {
    const bump = () => setSessionTick((n) => n + 1);
    window.addEventListener('gcalc:user-updated', bump);
    return () => window.removeEventListener('gcalc:user-updated', bump);
  }, []);

  const admin = useMemo(() => getSessionUser(), [sessionTick]);
  const loginMobile = String(admin?.mobile || '').trim();
  const loginEmpCode = String(admin?.empCode || '').trim();
  const loginUserId = String(admin?._id || '').trim();
  const loginExtensionId = getNumericExtension(
    (admin as { extensionId?: unknown } | null)?.extensionId,
  );
  const roleId = getRoleId(admin) || String(admin?.Role_ID || '');
  const roleName = getRoleName(admin);
  // caller_new + caller_new_more_bot_record* — lock lists to own empCode.
  const isCallerNew = isEmpCodeScopedCallerRole(roleId, roleName);
  const isCaller = isCallerRole(admin);
  const shouldLockEmpCode = isCallerNew && Boolean(loginEmpCode);
  const lockEmpCode = (isCaller || isCallerNew) && Boolean(loginEmpCode);
  const restrictToAssignedCallers = isGtelCallerHeadDashboardRole(roleId);

  return {
    admin,
    loginMobile,
    loginEmpCode,
    loginUserId,
    loginExtensionId,
    roleId,
    isCallerNew,
    isCaller,
    shouldLockEmpCode,
    lockEmpCode,
    restrictToAssignedCallers,
    canShowMobile: canShowGtelMobile(admin),
    canShowC2c: canShowGtelC2c(admin),
    canShowGtelCalls: hasPermission('show_gtel_calls', admin),
    canShowGtelDashboard:
      hasPermission('show_gtel_dashboard', admin) || isFullAccessNavRole(admin),
    canShowAskAiBtn: hasPermission('show_ask_ai_btn', admin),
    canShowSuspiciousCall: hasPermission('show_suspicious_call', admin),
    canShowRecording: !isCaller,
  };
}
