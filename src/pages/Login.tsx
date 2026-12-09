import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase, errText } from '../lib/supabase'
import { ErrorBox } from '../ui'
export default function Login() {
  const [sp] = useSearchParams(); const nav = useNavigate(); const next = sp.get('next') || '/'
  const [mode, setMode] = useState<'in' | 'up'>('in'); const [show, setShow] = useState(false)
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [name, setName] = useState('')
  const [err, setErr] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null); const [busy, setBusy] = useState(false)
  async function go(e: FormEvent) {
    e.preventDefault(); setErr(null); setOk(null); setBusy(true)
    try {
      const em = email.trim().toLowerCase()
      if (mode === 'in') { const { error } = await supabase.auth.signInWithPassword({ email: em, password: pw }); if (error) throw error; nav(next, { replace: true }) }
      else {
        const { data, error } = await supabase.auth.signUp({ email: em, password: pw, options: { data: { full_name: name.trim() }, emailRedirectTo: location.origin + location.pathname } })
        if (error) throw error
        if (data.session) nav(next, { replace: true })
        else { setOk('Account created. A confirmation mail has been sent to ' + em + '. Open it and tap the link (if the page it opens shows an error, ignore it — your account is confirmed). Then sign in here.'); setMode('in') }
      }
    } catch (x) { setErr(errText(x)) } finally { setBusy(false) }
  }
  return <div className="max-w-md mx-auto card p-6 mt-4">
    <h1 className="text-xl font-bold mb-1">{mode === 'in' ? 'Sign in' : 'Create account'}</h1>
    <p className="text-sm text-slate-500 mb-4">Anyone can search and read without signing in. Sign in to add G.O.s and letters.</p>
    <ErrorBox msg={err} />{ok && <div className="rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm px-3 py-2 mb-3">{ok}</div>}
    <form onSubmit={go} className="space-y-3">
      {mode === 'up' && <label className="block"><span className="label">Full name</span><input className="input" required value={name} onChange={e => setName(e.target.value)} /></label>}
      <label className="block"><span className="label">Email</span><input className="input" type="email" required autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label className="block"><span className="label">Password {mode === 'up' && '(at least 8 characters)'}</span><div className="flex gap-2"><input className="input" type={show ? 'text' : 'password'} required minLength={8} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} value={pw} onChange={e => setPw(e.target.value)} /><button type="button" className="btn-ghost px-3" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button></div></label>
      <button className="btn-primary w-full h-11" disabled={busy}>{busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : 'Create account'}</button>
    </form>
    <button className="text-sm text-navy-700 underline mt-4" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setErr(null); setOk(null) }}>{mode === 'in' ? 'New here? Create an account' : 'Already have an account? Sign in'}</button>
  </div>
}
