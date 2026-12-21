import { useState, type FormEvent } from 'react';
import { ArrowRight, AtSign, UserRound } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import type { User } from '@supabase/supabase-js';
import { AppearanceControls } from '../../components/AppearanceControls';
import { supabase } from '../../lib/supabase';

const profileSchema = z.object({
  display_name: z.string().trim().min(1).max(60),
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,24}$/),
  about: z.string().trim().max(140),
});

export function ProfileSetup({ user }: { user: User }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [displayName, setDisplayName] = useState(
    typeof user.user_metadata.display_name === 'string' ? user.user_metadata.display_name : '',
  );
  const [username, setUsername] = useState('');
  const [about, setAbout] = useState('');
  const [error, setError] = useState('');

  const saveProfile = useMutation({
    mutationFn: async () => {
      const parsed = profileSchema.safeParse({ display_name: displayName, username, about });
      if (!parsed.success) throw new Error(t('usernameInvalid'));
      if (!supabase) throw new Error(t('genericError'));
      const { error: saveError } = await supabase.from('profiles').upsert(
        { id: user.id, ...parsed.data },
        { onConflict: 'id' },
      );
      if (saveError) throw saveError;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['profile', user.id] });
    },
    onError: (cause) => setError(
      cause instanceof Error && cause.message === t('usernameInvalid')
        ? t('usernameInvalid')
        : t('profileFailed'),
    ),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    saveProfile.mutate();
  }

  return (
    <main className="onboarding-page">
      <header className="auth-topbar">
        <a className="brand-lockup" href="#/" aria-label="Tchat home">
          <img src={`${import.meta.env.BASE_URL}tchat-mark.svg`} alt="" /><span>Tchat</span>
        </a>
        <AppearanceControls />
      </header>
      <form className="onboarding-card" onSubmit={submit}>
        <span className="auth-icon"><UserRound size={21} /></span>
        <p className="card-kicker">YOUR LITTLE CORNER</p>
        <h1>{t('profileSetup')}</h1>
        <p className="auth-description">{t('profileSetupDescription')}</p>
        <label className="field-label" htmlFor="display-name">{t('displayName')}</label>
        <input id="display-name" className="text-field" autoComplete="name" maxLength={60}
          onChange={(event) => setDisplayName(event.target.value)} required value={displayName} />
        <label className="field-label" htmlFor="username">{t('username')}</label>
        <div className="input-prefix">
          <AtSign size={17} aria-hidden="true" />
          <input id="username" className="text-field" autoCapitalize="none" autoComplete="username"
            maxLength={24} onChange={(event) => setUsername(event.target.value.replace(/^@/, ''))}
            pattern="[A-Za-z0-9_]{3,24}" required value={username} />
        </div>
        <label className="field-label" htmlFor="about">{t('about')}</label>
        <textarea id="about" className="text-field about-field" maxLength={140}
          onChange={(event) => setAbout(event.target.value)} value={about} />
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button-primary auth-submit" disabled={saveProfile.isPending} type="submit">
          {saveProfile.isPending ? '…' : t('saveProfile')} <ArrowRight size={17} />
        </button>
      </form>
    </main>
  );
}
