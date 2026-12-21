import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

const configSchema = z.object({
  VITE_SUPABASE_URL: z.string().url(),
  VITE_SUPABASE_ANON_KEY: z.string().min(1),
});

const config = configSchema.safeParse(import.meta.env);

export const supabase = config.success
  ? createClient(config.data.VITE_SUPABASE_URL, config.data.VITE_SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true },
    })
  : null;

export const isSupabaseConfigured = config.success;
