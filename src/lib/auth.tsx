import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { api, supabase } from './api'
import type { Perfil } from './types'

interface AuthState {
  listo: boolean
  email: string | null
  demo: boolean
  perfil: Perfil | null
  esAdmin: boolean
  login(email: string, pass: string): Promise<void>
  logout(): Promise<void>
}

const Ctx = createContext<AuthState>(null!)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [listo, setListo] = useState(!supabase)
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const uid = session?.user.id

  useEffect(() => {
    if (supabase && !uid) { setPerfil(null); return }
    api.miPerfil().then(setPerfil).catch(() => setPerfil(null))
  }, [uid])

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setListo(true) })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const value: AuthState = {
    listo,
    demo: !supabase,
    perfil,
    esAdmin: perfil?.rol === 'admin' && perfil.activo,
    email: supabase ? session?.user.email ?? null : 'demo@cancha',
    async login(email, pass) {
      const { error } = await supabase!.auth.signInWithPassword({ email, password: pass })
      if (error) throw new Error(/invalid/i.test(error.message) ? 'Email o contraseña incorrectos' : /banned/i.test(error.message) ? 'Tu usuario está desactivado. Consultá con el administrador.' : error.message)
    },
    async logout() {
      await supabase?.auth.signOut()
    },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
