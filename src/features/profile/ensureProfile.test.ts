import { describe, expect, it, vi } from 'vitest';
import { defaultProfileUsername, loadOrEnsureProfile, type ProfileRecord } from './ensureProfile';

describe('loadOrEnsureProfile', () => {
  it('creates a missing signed-in user profile and returns it on the next load', async () => {
    const rows = new Map<string, ProfileRecord>();
    const store = {
      findById: vi.fn(async (id: string) => rows.get(id) ?? null),
      createIfMissing: vi.fn(async (profile: Omit<ProfileRecord, 'avatar_url'>) => {
        const row = rows.get(profile.id) ?? { ...profile, avatar_url: null };
        rows.set(row.id, row);
        return row;
      }),
    };
    const userId = 'c0a80123-4567-489a-bcde-123456789abc';

    const created = await loadOrEnsureProfile(userId, ' New user ', store);
    const loaded = await loadOrEnsureProfile(userId, undefined, store);

    expect(created).toEqual({
      id: userId,
      username: defaultProfileUsername(userId),
      display_name: 'New user',
      avatar_url: null,
      about: '',
    });
    expect(loaded).toEqual(created);
    expect(store.createIfMissing).toHaveBeenCalledTimes(1);
  });
});
