import { supabase } from './supabase'
/** Asks the server to write (or return the stored) Telugu WhatsApp message for a document. */
export type AiResult = { message: string; warnings: string[] }
export async function aiMessage(id: string, regenerate = false): Promise<AiResult> {
  const { data, error } = await supabase.functions.invoke('gl-telugu-message', { body: { id, regenerate } })
  if (error) {
    let msg = error.message
    try { const ctx = (error as { context?: Response }).context; if (ctx) { const j = await ctx.json(); msg = j.error || msg } } catch { /* keep */ }
    throw new Error(msg === 'not_configured' ? 'not_configured' : msg)
  }
  if (!data?.message) throw new Error(data?.error || 'No message returned.')
  return { message: data.message as string, warnings: Array.isArray(data.warnings) ? data.warnings : [] }
}
/** Message written from the text read on the device, before the document is saved. */
export async function aiPreview(text: string, meta: Record<string, string>): Promise<AiResult> {
  const { data, error } = await supabase.functions.invoke('gl-telugu-message', { body: { text: text.slice(0, 150000), meta } })
  if (error) {
    let msg = error.message
    try { const ctx = (error as { context?: Response }).context; if (ctx) { const j = await ctx.json(); msg = j.error || msg } } catch { /* keep */ }
    throw new Error(msg)
  }
  if (!data?.message) throw new Error(data?.error || 'No message returned.')
  return { message: data.message as string, warnings: Array.isArray(data.warnings) ? data.warnings : [] }
}
export const FOOTER = '_ℹ️ ఇది అవగాహన కోసం సంక్షిప్త సమాచారం. అధికారిక వివరాలకు అసలు ఉత్తర్వు/నివేదిక చూడండి._'
export const withLink = (m: string, link: string) => (m.includes(link) ? m : `${m.trim()}\n\n🔗 అసలు ప్రతి: ${link}\n${FOOTER}`)
