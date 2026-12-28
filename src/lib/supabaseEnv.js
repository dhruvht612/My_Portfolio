/* Env check + on-demand client, kept apart from ./supabase so public pages can
   ask "is it configured?" without putting the whole SDK in the first download. */
export const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim()
/** Supabase “anon” JWT or newer publishable key — either works with createClient. */
export const supabaseAnonKey = (
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  ''
).trim()

/** True when both URL and anon key are set (safe to call Supabase). */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

/** The shared client from ./supabase, downloaded on first use. */
export const loadSupabase = () => import('./supabase').then((m) => m.supabase)
