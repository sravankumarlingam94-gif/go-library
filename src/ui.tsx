import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from './lib/auth'
import { supabase, APP_VERSION } from './lib/supabase'

export function Shell({ children }: { children: ReactNode }) {
  const { session, name } = useAuth(); const nav = useNavigate()
  return <div className="min-h-screen flex flex-col">
    <header className="bg-navy-900 text-white sticky top-0 z-30 shadow">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center gap-3">
        <Link to="/" className="flex items-center gap-3 min-w-0">
          <img src="./icon-192.png" alt="" className="w-9 h-9 rounded-lg" />
          <div className="min-w-0"><div className="font-extrabold leading-tight truncate">GO &amp; Letters Library</div><div className="text-[11px] text-navy-200 leading-tight truncate">జీవోలు, సర్క్యులర్లు & లేఖలు — ఒకే చోట</div></div>
        </Link>
        <div className="ml-auto flex items-center gap-2">
          <button className="btn h-9 bg-saffron text-navy-950 hover:brightness-105" onClick={() => nav(session ? '/add' : '/login?next=/add')}>＋ <span className="hidden sm:inline">Add GO / Letter</span><span className="sm:hidden">Add</span></button>
          {session ? <UserMenu name={name} /> : <Link to="/login" className="btn h-9 border border-white/30 hover:bg-white/10">Sign in</Link>}
        </div>
      </div>
    </header>
    <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-5">{children}</main>
    <footer className="text-center text-[11px] text-slate-400 py-4">Version {APP_VERSION}</footer>
  </div>
}
function UserMenu({ name }: { name: string }) {
  const [o, setO] = useState(false)
  return <div className="relative">
    <button className="btn h-9 border border-white/30 hover:bg-white/10 max-w-[9rem]" onClick={() => setO(!o)}><span className="truncate">👤 {name}</span></button>
    {o && <div className="absolute right-0 mt-2 w-48 card p-1 text-slate-800 text-sm" onMouseLeave={() => setO(false)}>
      <Link to="/mine" className="block px-3 py-2 rounded hover:bg-slate-100" onClick={() => setO(false)}>My uploads</Link>
      <button className="block w-full text-left px-3 py-2 rounded hover:bg-slate-100" onClick={async () => { const np = prompt('New password (at least 8 characters)'); if (!np) return; if (np.length < 8) return alert('At least 8 characters.'); const { error } = await supabase.auth.updateUser({ password: np }); alert(error ? error.message : 'Password changed.') }}>Change password</button>
      <button className="block w-full text-left px-3 py-2 rounded hover:bg-slate-100 text-red-700" onClick={() => { supabase.auth.signOut(); setO(false) }}>Sign out</button>
    </div>}
  </div>
}
export const KindBadge = ({ k }: { k: string }) => {
  const c: Record<string, string> = { GO: 'bg-navy-800 text-white', Memo: 'bg-emerald-100 text-emerald-800', Circular: 'bg-amber-100 text-amber-800', Proceedings: 'bg-violet-100 text-violet-800', Letter: 'bg-sky-100 text-sky-800', Notification: 'bg-rose-100 text-rose-800', Other: 'bg-slate-200 text-slate-700' }
  return <span className={'badge ' + (c[k] || c.Other)}>{k === 'GO' ? 'G.O.' : k}</span>
}
export const Spinner = ({ label }: { label?: string }) => <div className="flex items-center gap-2 text-slate-500 text-sm py-6 justify-center"><span className="w-4 h-4 border-2 border-navy-300 border-t-navy-800 rounded-full animate-spin" />{label || 'Loading…'}</div>
export const ErrorBox = ({ msg }: { msg: string | null }) => msg ? <div className="rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm px-3 py-2 mb-3">{msg}</div> : null
export function copyText(t: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(t).then(() => true, () => legacy(t))
  return Promise.resolve(legacy(t))
}
function legacy(t: string) { const a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select(); let ok = false; try { ok = document.execCommand('copy') } catch { ok = false } a.remove(); return ok }
export const waLink = (t: string) => 'https://wa.me/?text=' + encodeURIComponent(t)
/** Opens the phone's share sheet (WhatsApp appears there); falls back to WhatsApp Web with the text. */
export async function shareText(t: string) {
  const nav = navigator as Navigator & { share?: (d: { text: string }) => Promise<void> }
  if (nav.share && /Android|iPhone|iPad/i.test(navigator.userAgent)) { try { await nav.share({ text: t }); return } catch { /* cancelled */ return } }
  if (t.length > 1800) { await copyText(t); alert('The message is long, so it has been copied. Paste it in WhatsApp.'); window.open('https://web.whatsapp.com/', '_blank'); return }
  window.open(waLink(t), '_blank')
}
