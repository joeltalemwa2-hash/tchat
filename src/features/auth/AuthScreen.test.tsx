import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AuthScreen } from './AuthScreen';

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
});
