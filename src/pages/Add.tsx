import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, errText, BUCKET } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { detectKind, detectOrg, detectCategory } from '../lib/meta'
import { messageTe, messageTeFull, type Doc } from '../lib/telugu'
import { withLink, aiPreview, FOOTER } from '../lib/ai'
import { DocFields, docLink } from './DocView'
import { ErrorBox, copyText, shareText } from '../ui'

type F = { kind: string; organisation: string; doc_no: string; doc_date: string; issued_by: string; subject: string; reference_nos: string; category: string }
type Item = {
  key: string; name: string; file?: File; status: 'waiting' | 'reading' | 'ready' | 'saving' | 'saved' | 'duplicate' | 'error'
  note?: string; f: F; filled: string[]; te?: { s: string; b: string }; teState?: string; ai?: string; aiState?: string; aiWarn?: string[]; text?: string; pages?: number; sha?: string; savedId?: string; dupId?: string
}
const EMPTY: F = { kind: 'Other', organisation: '', doc_no: '', doc_date: '', issued_by: '', subject: '', reference_nos: '', category: '' }

export default function Add() {
  const { session } = useAuth()
  const [items, setItems] = useState<Item[]>([])
  const [err, setErr] = useState<string | null>(null)
  const busy = useRef(false); const queue = useRef<Item[]>([])
  const patch = (key: string, p: Partial<Item>) => setItems(xs => xs.map(x => (x.key === key ? { ...x, ...p } : x)))

  async function run() {
    if (busy.current) return; busy.current = true
    const X = await import('../lib/extract')
    while (queue.current.length) {
      const it = queue.current.shift()!
      try {
        patch(it.key, { status: 'reading', note: 'Reading…' })
        const raw = it.file!
        const isPdf = raw.type === 'application/pdf' || /\.pdf$/i.test(raw.name)
        if (!isPdf && !raw.type.startsWith('image/')) throw new Error('Only PDF or image files can be added.')
        const file = isPdf ? raw : await X.normaliseImage(raw)
        if (file.size > 20 * 1024 * 1024) throw new Error('File is larger than 20 MB.')
        const sha = await X.sha256(file)
        const dup = await supabase.from('gl_docs').select('id').eq('sha256', sha).maybeSingle()
        if (dup.data) { patch(it.key, { status: 'duplicate', file, sha, dupId: dup.data.id, note: 'Already in the library.' }); continue }
        const x = await X.extractFile(file, (m, pct, pg, of) => patch(it.key, { note: (m === 'ocrLoad' ? 'Preparing text reading (first time ~1 min)…' : m === 'ocrPage' ? `Reading page ${pg} of ${of}…` : m === 'ocrRun' ? 'Reading text…' : 'Reading…') + (pct !== undefined ? ` ${pct}%` : '') }))
        const sg = X.suggestFields(x.text)
        const f: F = { ...EMPTY, doc_no: sg.letter_no || '', doc_date: sg.letter_date || '', issued_by: sg.sender || '', subject: sg.subject || '', reference_nos: sg.reference_nos || '',
          kind: detectKind(sg.letter_no, x.text), organisation: detectOrg(x.text + ' ' + (sg.sender_office || '')), category: detectCategory(sg.subject || '', x.text.slice(0, 800)) }
        const filled = (Object.keys(f) as (keyof F)[]).filter(k => f[k] && !(k === 'kind' && f[k] === 'Other'))
        // Same number and date already stored?
        let dupId: string | undefined
        if (f.doc_no && f.doc_date) { const d2 = await supabase.from('gl_docs').select('id, doc_no').eq('doc_date', f.doc_date).is('deleted_at', null).limit(50); dupId = ((d2.data || []) as { id: string; doc_no: string }[]).find(r => r.doc_no?.replace(/\s+/g, '').toLowerCase() === f.doc_no.replace(/\s+/g, '').toLowerCase())?.id }
        patch(it.key, { status: dupId ? 'duplicate' : 'ready', file, sha, f, filled, text: x.text, pages: x.pages, dupId, note: dupId ? 'An order with the same number and date is already in the library.' : f.subject ? '' : 'Subject could not be read — please type it.' })
        if (!dupId) writeMsg(it.key, x.text, f)
      } catch (e) { patch(it.key, { status: 'error', note: e instanceof Error ? e.message : String(e) }) }
    }
    busy.current = false
  }
  function writeMsg(key: string, text: string, f: F) {
    patch(key, { aiState: 'Writing and checking the Telugu WhatsApp message against the letter… (up to 1 minute)', ai: undefined, aiWarn: [] })
    aiPreview(text, { kind: f.kind, doc_no: f.doc_no, doc_date: f.doc_date, organisation: f.organisation, issued_by: f.issued_by, subject: f.subject, reference_nos: f.reference_nos })
      .then(r => patch(key, { ai: r.message, aiWarn: r.warnings, aiState: '' }))
      .catch(e => { const m = e instanceof Error ? e.message : String(e); patch(key, { aiState: m === 'not_configured' ? 'The message writer is not set up yet.' : 'Could not write the message: ' + m }) })
  }
  function addFiles(list: FileList | null) {
    if (!list?.length) return
    const add: Item[] = [...list].slice(0, 20).map((file, i) => ({ key: Date.now() + '-' + i + '-' + file.name, name: file.name || 'photo.jpg', file, status: 'waiting', f: { ...EMPTY }, filled: [], note: 'Waiting…' }))
    setItems(xs => [...add, ...xs]); queue.current.push(...add); run()
  }
  async function save(it: Item) {
    if (!session || !it.file || !it.sha) return
    if ((it.f.subject || '').trim().length < 5) { patch(it.key, { note: 'Please enter the subject (at least 5 characters).' }); return }
    patch(it.key, { status: 'saving', note: 'Saving…' })
    try {
      const ext = it.file.type === 'application/pdf' ? 'pdf' : it.file.type === 'image/png' ? 'png' : 'jpg'
      const path = `${session.user.id}/${it.sha}.${ext}`
      const up = await supabase.storage.from(BUCKET).upload(path, it.file, { contentType: it.file.type, upsert: false })
      if (up.error && !/exists|Duplicate/i.test(up.error.message)) throw up.error
      const f = it.f
      const ins = await supabase.from('gl_docs').insert({ kind: f.kind, organisation: f.organisation || null, doc_no: f.doc_no || null, doc_date: f.doc_date || null, issued_by: f.issued_by || null, subject: f.subject.trim(), reference_nos: f.reference_nos || null, category: f.category || null,
        extracted_text: it.text?.slice(0, 290000) || null, wa_te: it.ai || null, file_path: path, file_name: it.name, mime_type: it.file.type, size_bytes: it.file.size, sha256: it.sha, pages: it.pages ?? null }).select('id').single()
      if (ins.error) throw ins.error
      patch(it.key, { status: 'saved', savedId: ins.data.id, note: '', teState: 'Preparing the full Telugu message…' })
      // Written WhatsApp message (server); falls back to the translation below if the writer is unavailable.
      if (!it.ai) import('../lib/ai').then(A => A.aiMessage(ins.data.id).then(r => patch(it.key, { ai: r.message, aiWarn: r.warnings, teState: '' })).catch(() => {}))
      // Translate the whole letter now and store it, so every reader gets it instantly.
      import('../lib/body').then(async B => {
        try {
          const body = B.extractBody(it.text); const s = await B.translateTe(f.subject)
          const b = body ? await B.translateTe(body, (i, n) => patch(it.key, { teState: `Translating the full letter to Telugu… ${Math.round(i / Math.max(1, n) * 100)}%` })) : ''
          patch(it.key, { te: { s, b } }); setItems(xs => xs.map(x => x.key === it.key && !x.ai ? { ...x, teState: '' } : x))
          await supabase.rpc('gl_save_telugu', { p_id: ins.data.id, p_subject: s, p_body: b })
        } catch { patch(it.key, { teState: 'Full Telugu translation could not be prepared now — open the document to try again.' }) }
      })
    } catch (e) { patch(it.key, { status: 'ready', note: errText(e) }) }
  }
  const ready = items.filter(i => i.status === 'ready')

  if (!session) return <div className="card p-8 text-center">Please <Link to="/login?next=/add" className="underline text-navy-700">sign in</Link> to add documents.</div>
  return <div>
    <h1 className="text-xl font-bold">Add G.O.s, circulars and letters</h1>
    <p className="text-sm text-slate-600 mb-4">Pick one or many files (PDF or photos, up to 20 at a time). Details and the Telugu message are prepared automatically — check and press Save.</p>
    <ErrorBox msg={err} />
    <div className="card p-5 border-2 border-dashed border-navy-300 bg-white grid sm:grid-cols-2 gap-3"
      onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); addFiles(e.dataTransfer.files) }}>
      <label className="btn-primary h-14 text-base cursor-pointer">📄 Choose PDFs / images<input type="file" multiple className="hidden" accept="application/pdf,image/*" onChange={e => { addFiles(e.target.files); e.target.value = '' }} /></label>
      <label className="btn h-14 text-base cursor-pointer border-2 border-navy-800 text-navy-800 hover:bg-navy-50">📷 Take photo<input type="file" className="hidden" accept="image/*" capture="environment" onChange={e => { addFiles(e.target.files); e.target.value = '' }} /></label>
      <div className="sm:col-span-2 text-xs text-slate-500">Tip: in WhatsApp, open the PDF → ⋮ → Save/Download, then choose it here. Do not add personal or confidential papers — everything here can be seen by all users.</div>
    </div>
    {ready.length > 1 && <div className="sticky top-16 z-20 mt-3 card p-3 flex items-center justify-between bg-emerald-50 border-emerald-200"><span className="text-sm font-semibold">{ready.length} ready to save</span><button className="btn-primary" onClick={async () => { setErr(null); for (const it of ready) await save(it) }}>Save all</button></div>}
    <div className="space-y-4 mt-4">{items.map(it => <ItemCard key={it.key} it={it} onChange={f => patch(it.key, { f })} onSave={() => save(it)} onRemove={() => setItems(xs => xs.filter(x => x.key !== it.key))} onRewrite={() => it.text && writeMsg(it.key, it.text, it.f)} />)}</div>
  </div>
}

