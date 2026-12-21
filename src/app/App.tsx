import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AuthScreen } from '../features/auth/AuthScreen';
import { ChatWorkspace } from '../features/chats/ChatWorkspace';
import { ProfileSetup } from '../features/profile/ProfileSetup';
import { supabase } from '../lib/supabase';
import { useAuth } from './useAuth';

function SignedInApp() {
  const { session, signOut } = useAuth();
  const { t } = useTranslation();
  const user = session!.user;
  const profileQuery = useQuery({
    queryKey: ['profile', user.id],
    queryFn: async () => {
      if (!supabase) throw new Error(t('genericError'));
      const { data, error } = await supabase.from('profiles')
        .select('id,username,display_name,avatar_url,about')
        .eq('id', user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  if (profileQuery.isLoading) {
    return <main className="loading-screen"><div className="loading-brand"><img src={`${import.meta.env.BASE_URL}tchat-mark.svg`} alt="" /><span>Tchat</span></div><div className="loading-bar" /></main>;
  }
  if (profileQuery.isError) {
    return (
      <main className="grid min-h-screen place-items-center px-6 text-center">
        <div className="max-w-sm">
          <h1 className="text-xl font-semibold text-ink">We couldn’t load your profile</h1>
          <p className="mt-2 text-sm text-muted">{profileQuery.error.message}</p>
          <button type="button" className="button-primary mt-5" onClick={() => void profileQuery.refetch()}>Try again</button>
        </div>
      </main>
    );
  }
  if (!profileQuery.data) return <ProfileSetup user={user} />;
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
