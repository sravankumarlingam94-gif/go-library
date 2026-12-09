// Writes a Telugu WhatsApp message for one document of the GO & Letters Library using Gemini.
// The API key lives only in this function's secrets (GEMINI_API_KEY). Signed-in users only.
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
const DAILY_LIMIT = 60

const STYLE = `
🎉 *శుభవార్త! జూనియర్ అసిస్టెంట్ పదోన్నతికి ఓరల్ ఇంటర్వ్యూ తేదీలు ఖరారు* 🎉

🏢 *APGENCO – విద్యుత్ సౌధ, విజయవాడ*
📄 *Memo No. JS(Per.)/.../176/2019*
📅 తేదీ: *07.12.2026*

📝 *విషయం:*
APGENCO అకౌంట్స్ సర్వీస్‌లో *జూనియర్ అసిస్టెంట్* పోస్టుకు *అపాయింట్‌మెంట్ బై ట్రాన్స్‌ఫర్* — ... — *ఓరల్ ఇంటర్వ్యూ* నిర్వహణ.

━━━━━━━━━━━━━━
⚖️ *నేపథ్యం:*
(2–4 short lines explaining the background in plain Telugu)

✅ *ఎంపికైన వారు:*
1️⃣ G. Rajesh (HC) – NSTPD
2️⃣ ...

━━━━━━━━━━━━━━
🗓️ *ముఖ్యమైన తేదీలు:*
📍 *Dr. NTTPS* → *14.12.2026*

⚠️ *ముఖ్య గమనిక:*
(what employees / offices must do, deadlines)

✍️ *P.V.S.S. నాగేశ్వరరావు, జాయింట్ సెక్రటరీ (Per.)*

━━━━━━━━━━━━━━
💐 *అందరికీ హృదయపూర్వక శుభాకాంక్షలు!* 💪🙏
📲 _ఈ సమాచారాన్ని సంబంధిత మిత్రులకు షేర్ చేయండి._`

function prompt(d: Record<string, unknown>, text: string) {
  return `You write WhatsApp messages in Telugu for government employees (APGENCO power-sector staff) about official orders, memos, circulars and letters.

Read the document below and write ONE WhatsApp message in natural, easy Telugu that tells employees everything important in it — not just the subject.

Rules:
- Start with a short, eye-catching headline in bold (*...*) with 1–2 fitting emojis that says what the document means for employees (e.g. "శుభవార్త! ...", "ముఖ్య సమాచారం: ...", "2027 సెలవుల జాబితా విడుదల").
- Then: organisation, document number (exactly as written), date, then *విషయం:* in Telugu.
- Then cover ALL the substance: background, decisions/orders, every list (names, holidays, dates, places, amounts), conditions, deadlines, who must do what. Use short lines, numbered emoji lists (1️⃣ 2️⃣ … 🔟 1️⃣1️⃣) and section dividers (━━━━━━━━━━━━━━).
- Keep every number, date, name, place, G.O./memo number, amount and percentage EXACTLY as in the document. Names of people and places stay in English letters. Do not invent anything that is not in the document. If something is unclear in the text, leave it out rather than guess.
- The headline and the message must state the document's FINAL decision or conclusion exactly as written. For reports, committee findings and proposals, read the conclusion / recommendation section (usually near the end) and say clearly whether the committee recommends it or is NOT in favour; never present an in-principle approval, a proposal, the arguments "for", or an executive-summary point as the final outcome. If the conclusion is not in the text, say that the decision is with the Government / competent authority and do not guess.
- For long documents (reports, annexures with many tables) give the key figures and the conclusion, not every table row.
- Leave out employee ID numbers, phone numbers and addresses of individuals, and the "To" / "Copy to" distribution lists.
- Mention who signed/issued it (name and designation) near the end.
- End with one warm closing line only if the news is positive for employees (wishes/congratulations); for neutral or strict orders end with "📲 _ఈ సమాచారాన్ని సంబంధిత మిత్రులకు షేర్ చేయండి._".
- Use WhatsApp formatting only (*bold*, _italic_). No markdown headings, no code blocks, no English explanation before or after the message. Keep it under about 3500 characters.

Style example (format and tone only — the facts belong to a different memo):
${STYLE}

Document details already identified:
Type: ${d.kind ?? ''} | Number: ${d.doc_no ?? ''} | Date: ${d.doc_date ?? ''} | Organisation: ${d.organisation ?? ''} | Issued by: ${d.issued_by ?? ''}
Subject (English): ${d.subject ?? ''}
References: ${d.reference_nos ?? ''}

Full text of the document (read by OCR, may contain small spelling errors):
"""
${text}
"""`
}

