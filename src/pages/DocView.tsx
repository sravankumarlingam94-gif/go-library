import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase, errText, fileUrl } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { messageTe, messageEn, messageTeFull, toTelugu, fmtD, KIND_EN, type Doc } from '../lib/telugu'
import { extractBody, translateTe } from '../lib/body'
import { aiMessage, withLink } from '../lib/ai'
import { KINDS, ORGS, CATEGORIES } from '../lib/meta'
import { KindBadge, Spinner, ErrorBox, copyText, shareText } from '../ui'

const COLS = 'id, kind, doc_no, doc_date, issued_by, organisation, subject, reference_nos, category, file_path, mime_type, uploader_name, created_at, uploaded_by, pages'
const FULL = COLS + ', extracted_text, subject_te, body_te, wa_te'
export const docLink = (id: string) => `${location.origin}${location.pathname}#/d/${id}`

/** Pulls the number part of each reference ("225/JS(Per.)/2026") so related orders already in the library can be linked. */
export function refKeys(refs: string | null): string[] {
  if (!refs) return []
  const out = new Set<string>()
  for (const m of refs.matchAll(/No\.?\s*([0-9]{1,6}(?:\/[^\s,;]+)?)/gi)) { const k = m[1].replace(/[.,;)]+$/, ''); if (k.length >= 2) out.add(k) }
  return [...out].slice(0, 8)
}
const core = (no: string | null) => { const m = no?.match(/No\.?\s*([0-9]{1,6}(?:\/[^\s,;]+)?)/i); return m ? m[1].replace(/[.,;)]+$/, '') : '' }

