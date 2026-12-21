export interface ProfileRecord {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  about: string;
}

export type ProfileInput = Pick<ProfileRecord, 'id' | 'username' | 'display_name' | 'about'>;

export interface ProfileStore {
  findById(id: string): Promise<ProfileRecord | null>;
  createIfMissing(profile: ProfileInput): Promise<ProfileRecord>;
}

export function defaultProfileUsername(userId: string) {
  return `user_${userId.replace(/-/g, '').slice(0, 19)}`;
}

export function isIncompleteProfile(profile: ProfileRecord, userId: string) {
  return profile.username === defaultProfileUsername(userId);
}

export async function loadOrEnsureProfile(
  userId: string,
  displayName: string | undefined,
  store: ProfileStore,
): Promise<ProfileRecord> {
  const existing = await store.findById(userId);
  if (existing) return existing;

  const profile: ProfileInput = {
    id: userId,
    username: defaultProfileUsername(userId),
    display_name: displayName?.trim().slice(0, 60) || 'Tchat user',
    about: '',
  };
  return store.createIfMissing(profile);
}
