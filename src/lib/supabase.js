import { createClient } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from './supabaseEnv'

export { isSupabaseConfigured }

/**
 * Supabase browser client, or null when env vars are missing.
 * Avoids createClient(undefined, undefined) which throws.
 * Importing this pulls in the SDK: public pages use loadSupabase() from ./supabaseEnv.
 */
export const supabase = isSupabaseConfigured ? createClient(supabaseUrl, supabaseAnonKey) : null
