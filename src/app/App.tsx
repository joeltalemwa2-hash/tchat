import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AuthScreen } from '../features/auth/AuthScreen';
import { ChatWorkspace } from '../features/chats/ChatWorkspace';
import { ProfileSetup } from '../features/profile/ProfileSetup';
import { supabase } from '../lib/supabase';
import { isIncompleteProfile, loadOrEnsureProfile } from '../features/profile/ensureProfile';
import { useAuth } from './useAuth';

function SignedInApp() {
  const { session, signOut } = useAuth();
  const { t } = useTranslation();
  const user = session!.user;
  const profileQuery = useQuery({
    queryKey: ['profile', user.id],
    queryFn: async () => {
      if (!supabase) throw new Error(t('genericError'));
      const client = supabase;
      return loadOrEnsureProfile(
        user.id,
        typeof user.user_metadata.display_name === 'string' ? user.user_metadata.display_name : undefined,
        {
          findById: async (id) => {
            const { data, error } = await client.from('profiles')
              .select('id,username,display_name,avatar_url,about')
              .eq('id', id)
              .maybeSingle();
            if (error) throw error;
            return data;
          },
          createIfMissing: async (profile) => {
            const { error: insertError } = await client.from('profiles')
              .upsert(profile, { onConflict: 'id', ignoreDuplicates: true });
            if (insertError) throw insertError;
            const { data, error } = await client.from('profiles')
              .select('id,username,display_name,avatar_url,about')
              .eq('id', user.id)
              .single();
            if (error) throw error;
            return data;
          },
        },
      );
    },
  });

  useEffect(() => {
    if (!profileQuery.isError) return;
    const error = profileQuery.error;
    const code = error && typeof error === 'object' && 'code' in error
      ? String(error.code)
      : 'unknown';
    console.error('Profile load failed', { code });
  }, [profileQuery.error, profileQuery.isError]);

  if (profileQuery.isLoading) {
    return <main className="loading-screen"><div className="loading-brand"><img src={`${import.meta.env.BASE_URL}tchat-mark.svg`} alt="" /><span>Tchat</span></div><div className="loading-bar" /></main>;
  }
  if (profileQuery.isError) {
    return (
      <main className="grid min-h-screen place-items-center px-6 text-center">
        <div className="max-w-sm">
          <h1 className="text-xl font-semibold text-ink">{t('profileLoadTitle')}</h1>
          <p className="mt-2 text-sm text-muted">{t('profileLoadFailed')}</p>
          <button type="button" className="button-primary mt-5" onClick={() => void profileQuery.refetch()}>{t('tryAgain')}</button>
        </div>
      </main>
    );
  }
  if (!profileQuery.data || isIncompleteProfile(profileQuery.data, user.id)) {
    return <ProfileSetup user={user} />;
  }
  return (
    <Routes>
      <Route path="/" element={
        <ChatWorkspace
          user={user}
          profile={profileQuery.data}
          onSignOut={signOut}
        />
      } />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  const { session, loading, configured } = useAuth();
  const { i18n } = useTranslation();

  useEffect(() => {
    document.documentElement.lang = i18n.resolvedLanguage ?? 'en';
  }, [i18n.resolvedLanguage]);

  if (loading) {
    return <main className="loading-screen"><div className="loading-brand"><img src={`${import.meta.env.BASE_URL}tchat-mark.svg`} alt="" /><span>Tchat</span></div><div className="loading-bar" /></main>;
  }
  if (!configured || !session) {
    return (
      <Routes>
        <Route path="*" element={<AuthScreen />} />
      </Routes>
    );
  }
  return <SignedInApp />;
}
