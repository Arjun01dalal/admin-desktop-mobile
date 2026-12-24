import { describe, expect, it } from 'vitest';
import {
  buildC2cCampaignListQuery,
  extractC2cCampaignList,
  extractC2cNextCampaignCall,
  formatC2cAssignedLabel,
  hydrateC2cNextCampaignCall,
  isC2cLeadCampaign,
  mergeC2cNextCampaignCall,
  normalizeC2cCampaign,
} from './c2cCampaign';

describe('isC2cLeadCampaign', () => {
  it('detects isLead flag', () => {
    expect(isC2cLeadCampaign({ isLead: true })).toBe(true);
    expect(isC2cLeadCampaign({ isLead: false })).toBe(false);
    expect(isC2cLeadCampaign(null)).toBe(false);
  });
});

describe('normalizeC2cCampaign', () => {
  it('marks type=lead as isLead', () => {
    const campaign = normalizeC2cCampaign({
      _id: 'abc',
      campaignName: 'Lead A',
      type: 'lead',
      isActive: true,
      callers: [],
      data: { total: 1, pending: 1, assigned: 0, completed: 0 },
    });
    expect(campaign.isLead).toBe(true);
    expect(campaign._id).toBe('abc');
  });
});

describe('formatC2cAssignedLabel', () => {
  it('formats object assignee', () => {
    expect(formatC2cAssignedLabel({ name: 'Arjun', empCode: '701' })).toBe('Arjun (701)');
  });
  it('returns empty for missing', () => {
    expect(formatC2cAssignedLabel(null)).toBe('');
  });
});

describe('extractC2cCampaignList', () => {
  it('normalizes nested data list + total', () => {
    const parsed = extractC2cCampaignList({
      data: {
        items: [
          {
            _id: 'c1',
            campaignName: 'Zone A',
            isActive: true,
            callers: [],
            data: { total: 3, pending: 1, assigned: 1, completed: 1 },
          },
        ],
        total: 12,
      },
    });
    expect(parsed.items).toHaveLength(1);
    expect(parsed.items[0]?._id).toBe('c1');
    expect(parsed.total).toBe(12);
  });
});

describe('extractC2cNextCampaignCall', () => {
  it('reads last activity from engagement and nested wallet fields', () => {
    const parsed = extractC2cNextCampaignCall({
      campaignData: {
        _id: 'cd1',
        userId: 'u1',
        userMobile: '9876543210',
        name: 'Dharmendra_Yadav',
        clientName: 'SM',
        createdAt: '2026-12-14T11:24:00.000Z',
        user: {
          engagement: [{ date: '2026-01-02T10:00:00.000Z' }, { date: '2026-03-04T11:12:00.000Z' }],
          balance: 120,
          bonusWalletBalance: 15,
          createdOn: '2025-06-01T00:00:00.000Z',
        },
      },
    });
    expect(parsed?.campaignDataId).toBe('cd1');
    expect(parsed?.userId).toBe('u1');
    expect(parsed?.lastActivity).toBe('2026-03-04T11:12:00.000Z');
    expect(parsed?.balance).toBe(120);
    expect(parsed?.bonusBalance).toBe(15);
    expect(parsed?.createdAt).toBe('2025-06-01T00:00:00.000Z');
  });

  it('ignores campaign-lead createdAt when nested user createdOn is missing', () => {
    const parsed = extractC2cNextCampaignCall({
      campaignData: {
        _id: 'cd1',
        userId: 'u1',
        userMobile: '9876543210',
        status: 'pending',
        assignedAt: '2026-12-14T11:24:00.000Z',
        createdAt: '2026-12-14T11:24:00.000Z',
        snapshot: { name: 'K_k_thakur', clientName: 'SG' },
      },
    });
    expect(parsed?.createdAt).toBeUndefined();
  });

  it('prefers live.createdOn over campaign createdAt', () => {
    const parsed = extractC2cNextCampaignCall({
      campaignData: {
        _id: 'cd1',
        userId: '68da7f59c2839adff5ce0641',
        userMobile: '9876543210',
        createdAt: '2026-12-14T11:24:00.000Z',
        live: { createdOn: '2025-09-29T12:45:13.000Z' },
      },
    });
    expect(parsed?.createdAt).toBe('2025-09-29T12:45:13.000Z');
  });
});

describe('mergeC2cNextCampaignCall', () => {
  it('fills missing lead fields from a getAll user row', () => {
    const next = extractC2cNextCampaignCall({
      _id: 'cd1',
      userId: 'u1',
      mobile: '9876543210',
      name: 'Ram',
      clientName: 'SM',
      status: 'pending',
      createdAt: '2026-12-14T11:24:00.000Z',
      snapshot: { name: 'Ram' },
    });
    expect(next).toBeTruthy();
    const merged = mergeC2cNextCampaignCall(next!, {
      user: [
        {
          _id: 'u1',
          engagement: [{ date: '2026-05-01T08:00:00.000Z' }],
          balance: 40,
          bonusBalance: 7,
          createdOn: '2024-12-12T00:00:00.000Z',
        },
      ],
    });
    expect(merged.lastActivity).toBe('2026-05-01T08:00:00.000Z');
    expect(merged.balance).toBe(40);
    expect(merged.bonusBalance).toBe(7);
    expect(merged.createdAt).toBe('2024-12-12T00:00:00.000Z');
  });
});

describe('hydrateC2cNextCampaignCall', () => {
  it('merges encrypted user and wallet summary when next-call omits fields', async () => {
    const next = extractC2cNextCampaignCall({
      _id: 'cd1',
      userId: 'u9',
      mobile: '9999999999',
      name: 'Sita',
      status: 'pending',
      createdAt: '2026-12-14T11:24:00.000Z',
      snapshot: { name: 'Sita' },
    });
    const hydrated = await hydrateC2cNextCampaignCall(next!, {
      fetchEncryptedUser: async () => ({
        payload: {
          createdOn: '2023-01-01T00:00:00.000Z',
          activeUser: '2026-02-02T01:02:03.000Z',
        },
      }),
      fetchWalletSummary: async () => ({
        payload: {
          balance: 88,
          bonusWalletBalance: 3,
          createdAt: '2026-12-14T11:24:00.000Z',
        },
      }),
    });
    expect(hydrated.lastActivity).toBe('2026-02-02T01:02:03.000Z');
    expect(hydrated.createdAt).toBe('2023-01-01T00:00:00.000Z');
    expect(hydrated.balance).toBe(88);
    expect(hydrated.bonusBalance).toBe(3);
  });
});

describe('buildC2cCampaignListQuery', () => {
  it('includes search and isActive when set', () => {
    const q = buildC2cCampaignListQuery({
      pageNo: 3,
      itemsPerPage: 25,
      search: 'zone',
      isActive: true,
    });
    expect(q).toEqual({
      pageNo: 3,
      itemsPerPage: 25,
      search: 'zone',
      isActive: true,
    });
  });
});