// Google retires model names often, so ask which "flash" models this key can use, newest first.
let MODELS: string[] | null = null
async function flashModels(key: string): Promise<string[]> {
  if (MODELS) return MODELS
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=${encodeURIComponent(key)}`)
    const j = await r.json()
    const names = ((j?.models || []) as { name: string; supportedGenerationMethods?: string[] }[])
      .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map(m => m.name.replace(/^models\//, ''))
      .filter(n => /^gemini-[\d.]+-flash$/.test(n))
      .sort((a, b) => parseFloat(b.split('-')[1]) - parseFloat(a.split('-')[1]))
    if (names.length) MODELS = names
    return names
  } catch { return [] }
}
async function gemini(key: string, p: string, asJson = false): Promise<string> {
  const listed = await flashModels(key)
  const models = [...new Set([Deno.env.get('GEMINI_MODEL'), ...listed, 'gemini-3.8-flash', 'gemini-flash-latest', 'gemini-2.5-flash'].filter(Boolean) as string[])]
  let last = ''
  for (const m of models) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(key)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: p }] }], generationConfig: { temperature: asJson ? 0 : 0.5, maxOutputTokens: 16384, ...(asJson ? { responseMimeType: 'application/json' } : {}), ...(/-2\.5-/.test(m) ? { thinkingConfig: { thinkingBudget: 0 } } : {}) } }),
    })
    const j = await r.json().catch(() => ({}))
    if (r.ok) {
      const t = (j?.candidates?.[0]?.content?.parts || []).map((x: { text?: string }) => x.text || '').join('').trim()
      if (t) return t
      last = 'empty reply (' + (j?.candidates?.[0]?.finishReason || j?.promptFeedback?.blockReason || 'unknown') + ')'
      continue
    }
    last = `${r.status} ${j?.error?.message || ''}`
    if (r.status === 404 || r.status === 400 && /model|thinking/i.test(last)) continue
    if (r.status === 429) throw new Error('busy')
    if (r.status === 400 || r.status === 403) throw new Error('key: ' + last)
  }
  throw new Error(last || 'no model available')
}

// Second reading: compare the message with the document and list every factual problem.
async function review(key: string, doc: string, msg: string): Promise<string[]> {
  const q = '"""'
  const p = `You are checking a Telugu WhatsApp message written from an official document. Compare the MESSAGE with the DOCUMENT very strictly.
List every problem: a number, amount, percentage, date, name, place or document number that is wrong or not in the document; a decision or conclusion stated wrongly (for example saying something was approved/recommended when the document says it was not, or presenting a proposal as final); anything added that the document does not say; an important point of the document that is missing.
Reply only with JSON: {"ok": true|false, "issues": ["short description in English", ...]}. If there are no problems, reply {"ok": true, "issues": []}.

DOCUMENT:
${q}
${doc}
${q}

MESSAGE:
${q}
${msg}
${q}`
  try { const j = JSON.parse(await gemini(key, p, true)); return j.ok ? [] : (Array.isArray(j.issues) ? j.issues.map(String).slice(0, 12) : []) } catch { return [] }
}
// Every number of 3+ digits in the message must appear in the document.
function numberCheck(doc: string, msg: string): string[] {
  const norm = (x: string) => x.replace(/(?<=\d),(?=\d)/g, '')
  const d = norm(doc).replace(/\s+/g, ' ')
  const out: string[] = []
  for (const m of norm(msg).matchAll(/\d[\d./-]*\d|\d{3,}/g)) {
    const n = m[0].replace(/[./-]+$/, '')
    if (n.replace(/\D/g, '').length < 3) continue
    if (!d.includes(n) && !d.includes(n.replace(/\./g, '-')) && !d.includes(n.replace(/-/g, '.'))) out.push(`"${m[0]}" is not found in the document — please check it.`)
  }
  return [...new Set(out)].slice(0, 10)
}
async function write(key: string, meta: Record<string, unknown>, text: string): Promise<{ message: string; warnings: string[] }> {
  const clean = (m: string) => m.replace(/^```[a-z]*\s*/i, '').replace(/```\s*$/, '').trim().slice(0, 60000)
  let msg = clean(await gemini(key, prompt(meta, text)))
  let issues = await review(key, text, msg)
  if (issues.length) {
    msg = clean(await gemini(key, prompt(meta, text) + `\n\nA reviewer found these problems in an earlier draft. Write the message again and make sure none of them remain:\n- ${issues.join('\n- ')}`))
    issues = await review(key, text, msg)
  }
  return { message: msg, warnings: [...issues, ...numberCheck(text, msg)] }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  try {
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')
    const url = Deno.env.get('SUPABASE_URL')!, service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const admin = createClient(url, service, { auth: { persistSession: false } })
    const { data: u } = await admin.auth.getUser(token)
    const uid = u?.user?.id
    if (!uid) return json({ error: 'Please sign in.' }, 401)

    const body = await req.json().catch(() => ({}))
    const { id, regenerate } = body
    // Preview before saving: the app sends the text it read and the details it found.
    if (typeof id !== 'string' && typeof body.text === 'string') {
      const key0 = Deno.env.get('GEMINI_API_KEY'); if (!key0) return json({ error: 'not_configured' }, 503)
      const day0 = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10)
      const { data: u0 } = await admin.from('gl_ai_usage').select('n').eq('user_id', uid).eq('day', day0).maybeSingle()
      if ((u0?.n || 0) >= DAILY_LIMIT) return json({ error: 'Daily limit reached for your account. Please try tomorrow.' }, 429)
      await admin.from('gl_ai_usage').upsert({ user_id: uid, day: day0, n: (u0?.n || 0) + 1 })
      const meta = typeof body.meta === 'object' && body.meta ? body.meta : {}
      const r0 = await write(key0, meta, String(body.text).slice(0, 150000))
      return json(r0)
    }
    if (typeof id !== 'string') return json({ error: 'Missing document.' }, 400)
    const { data: d } = await admin.from('gl_docs').select('id, kind, doc_no, doc_date, organisation, issued_by, subject, reference_nos, extracted_text, wa_te, uploaded_by').eq('id', id).is('deleted_at', null).maybeSingle()
    if (!d) return json({ error: 'Document not found.' }, 404)
    if (d.wa_te && !regenerate) return json({ message: d.wa_te, cached: true })
    if (d.wa_te && regenerate) {
      const { data: m } = await admin.from('gl_moderators').select('user_id').eq('user_id', uid).maybeSingle()
      if (d.uploaded_by !== uid && !m) return json({ message: d.wa_te, cached: true })
    }
    const key = Deno.env.get('GEMINI_API_KEY')
    if (!key) return json({ error: 'not_configured' }, 503)

    const day = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10)
    const { data: usage } = await admin.from('gl_ai_usage').select('n').eq('user_id', uid).eq('day', day).maybeSingle()
    if ((usage?.n || 0) >= DAILY_LIMIT) return json({ error: 'Daily limit reached for your account. Please try tomorrow.' }, 429)
    await admin.from('gl_ai_usage').upsert({ user_id: uid, day, n: (usage?.n || 0) + 1 })

    const text = String(d.extracted_text || '').slice(0, 150000)
    const r1 = await write(key, d, text)
    await admin.from('gl_docs').update({ wa_te: r1.message, wa_te_at: new Date().toISOString() }).eq('id', id)
    return json(r1)
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e)
    if (m === 'busy') return json({ error: 'The message service is busy. Please try again in a minute.' }, 429)
    if (m.startsWith('key:')) return json({ error: 'The message service key is not working. ' + m.slice(4) }, 502)
    return json({ error: 'Could not prepare the message: ' + m }, 500)
  }
})
