// Picks the operative text of an order or letter (the ORDER / body paragraphs and any annexure),
// leaves out the address block, distribution list and signatures, and joins OCR line breaks back
// into paragraphs so it can be translated as whole sentences.

const START = /^(order\s*:?|orders\s*:|proceedings\s*:?|memo\s*:?|sir\s*,?|madam\s*,?|sir\s*\/\s*madam\s*,?|respected\s+sir|ఉత్తర్వు|అయ్యా)\s*[:,]?\s*$/i
const START_INLINE = /^(sir|madam)\s*,\s*\S/i
const END = /^(\(?\s*by order|yours\s+(faithfully|sincerely|truly)|\/\/\s*forwarded|forwarded\s*::|encl\s*[:.]|to\s*$|copy\s+to\b|copy\s*:)/i
const ANNEX_RE = /^annexure[\s\-–~]*[IVX\d]+\s*(to\b|[-–:]?\s*$)|^అనుబంధం/i
const ANNEX = { test: (l: string) => /^ANNEXURE\b/.test(l) || ANNEX_RE.test(l) }
const RULE = /^[*\-_=~.•\s]{3,}$|^[*KkXxRrEeOo#+ ]{3,12}$/
const NOISE = /^(p\.?\s*t\.?\s*o\.?|::\s*\d+\s*::|-\s*\d+\s*-|page\s+\d+(\s+of\s+\d+)?)$/i

export function extractBody(raw: string | null | undefined): string {
  if (!raw) return ''
  const lines = raw.replace(/\r/g, '').replace(/\f/g, '\n').split('\n').map(l => l.replace(/\s+/g, ' ').trim())
  let s = lines.findIndex(l => START.test(l))
  let first = ''
  if (s < 0) { s = lines.findIndex(l => START_INLINE.test(l)); if (s >= 0) first = lines[s].replace(/^(sir|madam)\s*,\s*/i, '') }
  if (s < 0) {
    // no clear opening: start after the subject / references block
    const sub = lines.findIndex(l => /^(sub(ject)?|abstract)\b/i.test(l))
    s = sub >= 0 ? sub + 1 : 0
    while (s < lines.length && (/^(ref|read|\d+\)|\d+\.\s|[*\-_=~\s]+$)/i.test(lines[s]) || lines[s].length < 3)) s++
    s -= 1
  }
  // A "Sir," that comes before the subject: skip past the subject / reference block
  const sk = lines.findIndex((l, k) => k > s && k < s + 12 && /^(sub(ject)?|ref(erence)?s?|read)\s*[:;.\-–]/i.test(l))
  if (sk >= 0) { let e = sk + 1; while (e < lines.length && !RULE.test(lines[e]) && !/^(with reference|in (the )?reference|in continuation|kindly|i am|it is|as per|this is|the above|attention)/i.test(lines[e])) e++; if (e < lines.length) s = RULE.test(lines[e]) ? e : e - 1 }
  const main: string[] = first && sk < 0 ? [first] : []
  let i = s + 1
  for (; i < lines.length; i++) { const l = lines[i]; if (END.test(l) || ANNEX.test(l)) break; main.push(l) }
  // Annexures (tables such as holiday lists) are kept line by line.
  const annex: string[] = []
  const ai = lines.findIndex((l, k) => k >= i && ANNEX.test(l))
  if (ai >= 0) for (let k = ai; k < lines.length; k++) { const l = lines[k]; if (k > ai && (END.test(l) || /forwarded|by order|^true copy|^section officer|^personnel officer/i.test(l))) break; if (l && !NOISE.test(l)) annex.push(l) }
  return [paragraphs(main), annex.length ? annex.join('\n') : ''].filter(Boolean).join('\n\n')
}

function paragraphs(ls: string[]): string {
  const out: string[] = []; let cur = ''
  for (const l of ls) {
    if (!l || NOISE.test(l)) { if (!l && cur) { out.push(cur); cur = '' } continue }
    const newPara = /^(\d{1,2}[.)]|\([a-z0-9]{1,3}\)|[a-z]\)|[ivx]{1,4}[.)])\s/i.test(l) || (/[.:]$/.test(cur) && /^[A-Z]/.test(l) && l.length > 40)
    if (newPara && cur) { out.push(cur); cur = l } else cur = cur ? (cur.endsWith('-') ? cur.slice(0, -1) + l : cur + ' ' + l) : l
  }
  if (cur) out.push(cur)
  return out.join('\n\n')
}

/** Full translation through Google's public translate endpoint, in sentence-safe chunks. */
export async function translateTe(text: string, onProgress?: (done: number, total: number) => void): Promise<string> {
  const parts = chunk(text, 1400)
  const out: string[] = []
  for (let i = 0; i < parts.length; i++) {
    onProgress?.(i, parts.length)
    const p = parts[i]
    if (!/[A-Za-z]/.test(p)) { out.push(p); continue }
    out.push(await viaGoogle(p).catch(() => viaMyMemory(p)))
  }
  onProgress?.(parts.length, parts.length)
  return out.join('').replace(/[ \t]+\n/g, '\n').trim()
}
function chunk(t: string, max: number): string[] {
  const out: string[] = []; let cur = ''
  for (const para of t.split(/(\n+)/)) {
    if ((cur + para).length <= max) { cur += para; continue }
    if (cur) { out.push(cur); cur = '' }
    if (para.length <= max) { cur = para; continue }
    for (const sen of para.split(/(?<=[.;:])\s+/)) { if ((cur + ' ' + sen).length > max && cur) { out.push(cur); cur = sen } else cur = cur ? cur + ' ' + sen : sen }
  }
  if (cur) out.push(cur)
  return out
}

async function viaGoogle(p: string): Promise<string> {
  const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=te&dt=t&q=' + encodeURIComponent(p)
  let last: unknown
  for (let a = 0; a < 2; a++) {
    try { const r = await fetch(url); if (r.ok) { const j = await r.json() as [[string, string][]]; return (j[0] || []).map(x => x[0]).join('') } last = new Error('HTTP ' + r.status) } catch (e) { last = e }
    await new Promise(r => setTimeout(r, 700))
  }
  throw last
}
// Second service, used only if the first cannot be reached (smaller pieces, daily limit).
async function viaMyMemory(p: string): Promise<string> {
  const out: string[] = []
  for (const piece of chunk(p, 450)) {
    if (!/[A-Za-z]/.test(piece)) { out.push(piece); continue }
    const r = await fetch('https://api.mymemory.translated.net/get?langpair=en|te&q=' + encodeURIComponent(piece)).catch(() => null)
    const j = r && r.ok ? await r.json() as { responseStatus: number; responseData?: { translatedText?: string } } : null
    if (!j || j.responseStatus !== 200 || !j.responseData?.translatedText) throw new Error('Translation service is not reachable right now. Please try again in a minute.')
    out.push(j.responseData.translatedText + (/\n$/.test(piece) ? '\n' : ' '))
  }
  return out.join('')
}
