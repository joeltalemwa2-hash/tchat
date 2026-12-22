import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Check, LockKeyhole, Mail } from 'lucide-react';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { AppearanceControls } from '../../components/AppearanceControls';
import { supabase } from '../../lib/supabase';
import { authErrorMessage } from './authErrors';

const emailSchema = z.string().email();
const codeSchema = z.string().regex(/^\d{6}$/);
const passwordSchema = z.string().min(6);

type AuthMode = 'code' | 'password';
type PasswordAction = 'signin' | 'signup' | 'reset';


export function AuthScreen() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [authMode, setAuthMode] = useState<AuthMode>('password');
  const [passwordAction, setPasswordAction] = useState<PasswordAction>('signin');
  const [awaitingCode, setAwaitingCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setTimeout(() => setResendSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  async function sendCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || resendSeconds > 0) return;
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
      setError(authErrorMessage(authError, t));
      return;
    }
    setAwaitingCode(true);
    setResendSeconds(60);
  }

  async function resendCode() {
    if (!supabase || busy || resendSeconds > 0) return;
    setBusy(true);
    setError('');
    const { error: authError } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: true, emailRedirectTo: window.location.origin + window.location.pathname },
    });
    setBusy(false);
    if (authError) {
      setError(authErrorMessage(authError, t));
      return;
    }
    setResendSeconds(60);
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
    if (authError) setError(authErrorMessage(authError, t));
  }

  async function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError('');
    const parsedEmail = emailSchema.safeParse(email.trim());
    if (!parsedEmail.success) {
      setError(t('emailInvalid'));
      return;
    }
    if (passwordAction !== 'reset' && !passwordSchema.safeParse(password).success) {
      setError(t('passwordInvalid'));
      return;
    }
    if (!supabase) return;
    setBusy(true);
    if (passwordAction === 'reset') {
      const { error: authError } = await supabase.auth.resetPasswordForEmail(parsedEmail.data, {
        redirectTo: window.location.origin + window.location.pathname,
      });
      setBusy(false);
      if (authError) setError(authErrorMessage(authError, t));
      else setError(t('resetEmailSent'));
      return;
    }
    const result = passwordAction === 'signup'
      ? await supabase.auth.signUp({ email: parsedEmail.data, password })
      : await supabase.auth.signInWithPassword({ email: parsedEmail.data, password });
    setBusy(false);
    if (result.error) setError(authErrorMessage(result.error, t));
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
              <button
                className="auth-secondary-button"
                disabled={busy || resendSeconds > 0}
                type="button"
                onClick={() => void resendCode()}
              >
                {resendSeconds > 0 ? t('resendIn', { seconds: resendSeconds }) : t('resendCode')}
              </button>
            </form>
          ) : (
            <div>
              <div className="auth-mode-tabs" role="tablist" aria-label={t('signInMethod')}>
                <button
                  role="tab"
                  aria-selected={authMode === 'password'}
                  className={authMode === 'password' ? 'active' : ''}
                  type="button"
                  onClick={() => { setAuthMode('password'); setError(''); }}
                >
                  {t('emailPassword')}
                </button>
                <button
                  role="tab"
                  aria-selected={authMode === 'code'}
                  className={authMode === 'code' ? 'active' : ''}
                  type="button"
                  onClick={() => { setAuthMode('code'); setError(''); }}
                >
                  {t('emailCode')}
                </button>
              </div>
              {authMode === 'code' ? (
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
              ) : (
            <form onSubmit={submitPassword} noValidate>
              <span className="auth-icon"><LockKeyhole size={21} /></span>
              <p className="card-kicker">WELCOME TO TCHAT</p>
              <h2>{passwordAction === 'signup' ? t('createAccount') : passwordAction === 'reset' ? t('resetPassword') : t('signIn')}</h2>
              <p className="auth-description">{t('passwordDescription')}</p>
              <label className="field-label" htmlFor="email">{t('emailAddress')}</label>
              <input autoComplete="email" autoFocus className="text-field" id="email" onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" type="email" value={email} />
              {passwordAction !== 'reset' && (
                <>
                  <label className="field-label auth-password-label" htmlFor="password">{t('password')}</label>
                  <input autoComplete={passwordAction === 'signup' ? 'new-password' : 'current-password'} className="text-field" id="password" onChange={(event) => setPassword(event.target.value)} type="password" value={password} />
                </>
              )}
              {error && <p className={error === t('resetEmailSent') ? 'form-success' : 'form-error'} role={error === t('resetEmailSent') ? 'status' : 'alert'}>{error}</p>}
              <button className="button-primary auth-submit" disabled={busy} type="submit">
                {busy ? '…' : passwordAction === 'signup' ? t('createAccount') : passwordAction === 'reset' ? t('sendResetLink') : t('signIn')} <ArrowRight size={17} />
              </button>
              <div className="auth-password-actions">
                {passwordAction !== 'signin' && <button type="button" onClick={() => { setPasswordAction('signin'); setError(''); }}>{t('signIn')}</button>}
                {passwordAction !== 'signup' && <button type="button" onClick={() => { setPasswordAction('signup'); setError(''); }}>{t('createAccount')}</button>}
                {passwordAction !== 'reset' && <button type="button" onClick={() => { setPasswordAction('reset'); setError(''); }}>{t('forgotPassword')}</button>}
              </div>
            </form>
              )}
            </div>
          )}
        </div>
      </section>
      <footer className="auth-footer"><span>© {new Date().getFullYear()} Tchat</span><span>Made for meaningful moments</span></footer>
    </main>
  );
}
