import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AuthScreen } from './AuthScreen';
import { authErrorMessage } from './authErrors';

vi.mock('../../lib/supabase', () => ({ supabase: null }));

describe('AuthScreen', () => {
  it('explains how to configure Supabase instead of presenting a fake sign-in flow', () => {
    render(<AuthScreen />);
    expect(screen.getByRole('status')).toHaveTextContent('Connect your Supabase project');
    expect(screen.getByRole('link', { name: /setup instructions/i })).toHaveAttribute(
      'href',
      'https://supabase.com/dashboard',
    );
    expect(screen.queryByRole('button', { name: /continue with email/i })).not.toBeInTheDocument();
  });

  it('maps Supabase email rate limits to a localized friendly retry message', () => {
    const translate = (key: string, options?: Record<string, unknown>) =>
      key === 'rateLimited' ? `Too many attempts. Try again in ${options?.minutes} minutes.` : key;
    expect(authErrorMessage({ status: 429, code: 'over_email_send_rate_limit' }, translate)).toContain(
      'Too many attempts',
    );
  });
});
