import { createContext } from 'react';
import type { Session } from '@supabase/supabase-js';

export interface AuthValue {
  session: Session | null;
  loading: boolean;
  configured: boolean;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthValue | null>(null);
