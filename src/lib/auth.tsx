import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './api'

interface AuthState {
  listo: boolean
  email: string | null
  demo: boolean
  login(email: string, pass: string): Promise<void>
  logout(): Promise<void>
}

const Ctx = createContext<AuthState>(null!)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [listo, setListo] = useState(!supabase)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setListo(true) })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const value: AuthState = {
    listo,
    demo: !supabase,
    email: supabase ? session?.user.email ?? null : 'demo@cancha',
    async login(email, pass) {
      const { error } = await supabase!.auth.signInWithPassword({ email, password: pass })
      if (error) throw new Error(error.message.includes('Invalid') ? 'Email o contraseña incorrectos' : error.message)
    },
    async logout() {
      await supabase?.auth.signOut()
    },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
