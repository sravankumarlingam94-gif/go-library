import { supabase } from './supabase'
/** Asks the server to write (or return the stored) Telugu WhatsApp message for a document. */
export async function aiMessage(id: string, regenerate = false): Promise<string> {
  const { data, error } = await supabase.functions.invoke('gl-telugu-message', { body: { id, regenerate } })
  if (error) {
    let msg = error.message
    try { const ctx = (error as { context?: Response }).context; if (ctx) { const j = await ctx.json(); msg = j.error || msg } } catch { /* keep */ }
    throw new Error(msg === 'not_configured' ? 'not_configured' : msg)
  }
  if (!data?.message) throw new Error(data?.error || 'No message returned.')
  return data.message as string
}
export const withLink = (m: string, link: string) => (m.includes(link) ? m : `${m.trim()}\n\n🔗 అసలు ప్రతి: ${link}`)
