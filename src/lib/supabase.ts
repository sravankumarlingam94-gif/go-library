import { createClient } from '@supabase/supabase-js'
const url = 'https://fcfudgyhqtoathlictwn.supabase.co'
const key = 'sb_publishable_VobfvCrcQBq1Qvk9qBRrGg_yB4TuMSs'
export const supabase = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'golib-auth' } })
export const BUCKET = 'golib'
export const fileUrl = (path: string) => supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
export function errText(e: unknown): string {
  const m = (e as { message?: string })?.message || String(e)
  if (/gl_docs_no_date|duplicate key.*(sha256|no_date)/i.test(m)) return 'This order / letter is already in the library.'
  if (/row-level security|permission denied/i.test(m)) return 'You do not have permission for this action.'
  if (/Invalid login credentials/i.test(m)) return 'Email or password is not correct.'
  if (/Email not confirmed/i.test(m)) return 'Please open the confirmation mail sent to your email and tap the link first.'
  if (/Failed to fetch|NetworkError/i.test(m)) return 'No internet connection. Please try again.'
  return m
}
export const APP_VERSION = '1.2'
