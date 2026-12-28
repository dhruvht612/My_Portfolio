import { isSupabaseConfigured, loadSupabase } from './supabaseEnv'

const MAX_PER_VISIT = 5
const seen = new Set()

/** Best-effort crash report to public.client_errors; read it at /admin/logs. Never throws. */
export async function reportError(error, source) {
  if (!import.meta.env.PROD || !isSupabaseConfigured) return
  const message = String(error?.message || error || '').slice(0, 500)
  /* cross-origin scripts and extensions: nothing here to act on */
  if (!message || message === 'Script error.' || message.startsWith('ResizeObserver loop')) return
  if (seen.has(message) || seen.size >= MAX_PER_VISIT) return
  seen.add(message)
  try {
    const supabase = await loadSupabase()
    await supabase.from('client_errors').insert({
      message,
      source,
      stack: String(error?.stack || '').slice(0, 4000) || null,
      path: window.location.pathname.slice(0, 200), // no query string: it can hold tokens
      user_agent: navigator.userAgent.slice(0, 300),
    })
  } catch {
    /* reporting must never cause a second failure */
  }
}

export function installErrorReporting() {
  window.addEventListener('error', (e) => reportError(e.error || e.message, 'window'))
  window.addEventListener('unhandledrejection', (e) => reportError(e.reason, 'promise'))
}
