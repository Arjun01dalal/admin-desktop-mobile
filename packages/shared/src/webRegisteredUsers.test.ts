import { describe, expect, it } from 'vitest';
import {
  buildWebRegisteredUsersPayload,
  emptyWebRegisteredUsersFilters,
  parseWebRegisteredUsersResponse,
} from './webRegisteredUsers';

describe('webRegisteredUsers', () => {
  it('omits empty filters so the list is not zeroed out', () => {
    expect(
      buildWebRegisteredUsersPayload({
        startDate: '2026-12-15',
        endDate: '2026-12-24',
        pageNo: 1,
        itemsPerPage: 10,
        filter: emptyWebRegisteredUsersFilters(),
      }),
    ).toEqual({
      startDate: '2026-12-15',
      endDate: '2026-12-24',
      pageNo: 1,
      itemsPerPage: 10,
    });
  });

  it('sends only the filters the user actually set', () => {
    expect(
      buildWebRegisteredUsersPayload({
        startDate: '2026-12-01',
        endDate: '2026-12-19',
        pageNo: 1,
        itemsPerPage: 10,
        filter: {
          ...emptyWebRegisteredUsersFilters(),
          name: '  Riya ',
          played: 'E',
          min: '0',
          max: '100000',
        },
      }),
    ).toEqual({
      startDate: '2026-12-01',
      endDate: '2026-12-19',
      pageNo: 1,
      itemsPerPage: 10,
      filter: {
        name: 'Riya',
        played: 'E',
        min: 0,
        max: 100000,
      },
    });
  });

  it('parses nested payload items and totals', () => {
    expect(
      parseWebRegisteredUsersResponse(
        {
          payload: {
            items: [
              {
                _id: 'u1',
                name: 'Riya',
                mobile: '9999999999',
                city: 'Pune',
                state: 'Maharashtra',
                clientName: 'OS',
                played: ['E', 'C'],
                balance: 1200,
                createdOn: '2026-12-24T10:00:00.000Z',
              },
            ],
            total: 21,
            totalPages: 3,
          },
        },
        { pageNo: 1, itemsPerPage: 10 },
      ),
    ).toEqual({
      items: [
        {
          _id: 'u1',
          name: 'Riya',
          mobile: '9999999999',
          email: '',
          city: 'Pune',
          state: 'Maharashtra',
          clientName: 'OS',
          played: 'E, C',
          balance: 1200,
          bonusWalletBalance: null,
          createdOn: '2026-12-24T10:00:00.000Z',
          activeUser: '',
          deviceType: '',
          empCode: '',
          blockUser: false,
        },
      ],
      total: 21,
      totalPages: 3,
    });
  });

  it('reads payload.list the same way the live panel does', () => {
    const parsed = parseWebRegisteredUsersResponse(
      {
        payload: {
          list: [{ _id: 'u2', name: 'Shailesh', mobile: '8347551648', clientName: 'OS' }],
          total: 20,
          totalPages: 2,
        },
      },
      { pageNo: 1, itemsPerPage: 10 },
    );
    expect(parsed.total).toBe(20);
    expect(parsed.items).toHaveLength(1);
    expect(parsed.items[0]?.name).toBe('Shailesh');
  });
});
