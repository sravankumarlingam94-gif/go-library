import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
type A = { session: Session | null; isMod: boolean; ready: boolean; name: string }
const Ctx = createContext<A>({ session: null, isMod: false, ready: false, name: '' })
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null); const [isMod, setMod] = useState(false); const [ready, setReady] = useState(false)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true) })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => { if (!session) { setMod(false); return } supabase.from('gl_moderators').select('user_id').eq('user_id', session.user.id).maybeSingle().then(r => setMod(!!r.data)) }, [session])
  const name = (session?.user.user_metadata?.full_name as string) || session?.user.email?.split('@')[0] || ''
  return <Ctx.Provider value={{ session, isMod, ready, name }}>{children}</Ctx.Provider>
}
export const useAuth = () => useContext(Ctx)
