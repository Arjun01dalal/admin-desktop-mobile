import { startTransition, useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { secureApi } from '@/api/secureClient';
import { useRequestGeneration } from '@/hooks/useRequestGeneration';
import type {
  ActiveStatusFilter,
  NewRegistrationFilter,
  NewRegistersAdmin,
  UserRow,
  UsersListResponse,
} from './types';
import { flattenUserRow, pickBalance, pickUserComesFrom } from './utils';

export type NewRegistersQueryFilters = {
  searchName: string;
  searchDpId: string;
  userComesFrom: string;
  searchBalance: string;
  appClientName: string;
  searchPlayInStatus: string;
  searchAccNo: string;
  searchAadharNo: string;
  searchEmail: string;
  searchCity: string;
  selectedState: string[];
  searchReferred: string;
  searchReferralCodeUser: string;
  searchMobile: string;
  showEmptyRecord: boolean;
  /** Match admin-panel-domains NewRegisterUsers toolbar filters. */
  activeStatus: ActiveStatusFilter;
  newRegistration: NewRegistrationFilter;
  otherState: boolean;
  nonPerforming: boolean;
};

/** Empty [] / blank string must not be sent as `app` — server then matches nothing. */
function resolveAppFilter(
  clientName?: string | string[],
  allotedApps?: string | string[],
): string | string[] | undefined {
  const raw = clientName || allotedApps;
  if (Array.isArray(raw)) {
    const apps = raw
      .map(String)
      .map((s) => s.trim())
      .filter(Boolean);
    return apps.length ? apps : undefined;
  }
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  return undefined;
}

function mapPlayStoreLead(row: Record<string, unknown>): UserRow {
  const mobile = String(row.mobileNo || row.mobile || '').trim();
  return {
    ...row,
    _id: String(row._id || row.userId || row.id || mobile || ''),
    name: String(row.name || row.userName || ''),
    mobile,
    clientName: String(row.clientName || ''),
    balance: Number(row.balance ?? 0) || 0,
    createdOn: String(row.createdOn || row.createdAt || row.date || ''),
    userComesFrom: String(row.userComesFrom || 'Play Store'),
    played: String(row.played || ''),
    userBankName: String(row.userBankName || ''),
    kyc: Boolean(row.kyc ?? false),
    accountNumber: String(row.accountNumber || ''),
    aadhaarNumber: String(row.aadhaarNumber || ''),
    email: String(row.email || ''),
    city: String(row.city || ''),
    state: String(row.state || ''),
    empCode: String(row.empCode || ''),
    isPlayStoreLead: true,
  };
}

function resolvePlayStoreList(body: unknown): {
  items: Record<string, unknown>[];
  total: number;
} {
  let root: unknown = body;
  if (root && typeof root === 'object' && !Array.isArray(root)) {
    const obj = root as Record<string, unknown>;
    if (obj.payload && typeof obj.payload === 'object') root = obj.payload;
    else if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) {
      root = obj.data;
    }
  }
  const payload =
    root && typeof root === 'object' && !Array.isArray(root)
      ? (root as Record<string, unknown>)
      : {};
  const rawItems =
    (Array.isArray(payload.data) && payload.data) ||
    (Array.isArray(payload.items) && payload.items) ||
    (Array.isArray(payload.users) && payload.users) ||
    (Array.isArray(root) ? root : []) ||
    [];
  const items = rawItems.filter(
    (item): item is Record<string, unknown> =>
      !!item && typeof item === 'object' && !Array.isArray(item),
  );
  const total =
    Number(payload.total ?? payload.totalCount ?? payload.count ?? items.length) ||
    items.length;
  return { items, total };
}

