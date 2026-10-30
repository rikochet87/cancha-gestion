import { useState, type FormEvent } from 'react'
import { useAuth } from '../lib/auth'
import Brand from '../components/Brand'
import InstallButton from '../components/InstallButton'

export default function Login() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    try { await login(email, pass) } catch (err: any) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <div className="min-h-dvh grid place-items-center p-4 relative overflow-hidden">
      {/* reflectores */}
      <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-lime-400/15 blur-3xl" />
      <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-lime-400/10 blur-3xl" />
      <form onSubmit={submit} className="card w-full max-w-sm p-7 space-y-4 relative backdrop-blur">
        <div className="flex flex-col items-center gap-3 mb-4 text-center">
          <img src="/icons/logo.png" className="w-44 h-44 -mt-2 drop-shadow-[0_0_30px_rgba(126,245,27,.25)]" alt="Peniel" />
          <Brand nombre="Fútbol 5" className="text-3xl -mt-2" />
          <p className="display text-lime-400 tracking-[.25em] text-sm">Turnos · Buffet</p>
        </div>
        <input className="input" type="email" placeholder="Email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className="input" type="password" placeholder="Contraseña" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} required />
        {error && <p className="text-sm text-rose-300">{error}</p>}
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? 'Ingresando…' : 'Ingresar'}</button>
        <InstallButton className="!bg-transparent !text-lime-300 border border-lime-400/50 hover:!bg-lime-400/10 !shadow-none" />
      </form>
    </div>
  )
}
