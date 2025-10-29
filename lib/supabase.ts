import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

// Check if credentials are properly configured
const isConfigured = 
    supabaseUrl && 
    supabaseUrl !== 'your_supabase_url' && 
    supabaseAnonKey && 
    supabaseAnonKey !== 'your_supabase_anon_key';

if (!isConfigured && typeof window !== 'undefined') {
    console.error('⚠️ Supabase is not configured! Please update your .env.local file with real values.');
}

export const supabase = isConfigured 
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null as any; // Fallback for missing config

export const isSupabaseConfigured = isConfigured;