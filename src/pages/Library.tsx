import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase, errText } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { KINDS, ORGS, CATEGORIES, CAT_TE } from '../lib/meta'
import { toTelugu, fmtD, type Doc } from '../lib/telugu'
import { KindBadge, Spinner, ErrorBox } from '../ui'

const PER = 30
const COLS = 'id, kind, doc_no, doc_date, issued_by, organisation, subject, reference_nos, category, file_path, mime_type, uploader_name, created_at, uploaded_by'

export default function Library({ mine }: { mine?: boolean }) {
  const { session } = useAuth()
  const [sp, setSp] = useSearchParams()
  const q = sp.get('q') || '', kind = sp.get('kind') || '', org = sp.get('org') || '', cat = sp.get('cat') || '', year = sp.get('year') || ''
  const [text, setText] = useState(q)
  const [rows, setRows] = useState<Doc[] | null>(null); const [total, setTotal] = useState(0); const [limit, setLimit] = useState(PER)
  const [err, setErr] = useState<string | null>(null)
  const setP = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }); setLimit(PER) }

  useEffect(() => { setText(q) }, [q])
  useEffect(() => {
    let live = true
    ;(async () => {
      setErr(null); if (limit === PER) setRows(null)
      const base = () => {
        let b = supabase.from('gl_docs').select(COLS, { count: 'exact' }).is('deleted_at', null)
        if (kind) b = b.eq('kind', kind); if (org) b = b.eq('organisation', org); if (cat) b = b.eq('category', cat)
        if (year) b = b.gte('doc_date', `${year}-01-01`).lte('doc_date', `${year}-12-31`)
        if (mine && session) b = b.eq('uploaded_by', session.user.id)
        return b
      }
      const s = q.trim()
      let data: Doc[] = [], count = 0
      if (s) {
        const words = s.split(/\s+/).map(w => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean)
        const fts = words.length ? base().textSearch('search', words.map(w => w + ':*').join(' & '), { config: 'simple' }).order('doc_date', { ascending: false, nullsFirst: false }).limit(limit) : null
        const byNo = /\d/.test(s) ? base().ilike('doc_no', `%${s.replace(/[%_]/g, '')}%`).limit(limit) : null
        const [a, b] = await Promise.all([fts, byNo])
        if (a?.error || b?.error) { if (live) { setErr(errText(a?.error || b?.error)); setRows([]) } return }
        const seen = new Set<string>(); for (const r of [...((b?.data as Doc[]) || []), ...((a?.data as Doc[]) || [])]) if (!seen.has(r.id)) { seen.add(r.id); data.push(r) }
        count = Math.max(a?.count || 0, b?.count || 0, data.length)
      } else {
        const r = await base().order('doc_date', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }).limit(limit)
        if (r.error) { if (live) { setErr(errText(r.error)); setRows([]) } return }
        data = r.data as Doc[]; count = r.count || 0
      }
      if (live) { setRows(data); setTotal(count) }
    })()
    return () => { live = false }
  }, [q, kind, org, cat, year, limit, mine, session])

  if (mine && !session) return <div className="card p-8 text-center"><Link className="underline" to="/login?next=/mine">Sign in</Link> to see your uploads.</div>
  const y = new Date().getFullYear(); const years = Array.from({ length: 22 }, (_, i) => String(y + 1 - i))
  return <div>
    {!mine && <section className="rounded-2xl bg-gradient-to-br from-navy-800 via-navy-900 to-navy-950 text-white p-5 sm:p-8 mb-5 shadow-lg relative overflow-hidden">
      <div className="absolute -right-10 -top-10 w-56 h-56 rounded-full bg-saffron/20 blur-2xl" />
      <h1 className="text-xl sm:text-3xl font-extrabold">Find any G.O., circular or letter in seconds</h1>
      <p className="text-navy-100 text-sm mt-1">ఏ జీవో, సర్క్యులర్ లేదా లేఖ అయినా క్షణాల్లో వెతకండి — ప్రతి దానికి తెలుగు వాట్సాప్ సందేశం సిద్ధం.</p>
      <form className="mt-4 flex gap-2" onSubmit={e => { e.preventDefault(); setP('q', text.trim()) }}>
        <input className="input h-12 text-base text-slate-900 flex-1" placeholder="Search: G.O. number, subject words, DA, holidays, transfer…" value={text} onChange={e => setText(e.target.value)} aria-label="Search" />
        <button className="btn h-12 px-5 bg-saffron text-navy-950 hover:brightness-105">Search</button>
      </form>
    </section>}
    {mine && <h1 className="text-xl font-bold mb-3">My uploads</h1>}
    <div className="flex flex-wrap gap-2 mb-3">
      <Chip on={!kind} onClick={() => setP('kind', '')}>All</Chip>
      {KINDS.map(k => <Chip key={k} on={kind === k} onClick={() => setP('kind', kind === k ? '' : k)}>{k === 'GO' ? 'G.O.s' : k}</Chip>)}
    </div>
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
      <select className="input" value={org} onChange={e => setP('org', e.target.value)} aria-label="Issued by"><option value="">All organisations</option>{ORGS.map(o => <option key={o}>{o}</option>)}</select>
      <select className="input" value={cat} onChange={e => setP('cat', e.target.value)} aria-label="Topic"><option value="">All topics</option>{CATEGORIES.map(c => <option key={c} value={c}>{c} · {CAT_TE[c]}</option>)}</select>
      <select className="input" value={year} onChange={e => setP('year', e.target.value)} aria-label="Year"><option value="">All years</option>{years.map(v => <option key={v}>{v}</option>)}</select>
      {(q || kind || org || cat || year) ? <button className="btn-ghost bg-white" onClick={() => { setSp(new URLSearchParams(), { replace: true }); setText('') }}>Clear filters</button> : <div />}
    </div>
    <ErrorBox msg={err} />
    {rows === null ? <Spinner /> : rows.length === 0 ? <div className="card p-10 text-center text-slate-500">
      {q || kind || org || cat || year ? 'Nothing matches. Try fewer words or clear the filters.' : <>The library is empty. <Link className="underline text-navy-700" to="/add">Add the first G.O. or letter</Link>.</>}
    </div> : <>
      <div className="text-xs text-slate-500 mb-2">{total} {total === 1 ? 'document' : 'documents'}</div>
      <div className="grid gap-3">{rows.map(d => <Card key={d.id} d={d} />)}</div>
      {rows.length < total && <div className="text-center mt-4"><button className="btn-ghost bg-white" onClick={() => setLimit(limit + PER)}>Show more</button></div>}
    </>}
  </div>
}
function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} className={'h-9 px-4 rounded-full text-sm font-semibold border transition ' + (on ? 'bg-navy-800 text-white border-navy-800' : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50')}>{children}</button>
}
function Card({ d }: { d: Doc }) {
  return <Link to={`/d/${d.id}`} className="card p-4 hover:shadow-md hover:border-navy-300 transition block">
    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
      <KindBadge k={d.kind} />{d.organisation && <span className="font-semibold text-slate-700">{d.organisation}</span>}
      {d.doc_no && <span className="font-mono text-slate-700 break-all">{d.doc_no}</span>}
      {d.doc_date && <span>· {fmtD(d.doc_date)}</span>}
      {d.category && <span className="badge bg-slate-100 text-slate-600">{d.category}</span>}
    </div>
    <div className="font-semibold leading-snug line-clamp-3">{d.subject}</div>
    <div className="text-sm text-slate-600 mt-1 line-clamp-2">{toTelugu(d.subject)}</div>
    <div className="text-[11px] text-slate-400 mt-2">Added by {d.uploader_name || '—'} · {fmtD(d.created_at)}</div>
  </Link>
}