export function useNewRegistersQuery(
  admin: NewRegistersAdmin | null | undefined,
  page: number,
  itemsPerPage: number,
  startDate: string,
  endDate: string,
  columnFilters: NewRegistersQueryFilters,
  isPlayStoreLeads = false,
) {
  const [rows, setRows] = useState<UserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const { next, isCurrent, begin, end } = useRequestGeneration();

  const buildFilter = useCallback(() => {
    const f = columnFilters;
    const filter: Record<string, unknown> = {
      name: f.searchName || undefined,
      _id: f.searchDpId || undefined,
      userComesFrom: f.userComesFrom || undefined,
      balance: f.searchBalance ? Number(f.searchBalance) || undefined : undefined,
      clientName: f.appClientName || undefined,
      played: f.searchPlayInStatus || undefined,
      accountNumber: f.searchAccNo || undefined,
      aadhaarNumber: f.searchAadharNo || undefined,
      email: f.searchEmail || undefined,
      city: f.searchCity || undefined,
      referredCode: f.searchReferred || undefined,
      referralCodeUser: f.searchReferralCodeUser || undefined,
      mobile: f.searchMobile || undefined,
    };

    // Match reference: Other State clears multi-select and sends state:"other"
    if (f.otherState) {
      filter.state = 'other';
    } else if (f.selectedState.length > 0) {
      filter.state = f.selectedState;
    }

    if (f.activeStatus === 'Active') filter.active = true;
    else if (f.activeStatus === 'InActive') filter.active = false;

    if (f.nonPerforming) filter.nonPerforming = true;

    // empCode filter intentionally omitted — same as admin-panel-domains (commented out).

    return Object.fromEntries(
      Object.entries(filter).filter(([, v]) => v !== undefined && v !== ''),
    );
  }, [columnFilters]);

  const load = useCallback(
    async (pageNo = page) => {
      const gen = next();
      begin();
      setLoading(true);
      try {
        if (isPlayStoreLeads) {
          const body: Record<string, unknown> = {
            pageNo,
            itemsPerPage,
          };
          const clientName = String(columnFilters.appClientName || '').trim();
          const mobileNo = String(columnFilters.searchMobile || '')
            .replace(/\D/g, '')
            .trim();
          const name = String(columnFilters.searchName || '').trim();
          if (clientName) body.clientName = clientName;
          if (mobileNo) body.mobileNo = mobileNo;
          if (name) body.name = name;
          if (startDate.trim()) body.startDate = startDate.trim();
          if (endDate.trim()) body.endDate = endDate.trim();

          const res = await secureApi('users.playstoreGetAll', body);
          if (!isCurrent(gen)) return;
          if (!res.ok) {
            toast.error(res.message || 'Failed to load Play Store leads');
            setRows([]);
            setTotal(0);
            return;
          }
          const { items, total: apiTotal } = resolvePlayStoreList(res.data);
          const list = items.map(mapPlayStoreLead);
          startTransition(() => {
            setRows(list);
            setTotal(apiTotal || list.length);
          });
          return;
        }

        const payload: Record<string, unknown> = {
          itemsPerPage,
          pageNo,
          filter: buildFilter(),
          startDate,
          endDate,
          // Top-level flag — admin-panel-domains NewRegisterUsers
          newRegistration: columnFilters.newRegistration === 'True',
        };

        const app = resolveAppFilter(admin?.clientName, admin?.allotedApps);
        if (app) payload.app = app;

        const res = await secureApi<UsersListResponse>('users.getAll', payload);
        if (!isCurrent(gen)) return;

        if (!res.ok) {
          toast.error(res.message || 'Failed to load users');
          setRows([]);
          setTotal(0);
          return;
        }

        const data = (res.data || {}) as UsersListResponse & {
          payload?: UsersListResponse;
        };
        const nested =
          data.payload && typeof data.payload === 'object' && !Array.isArray(data.payload)
            ? data.payload
            : data;
        let list: UserRow[] = Array.isArray(res.data)
          ? (res.data as UserRow[])
          : nested.items ||
            nested.users ||
            (nested as { user?: UserRow[] }).user ||
            data.items ||
            data.users ||
            [];

        // Hoist nests + copy alt-key values onto Laxmi field names.
        list = list.map((row) => {
          const flat = { ...flattenUserRow(row) } as UserRow & Record<string, unknown>;
          if (!String(flat.name || '').trim()) {
            const altName = String(
              flat.userName || flat.username || flat.fullName || flat.FullName || '',
            ).trim();
            if (altName) flat.name = altName;
          }
          if (!String(flat.clientName || '').trim()) {
            const altApp = String(flat.appName || flat.app_name || '').trim();
            if (altApp) flat.clientName = altApp;
          }
          if (!String(flat.userComesFrom || '').trim()) {
            const picked = pickUserComesFrom(flat);
            if (picked !== 'Company') flat.userComesFrom = picked;
          }
          if (flat.balance == null || flat.balance === '') {
            const bal = pickBalance(flat);
            if (bal != null) flat.balance = bal;
          }
          return flat;
        });

        if (columnFilters.showEmptyRecord) {
          list = list.filter(
            (row) => !row.activeUser && !(row as { lastActivity?: unknown }).lastActivity,
          );
        }

        // accessibleStates client filter (reference parity)
        const states = admin?.accessibleStates?.map((s) => String(s).toLowerCase()) ?? [];
        if (states.length > 0) {
          list = list.filter((item) => states.includes(String(item?.state || '').toLowerCase()));
        }

        // Empty userComesFrom last — same as Laxmi NewRegisterUsers.
        list = [...list].sort((a, b) => {
          const valA = String(a.userComesFrom || '').trim();
          const valB = String(b.userComesFrom || '').trim();
          if (!valA && valB) return 1;
          if (valA && !valB) return -1;
          return valA.localeCompare(valB);
        });

        const apiTotal = Number(nested.total ?? nested.count ?? data.total ?? data.count ?? 0);
        startTransition(() => {
          setRows(list);
          setTotal(apiTotal || list.length);
        });
      } finally {
        end();
        if (isCurrent(gen)) setLoading(false);
      }
    },
    [
      page,
      itemsPerPage,
      startDate,
      endDate,
      admin?.clientName,
      admin?.allotedApps,
      admin?.accessibleStates,
      buildFilter,
      columnFilters.showEmptyRecord,
      columnFilters.newRegistration,
      columnFilters.appClientName,
      columnFilters.searchMobile,
      columnFilters.searchName,
      isPlayStoreLeads,
      isCurrent,
      next,
      begin,
      end,
    ],
  );

  useEffect(() => {
    void load(page);
    // Intentionally omit `load` / free-text column filters — Apply calls load(1).
    // Dates + toolbar toggles should refresh automatically.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
  }, [
    page,
    itemsPerPage,
    startDate,
    endDate,
    columnFilters.showEmptyRecord,
    columnFilters.activeStatus,
    columnFilters.newRegistration,
    columnFilters.otherState,
    columnFilters.nonPerforming,
    isPlayStoreLeads,
  ]);

  return { rows, setRows, total, loading, load };
}
