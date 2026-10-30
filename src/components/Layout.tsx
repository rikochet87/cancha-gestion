import { NavLink, Outlet } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { useAuth } from '../lib/auth'
import { api } from '../lib/api'
import Brand from './Brand'
import InstallButton from './InstallButton'

const I = {
  inicio: 'M3 12l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  turnos: 'M8 2v4M16 2v4M3 9h18M5 5h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2z',
  buffet: 'M3 7h18l-2 12H5L3 7zm5 0V5a4 4 0 018 0v2',
  stock: 'M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8',
  caja: 'M3 6h18v12H3zM3 10h18M7 15h3',
  config: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z',
}

export const Icon = ({ d, className = 'w-5 h-5' }: { d: string; className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
)

const NAV = [
  { to: '/', label: 'Inicio', icon: I.inicio },
  { to: '/turnos', label: 'Turnos', icon: I.turnos },
  { to: '/buffet', label: 'Buffet', icon: I.buffet },
  { to: '/stock', label: 'Stock', icon: I.stock },
  { to: '/caja', label: 'Caja', icon: I.caja },
  { to: '/config', label: 'Ajustes', icon: I.config },
]

export default function Layout() {
  const { email, logout, demo, perfil, esAdmin } = useAuth()
  const nav = NAV.filter((n) => n.to !== '/config' || esAdmin)
  const [nombre, setNombre] = useState('')
  const [online, setOnline] = useState(navigator.onLine)

  useEffect(() => {
    api.getConfig().then((c) => setNombre(c.nombre_negocio)).catch(() => {})
    const on = () => setOnline(true), off = () => setOnline(false)
    window.addEventListener('online', on); window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])

  const link = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-lime-400 text-black font-bold shadow-[0_0_20px_-6px_rgba(126,245,27,.8)]' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'}`

  return (
    <div className="min-h-dvh lg:pl-60">
      {/* Sidebar escritorio */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-60 flex-col border-r border-slate-800 bg-black/60 backdrop-blur p-4">
        <div className="flex flex-col items-center text-center px-2 mb-7">
          <img src="/icons/logo.png" className="w-32 h-auto drop-shadow-[0_0_24px_rgba(126,245,27,.2)]" alt="Peniel" />
          <Brand nombre={nombre} className="text-lg mt-2 whitespace-nowrap" />
          <div className="text-[10px] uppercase tracking-[.25em] text-lime-400/80 mt-1.5">Turnos · Buffet</div>
        </div>
        <nav className="flex flex-col gap-1">
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'} className={link}>
              <Icon d={n.icon} /> {n.label}
            </NavLink>
          ))}
        </nav>
        <InstallButton className="mt-auto mb-4" />
        <div className="text-xs text-slate-500 px-2 space-y-2">
          <div className="truncate">{perfil?.nombre || email}</div>
          {perfil && <div className="text-lime-400/70">{perfil.rol === 'admin' ? 'Administrador' : 'Empleado'}</div>}
          {!demo && <button onClick={logout} className="text-slate-400 hover:text-white">Cerrar sesión</button>}
        </div>
      </aside>

      {/* Header móvil */}
      <header className="lg:hidden sticky top-0 z-30 bg-slate-950/90 backdrop-blur border-b border-slate-800 px-4 py-3 flex items-center gap-3">
        <img src="/icons/logo.png" className="w-9 h-9 -my-1" alt="Peniel" />
        <Brand nombre={nombre} className="text-lg truncate flex-1" />
        <InstallButton variant="compact" />
        {!demo && <button onClick={logout} className="text-xs text-slate-400">Salir</button>}
      </header>

      {demo && (
        <div className="bg-amber-500/10 border-b border-amber-500/30 text-amber-200 text-xs px-4 py-1.5 text-center">
          Modo demo · los datos se guardan sólo en este navegador. Configurá Supabase para usarlo en producción.
        </div>
      )}
      {!online && (
        <div className="bg-rose-500/15 border-b border-rose-500/30 text-rose-200 text-xs px-4 py-1.5 text-center">Sin conexión a internet</div>
      )}

      <main className="p-4 sm:p-6 pb-28 lg:pb-8 max-w-7xl mx-auto">
        <Outlet />
      </main>

      {/* Bottom nav móvil */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-slate-950/95 backdrop-blur border-t border-slate-800 grid pb-[env(safe-area-inset-bottom)]" style={{ gridTemplateColumns: `repeat(${nav.length}, minmax(0, 1fr))` }}>
        {nav.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/'}
            className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2 text-[10px] ${isActive ? 'text-lime-300' : 'text-slate-500'}`}>
            <Icon d={n.icon} className="w-6 h-6" /> {n.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