export default function DocView() {
  const { id } = useParams(); const nav = useNavigate(); const { session, isMod } = useAuth()
  const [d, setD] = useState<Doc | null | undefined>(undefined); const [err, setErr] = useState<string | null>(null)
  const [lang, setLang] = useState<'ai' | 'full' | 'te' | 'en'>('ai'); const [ai, setAi] = useState<string | null>(null); const [aiWarn, setAiWarn] = useState<string[]>([]); const [aiState, setAiState] = useState<string | null>(null); const [tr, setTr] = useState<{ s: string; b: string } | null>(null); const [trState, setTrState] = useState<string | null>(null); const [copied, setCopied] = useState(false); const [edit, setEdit] = useState(false)
  const [related, setRelated] = useState<Doc[]>([]); const [citedBy, setCitedBy] = useState<Doc[]>([])
  async function load() {
    const r = await supabase.from('gl_docs').select(FULL).eq('id', id!).maybeSingle()
    if (r.error) { setErr(errText(r.error)); setD(null); return }
    setD(r.data as Doc | null)
  }
  useEffect(() => { setD(undefined); load() }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  async function runAi(regen = false) {
    if (!d) return
    if (!session) { setAiState('signin'); return }
    setAiState('Writing and checking the Telugu WhatsApp message… (up to 1 minute)')
    try { const r = await aiMessage(d.id, regen); setAi(r.message); setAiWarn(r.warnings); setAiState(null) }
    catch (e) { const m = e instanceof Error ? e.message : String(e); setAiState(m === 'not_configured' ? 'notcfg' : 'err:' + m) }
  }
  useEffect(() => {
    if (!d) return
    const w = (d as Doc & { wa_te?: string | null }).wa_te
    if (w) { setAi(w); setAiState(null) } else { setAi(null); runAi() }
  }, [d, session]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!d) return
    if (d.body_te || d.subject_te) { setTr({ s: d.subject_te || '', b: d.body_te || '' }); setTrState(null); return }
    let live = true
    ;(async () => {
      try {
        setTrState('Preparing the full Telugu text…')
        const body = extractBody(d.extracted_text)
        const s = await translateTe(d.subject.replace(/\s+/g, ' '))
        const b = body ? await translateTe(body, (i, n) => live && setTrState(`Translating to Telugu… ${Math.round((i / Math.max(1, n)) * 100)}%`)) : ''
        if (!live) return
        setTr({ s, b }); setTrState(null)
        if (session) supabase.rpc('gl_save_telugu', { p_id: d.id, p_subject: s, p_body: b }).then(() => {})
      } catch (e) { if (live) { setTrState(null); setTr(null); setErr(e instanceof Error ? e.message : String(e)) } }
    })()
    return () => { live = false }
  }, [d, session])
  useEffect(() => {
    if (!d) return
    const keys = refKeys(d.reference_nos)
    Promise.all(keys.map(k => supabase.from('gl_docs').select(COLS).is('deleted_at', null).ilike('doc_no', `%${k}%`).neq('id', d.id).limit(3))).then(rs => {
      const m = new Map<string, Doc>(); rs.forEach(r => ((r.data as Doc[]) || []).forEach(x => m.set(x.id, x))); setRelated([...m.values()])
    })
    const c = core(d.doc_no)
    if (c && c.includes('/')) supabase.from('gl_docs').select(COLS).is('deleted_at', null).ilike('reference_nos', `%${c}%`).neq('id', d.id).limit(10).then(r => setCitedBy((r.data as Doc[]) || []))
    else setCitedBy([])
  }, [d])

  if (d === undefined) return <Spinner />
  if (!d) return <div className="card p-8 text-center"><ErrorBox msg={err} />This document is not available. <Link className="underline" to="/">Back to library</Link></div>
  const link = docLink(d.id)
  const msg = lang === 'ai' ? (ai ? withLink(ai, link) : '') : lang === 'en' ? messageEn(d, link) : lang === 'te' || !tr ? messageTe(d, link) : messageTeFull(d, tr.s, tr.b, link)
  const url = d.file_path ? fileUrl(d.file_path) : ''
  const canEdit = !!session && (d.uploaded_by === session.user.id || isMod)

  return <div className="grid lg:grid-cols-5 gap-5">
    <div className="lg:col-span-3 space-y-4">
      <button className="text-sm text-navy-700 hover:underline" onClick={() => (history.length > 1 ? nav(-1) : nav('/'))}>← Back</button>
      <div className="card p-5">
        <div className="flex flex-wrap items-center gap-2 text-xs mb-2"><KindBadge k={d.kind} />{d.organisation && <span className="font-semibold">{d.organisation}</span>}{d.category && <span className="badge bg-slate-100 text-slate-600">{d.category}</span>}</div>
        <h1 className="text-lg sm:text-xl font-bold leading-snug">{d.subject}</h1>
        <p className="mt-2 text-slate-700 leading-relaxed">{toTelugu(d.subject)}</p>
        <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2 mt-4 text-sm">
          <Row k="Number">{d.doc_no ? <span className="font-mono break-all">{d.doc_no}</span> : '—'}</Row>
          <Row k="Date">{fmtD(d.doc_date) || '—'}</Row>
          <Row k="Issued by">{d.issued_by || '—'}</Row>
          <Row k="Type">{KIND_EN[d.kind]}</Row>
          {d.reference_nos && <div className="sm:col-span-2"><Row k="References">{d.reference_nos}</Row></div>}
        </dl>
        <div className="text-[11px] text-slate-400 mt-4">Added by {d.uploader_name || '—'} on {fmtD(d.created_at)}</div>
        <div className="flex flex-wrap gap-2 mt-4">
          {url && <a className="btn-primary" href={url} target="_blank" rel="noopener">📄 Open full copy</a>}
          {url && <a className="btn-ghost bg-white" href={url} download>⬇ Download</a>}
          {canEdit && <button className="btn-ghost bg-white" onClick={() => setEdit(true)}>✎ Edit</button>}
          {canEdit && <button className="btn-ghost bg-white text-red-700" onClick={async () => { if (!confirm('Remove this document from the library?')) return; const r = await supabase.from('gl_docs').update({ deleted_at: new Date().toISOString() }).eq('id', d.id); if (r.error) setErr(errText(r.error)); else nav('/') }}>🗑 Remove</button>}
        </div>
        <ErrorBox msg={err} />
      </div>
      {url && (d.mime_type?.startsWith('image/') ? <img src={url} alt={d.subject} className="card w-full" /> :
        <div className="card overflow-hidden hidden sm:block"><iframe title="Document" src={url} className="w-full h-[75vh]" /></div>)}
    </div>
    <div className="lg:col-span-2 space-y-4">
      <div className="card p-4 lg:sticky lg:top-20">
        <div className="flex items-center justify-between mb-2"><div className="font-bold">WhatsApp message</div>
          <div className="flex rounded-lg border border-slate-300 overflow-hidden text-sm">{(['ai', 'full', 'te', 'en'] as const).map(l => <button key={l} className={'px-2.5 h-8 text-xs sm:text-sm ' + (lang === l ? 'bg-navy-800 text-white' : 'bg-white')} onClick={() => setLang(l)}>{l === 'ai' ? '✨ సందేశం' : l === 'full' ? 'అనువాదం' : l === 'te' ? 'చిన్నది' : 'English'}</button>)}</div></div>
        {lang === 'ai' && aiState && <div className={'text-sm mb-2 ' + (aiState.startsWith('Writing') ? 'text-navy-700 animate-pulse' : 'text-amber-800')}>
          {aiState.startsWith('Writing') ? '⏳ ' + aiState : aiState === 'signin' ? <>The full Telugu message is prepared once by a signed-in user. <Link className="underline" to={`/login?next=/d/${d.id}`}>Sign in</Link> or see “అనువాదం”.</> : aiState === 'notcfg' ? 'The message writer is being set up. Meanwhile use “అనువాదం” (full translation).' : <>Could not prepare the message: {aiState.slice(4)} <button className="underline ml-1" onClick={() => runAi()}>Try again</button></>}
        </div>}
        {lang === 'ai' && ai && aiWarn.length > 0 && <div className="rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-sm p-2 mb-2"><b>⚠ Check these points against the original before sharing:</b><ul className="list-disc ml-5 mt-1">{aiWarn.map((w, i) => <li key={i}>{w}</li>)}</ul></div>}
        {lang === 'full' && trState && <div className="text-sm text-navy-700 mb-2 animate-pulse">⏳ {trState}</div>}
        {lang === 'full' && !trState && !tr && <div className="text-xs text-amber-700 mb-2">Full Telugu text is not available right now; showing the short message.</div>}
        {msg && <pre className="whitespace-pre-wrap text-sm bg-[#e7fbe0] border border-[#c7eebb] rounded-xl p-3 max-h-[60vh] overflow-auto font-sans">{msg}</pre>}
        <div className="grid grid-cols-2 gap-2 mt-3">
          <button className="btn-primary" disabled={!msg} onClick={async () => { const ok = await copyText(msg); setCopied(ok); setTimeout(() => setCopied(false), 2000) }}>{copied ? '✓ Copied' : '📋 Copy'}</button>
          <button className="btn bg-[#25D366] text-white hover:brightness-105" disabled={!msg || (lang === 'full' && !!trState)} onClick={() => shareText(msg)}>Share on WhatsApp</button>
        </div>
        <p className="text-[11px] text-slate-500 mt-2">“✨ సందేశం” is written automatically from the whole letter; “అనువాదం” is a line-by-line machine translation; “చిన్నది” is the short version. Check names, numbers and dates against the original copy before posting.</p>
        {lang === 'ai' && ai && canEdit && <button className="text-xs underline mt-1" onClick={() => runAi(true)}>↻ Write the message again</button>}
      </div>
      {(related.length > 0 || citedBy.length > 0) && <div className="card p-4">
        {related.length > 0 && <><div className="font-bold mb-2">Referred orders in the library</div><List items={related} /></>}
        {citedBy.length > 0 && <><div className="font-bold mb-2 mt-3">Later orders that refer to this</div><List items={citedBy} /></>}
      </div>}
    </div>
    {edit && <EditModal d={d} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); load() }} />}
  </div>
}
const Row = ({ k, children }: { k: string; children: React.ReactNode }) => <div><dt className="text-xs text-slate-500">{k}</dt><dd className="font-medium">{children}</dd></div>
const List = ({ items }: { items: Doc[] }) => <ul className="space-y-2">{items.map(x => <li key={x.id}><Link className="block rounded-lg border border-slate-200 p-2 hover:bg-slate-50" to={`/d/${x.id}`}><div className="text-xs font-mono text-slate-600">{x.doc_no} {x.doc_date && '· ' + fmtD(x.doc_date)}</div><div className="text-sm line-clamp-2">{x.subject}</div></Link></li>)}</ul>

