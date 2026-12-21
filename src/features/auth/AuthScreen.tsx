import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Check, LockKeyhole, Mail } from 'lucide-react';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { AppearanceControls } from '../../components/AppearanceControls';
import { supabase } from '../../lib/supabase';

const emailSchema = z.string().email();
const codeSchema = z.string().regex(/^\d{6}$/);

export function AuthScreen() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [awaitingCode, setAwaitingCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function sendCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const parsedEmail = emailSchema.safeParse(email.trim());
    if (!parsedEmail.success) {
      setError(t('emailInvalid'));
      return;
    }
    if (!supabase) {
      setError(t('noSupabase'));
      return;
    }
    setBusy(true);
    const { error: authError } = await supabase.auth.signInWithOtp({
      email: parsedEmail.data,
      options: { shouldCreateUser: true, emailRedirectTo: window.location.origin + window.location.pathname },
    });
    setBusy(false);
    if (authError) {
      setError(authError.message);
      return;
    }
    setAwaitingCode(true);
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const parsedCode = codeSchema.safeParse(code);
    if (!parsedCode.success) {
      setError(t('codeInvalid'));
      return;
    }
    if (!supabase) return;
    setBusy(true);
    const { error: authError } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: parsedCode.data,
      type: 'email',
    });
    setBusy(false);
    if (authError) setError(authError.message);
  }

  return (
    <main className="auth-page">
      <header className="auth-topbar">
        <a className="brand-lockup" href="#/" aria-label="Tchat home">
          <img src={`${import.meta.env.BASE_URL}tchat-mark.svg`} alt="" />
          <span>Tchat</span>
        </a>
        <AppearanceControls />
      </header>

      <section className="auth-layout">
        <div className="auth-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> A little closer, every day</div>
          <h1>{t('welcome')}</h1>
          <p>{t('tagline')}</p>
          <div className="conversation-art" aria-hidden="true">
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <div className="art-spark spark-one">✳</div>
            <div className="art-spark spark-two">✦</div>
            <div className="art-bubble art-bubble-back"><span /><span /><span /></div>
            <div className="art-bubble art-bubble-front"><span /><span /><span /></div>
            <div className="art-leaf leaf-one" />
            <div className="art-leaf leaf-two" />
          </div>
          <div className="auth-footnote"><LockKeyhole size={15} /> Your conversations are yours.</div>
        </div>

        <div className="auth-card">
          {!supabase ? (
            <div className="setup-notice" role="status">
              <span className="notice-icon"><Mail size={20} /></span>
              <h2>One small setup step</h2>
              <p>{t('noSupabase')}</p>
              <a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">
                {t('setupGuide')} <ArrowRight size={15} />
              </a>
              <p className="setup-hint">Add your project URL and public anon key to <code>.env</code>.</p>
            </div>
          ) : awaitingCode ? (
            <form onSubmit={verifyCode} noValidate>
              <button type="button" className="back-link" onClick={() => { setAwaitingCode(false); setError(''); }}>
                <ArrowLeft size={16} /> {t('changeEmail')}
              </button>
              <span className="auth-icon"><Check size={21} /></span>
              <h2>{t('checkInbox')}</h2>
              <p className="auth-description">{t('sentCode')} <strong>{email}</strong></p>
              <label className="field-label" htmlFor="otp-code">{t('verificationCode')}</label>
              <input
                autoComplete="one-time-code"
                autoFocus
                className="text-field otp-field"
                id="otp-code"
                inputMode="numeric"
                maxLength={6}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                value={code}
              />
              {error && <p className="form-error" role="alert">{error}</p>}
              <button className="button-primary auth-submit" disabled={busy} type="submit">
                {busy ? '…' : t('verifyCode')} <ArrowRight size={17} />
              </button>
            </form>
          ) : (
            <form onSubmit={sendCode} noValidate>
              <span className="auth-icon"><Mail size={21} /></span>
              <p className="card-kicker">WELCOME TO TCHAT</p>
              <h2>{t('welcome')}</h2>
              <p className="auth-description">{t('signInDescription')}</p>
              <label className="field-label" htmlFor="email">{t('emailAddress')}</label>
              <input
                autoComplete="email"
                autoFocus
                className="text-field"
                id="email"
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                type="email"
                value={email}
              />
              {error && <p className="form-error" role="alert">{error}</p>}
              <button className="button-primary auth-submit" disabled={busy} type="submit">
                {busy ? '…' : t('continueWithEmail')} <ArrowRight size={17} />
              </button>
              <p className="auth-privacy"><LockKeyhole size={13} /> No password to remember. Ever.</p>
            </form>
          )}
        </div>
      </section>
      <footer className="auth-footer"><span>© {new Date().getFullYear()} Tchat</span><span>Made for meaningful moments</span></footer>
    </main>
  );
}