function ItemCard({ it, onChange, onSave, onRemove, onRewrite }: { it: Item; onChange: (f: F) => void; onSave: () => void; onRemove: () => void; onRewrite: () => void }) {
  const [showText, setShowText] = useState(false); const [c, setC] = useState(false)
  const s = (k: keyof F) => (e: { target: { value: string } }) => onChange({ ...it.f, [k]: e.target.value })
  const head = { waiting: 'bg-slate-100', reading: 'bg-sky-50', ready: 'bg-white', saving: 'bg-white', saved: 'bg-emerald-50', duplicate: 'bg-amber-50', error: 'bg-red-50' }[it.status]
  const previewDoc: Doc = { id: it.savedId || 'new', kind: it.f.kind, doc_no: it.f.doc_no || null, doc_date: it.f.doc_date || null, issued_by: it.f.issued_by || null, organisation: it.f.organisation || null, subject: it.f.subject || '…', reference_nos: it.f.reference_nos || null, category: null, file_path: null, mime_type: null, uploader_name: null, created_at: '', uploaded_by: null }
  return <div className={'card overflow-hidden ' + head}>
    <div className="flex items-center gap-2 px-4 py-2 border-b border-slate-200 text-sm">
      <span className="truncate font-semibold">📎 {it.name}</span>
      <span className="ml-auto shrink-0 text-xs">{{ waiting: '⏳ Waiting', reading: '⏳ Reading', ready: '✓ Ready', saving: '⏳ Saving', saved: '✅ Saved', duplicate: '⚠ Already added', error: '✕ Problem' }[it.status]}</span>
      {it.status !== 'saving' && it.status !== 'reading' && <button className="text-slate-400 hover:text-red-600 text-xs" onClick={onRemove} aria-label="Remove from list">✕</button>}
    </div>
    <div className="p-4">
      {it.note && <div className={'text-sm mb-3 ' + (it.status === 'error' ? 'text-red-700' : it.status === 'duplicate' ? 'text-amber-800' : 'text-slate-600')}>{(it.status === 'reading' || it.status === 'waiting') && <span className="inline-block w-3 h-3 mr-2 border-2 border-navy-300 border-t-navy-800 rounded-full animate-spin align-middle" />}{it.note}
        {it.dupId && <> <Link className="underline font-semibold" to={`/d/${it.dupId}`}>Open it</Link></>}</div>}
      {it.status === 'saved' && it.savedId && <SavedBox id={it.savedId} d={previewDoc} te={it.te} teState={it.teState} ai={it.ai} />}
      {(it.status === 'ready' || it.status === 'saving' || (it.status === 'duplicate' && it.f.subject)) && <>
        {it.filled.length > 0 && <div className="text-xs text-emerald-700 mb-2">✓ {it.filled.length} details filled from the document (green). Check once.</div>}
        <DocFields f={it.f} s={s} hl={it.filled} />
        <div className="mt-4 rounded-xl border border-[#c7eebb] bg-[#f3fdef] p-3">
          <div className="flex items-center gap-2 mb-2"><span className="font-bold text-sm">✨ Telugu WhatsApp message</span>{it.ai && <button type="button" className="ml-auto text-xs underline" onClick={onRewrite}>↻ Write again</button>}</div>
          {it.aiState && <div className={'text-sm ' + (it.aiState.startsWith('Writing') ? 'text-navy-700 animate-pulse' : 'text-amber-800')}>{it.aiState.startsWith('Writing') ? '⏳ ' : ''}{it.aiState} {!it.aiState.startsWith('Writing') && <button type="button" className="underline ml-1" onClick={onRewrite}>Try again</button>}</div>}
          {it.ai && !!it.aiWarn?.length && <div className="rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-sm p-2 mb-2"><b>⚠ Check these points against the letter before sharing:</b><ul className="list-disc ml-5 mt-1">{it.aiWarn.map((w, i) => <li key={i}>{w}</li>)}</ul></div>}
          {it.ai && !it.aiWarn?.length && <div className="text-xs text-emerald-800 mb-2">✓ Checked against the letter — no mismatch found. Still read it once before sharing.</div>}
          {it.ai && <><pre className="whitespace-pre-wrap text-sm bg-[#e7fbe0] border border-[#c7eebb] rounded-xl p-3 font-sans max-h-[60vh] overflow-auto">{it.ai}</pre>
            <div className="flex gap-2 mt-2"><button type="button" className="btn-primary h-9" onClick={async () => { setC(await copyText(it.ai! + '\n\n' + FOOTER)); setTimeout(() => setC(false), 2000) }}>{c ? '✓ Copied' : '📋 Copy'}</button><button type="button" className="btn h-9 bg-[#25D366] text-white" onClick={() => shareText(it.ai! + '\n\n' + FOOTER)}>WhatsApp</button><span className="text-[11px] text-slate-500 self-center">Save to add the library link to the message.</span></div></>}
          {!it.ai && !it.aiState && <pre className="whitespace-pre-wrap text-sm font-sans text-slate-600">{messageTe(previewDoc, '(link after saving)')}</pre>}
        </div>
        {it.text && <button type="button" className="text-xs underline mt-2" onClick={() => setShowText(!showText)}>{showText ? 'Hide' : 'Show'} text read from the document</button>}
        {showText && <pre className="mt-2 max-h-48 overflow-auto text-xs whitespace-pre-wrap bg-slate-50 p-2 rounded border">{it.text?.trim()}</pre>}
        {it.status !== 'duplicate' && <div className="flex justify-end mt-3"><button className="btn-primary" disabled={it.status === 'saving'} onClick={onSave}>{it.status === 'saving' ? 'Saving…' : 'Save to library'}</button></div>}
      </>}
    </div>
  </div>
}
function SavedBox({ id, d, te, teState, ai }: { id: string; d: Doc; te?: { s: string; b: string }; teState?: string; ai?: string }) {
  const [c, setC] = useState(false)
  const msg = ai ? withLink(ai, docLink(id)) : te ? messageTeFull({ ...d, id }, te.s, te.b, docLink(id)) : messageTe({ ...d, id }, docLink(id))
  return <div>
    <div className="flex flex-wrap gap-2 items-center">
      <span className="text-sm text-emerald-800 font-semibold mr-auto">Saved. {ai || te ? 'Telugu message ready — share it now:' : ''}</span>
      <button className="btn-primary h-9" disabled={!ai && !te && !!teState && !teState.startsWith('Full')} onClick={async () => { setC(await copyText(msg)); setTimeout(() => setC(false), 2000) }}>{c ? '✓ Copied' : '📋 Copy Telugu message'}</button>
      <button className="btn h-9 bg-[#25D366] text-white" disabled={!ai && !te && !!teState && !teState.startsWith('Full')} onClick={() => shareText(msg)}>WhatsApp</button>
      <Link className="btn-ghost h-9 bg-white" to={`/d/${id}`}>Open</Link>
    </div>
    {teState && !ai && <div className={'text-sm mt-2 ' + (teState.startsWith('Full') ? 'text-amber-700' : 'text-navy-700 animate-pulse')}>⏳ {teState}</div>}
    {(ai || te) && <details className="mt-2" open={!!ai}><summary className="text-sm font-semibold cursor-pointer">See the full Telugu message</summary><pre className="whitespace-pre-wrap text-sm bg-[#e7fbe0] border border-[#c7eebb] rounded-xl p-3 mt-2 font-sans max-h-[50vh] overflow-auto">{msg}</pre></details>}
  </div>
}