function EditModal({ d, onClose, onSaved }: { d: Doc; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ kind: d.kind, organisation: d.organisation || '', doc_no: d.doc_no || '', doc_date: d.doc_date || '', issued_by: d.issued_by || '', subject: d.subject, reference_nos: d.reference_nos || '', category: d.category || '' })
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false)
  const s = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  return <div className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center p-4 overflow-y-auto" onClick={onClose}>
    <form className="card w-full max-w-2xl p-5 mt-10" onClick={e => e.stopPropagation()} onSubmit={async e => {
      e.preventDefault(); setBusy(true); setErr(null)
      const r = await supabase.from('gl_docs').update({ ...f, ...(f.subject !== d.subject ? { subject_te: null } : {}), organisation: f.organisation || null, doc_no: f.doc_no || null, doc_date: f.doc_date || null, issued_by: f.issued_by || null, reference_nos: f.reference_nos || null, category: f.category || null }).eq('id', d.id)
      setBusy(false); if (r.error) setErr(errText(r.error)); else onSaved()
    }}>
      <div className="flex justify-between mb-3"><h2 className="font-bold text-lg">Edit details</h2><button type="button" className="btn-ghost h-8" onClick={onClose}>✕</button></div>
      <ErrorBox msg={err} />
      <DocFields f={f} s={s} />
      <div className="flex justify-end gap-2 mt-4"><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></div>
    </form>
  </div>
}
type F = { kind: string; organisation: string; doc_no: string; doc_date: string; issued_by: string; subject: string; reference_nos: string; category: string }
export function DocFields({ f, s, hl = [] }: { f: F; s: (k: keyof F) => (e: { target: { value: string } }) => void; hl?: string[] }) {
  const c = (k: string) => 'input' + (hl.includes(k) ? ' ring-2 ring-emerald-400' : '')
  return <div className="grid sm:grid-cols-2 gap-3">
    <label><span className="label">Type</span><select className={c('kind')} value={f.kind} onChange={s('kind')}>{KINDS.map(k => <option key={k} value={k}>{KIND_EN[k]}</option>)}</select></label>
    <label><span className="label">Organisation</span><select className={c('organisation')} value={f.organisation} onChange={s('organisation')}><option value="">—</option>{ORGS.map(o => <option key={o}>{o}</option>)}</select></label>
    <label><span className="label">G.O. / Memo / Letter No.</span><input className={c('doc_no')} value={f.doc_no} onChange={s('doc_no')} /></label>
    <label><span className="label">Date</span><input type="date" className={c('doc_date')} value={f.doc_date} onChange={s('doc_date')} /></label>
    <label className="sm:col-span-2"><span className="label">Subject *</span><textarea required minLength={5} className={c('subject') + ' h-24 py-2'} value={f.subject} onChange={s('subject')} /></label>
    <label><span className="label">Issued by</span><input className={c('issued_by')} value={f.issued_by} onChange={s('issued_by')} /></label>
    <label><span className="label">Topic</span><select className={c('category')} value={f.category} onChange={s('category')}><option value="">—</option>{CATEGORIES.map(x => <option key={x}>{x}</option>)}</select></label>
    <label className="sm:col-span-2"><span className="label">References</span><input className={c('reference_nos')} value={f.reference_nos} onChange={s('reference_nos')} /></label>
  </div>
}
