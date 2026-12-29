import { createClient } from '@supabase/supabase-js';

// Get Supabase credentials from environment variables
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const isSupabaseConfigured = Boolean(
    supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl !== 'your_supabase_project_url_here' &&
    supabaseAnonKey !== 'your_supabase_anon_key_here'
);

// Warn instead of crashing the app when env vars are not set yet (e.g., fresh local checkout)
if (!isSupabaseConfigured) {
    console.warn('Supabase is not configured. Copy .env.example to .env.local and set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
}

// Create and export Supabase client (use safe fallback values to avoid throwing at module load)
export const supabase = createClient(
    isSupabaseConfigured ? supabaseUrl! : 'https://not-configured.invalid',
    isSupabaseConfigured ? supabaseAnonKey! : 'not-configured',
    {
        auth: {
            autoRefreshToken: isSupabaseConfigured,
            persistSession: isSupabaseConfigured,
            detectSessionInUrl: isSupabaseConfigured
        }
    }
);
