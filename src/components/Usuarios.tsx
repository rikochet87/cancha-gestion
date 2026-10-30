import { useCallback, useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { Perfil, Rol } from '../lib/types'
import { Field, Modal, useAction } from './ui'

const ROLES: Record<Rol, { label: string; desc: string }> = {
  admin: { label: 'Administrador', desc: 'Todo, incluidos Ajustes y Usuarios' },
  empleado: { label: 'Empleado', desc: 'Turnos, buffet, stock y caja' },
}

export default function Usuarios() {
  const { perfil: yo } = useAuth()
  const [lista, setLista] = useState<Perfil[] | null>(null)
  const [nuevo, setNuevo] = useState(false)
  const [editar, setEditar] = useState<Perfil | null>(null)

  const cargar = useCallback(() => api.listUsuarios().then(setLista).catch(() => setLista([])), [])
  useEffect(() => { cargar() }, [cargar])

  return (
    <section className="card p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-semibold">Usuarios</h2>
          <p className="text-xs text-slate-500">Quiénes pueden ingresar a la app</p>
        </div>
        <button className="btn-secondary text-sm" onClick={() => setNuevo(true)}>+ Usuario</button>
      </div>

      {!lista ? <p className="text-sm text-slate-500">Cargando…</p> : (
        <ul className="divide-y divide-slate-800">
          {lista.map((u) => (
            <li key={u.id} className={`py-3 flex items-center gap-3 ${u.activo ? '' : 'opacity-50'}`}>
              <div className="w-9 h-9 rounded-full bg-lime-400/15 text-lime-300 grid place-items-center font-bold shrink-0">
                {(u.nombre || u.email).charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-medium truncate">
                  {u.nombre || u.email}
                  {u.id === yo?.id && <span className="text-xs text-slate-500 font-normal"> (vos)</span>}
                </div>
                <div className="text-xs text-slate-500 truncate">{u.email}</div>
              </div>
              <span className={`chip ${u.rol === 'admin' ? 'border-lime-500/50 text-lime-300' : 'border-slate-600 text-slate-300'}`}>{ROLES[u.rol].label}</span>
              {!u.activo && <span className="chip border-rose-500/40 text-rose-300">Inactivo</span>}
              <button className="btn-ghost text-sm" onClick={() => setEditar(u)}>Editar</button>
            </li>
          ))}
        </ul>
      )}

      {nuevo && <NuevoUsuario onClose={() => setNuevo(false)} onSaved={() => { setNuevo(false); cargar() }} />}
      {editar && <EditarUsuario usuario={editar} esYo={editar.id === yo?.id} onClose={() => setEditar(null)} onSaved={() => { setEditar(null); cargar() }} />}
    </section>
  )
}

function SelectorRol({ value, onChange, disabled }: { value: Rol; onChange: (r: Rol) => void; disabled?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {(Object.keys(ROLES) as Rol[]).map((r) => (
        <button key={r} type="button" disabled={disabled} onClick={() => onChange(r)}
          className={`rounded-xl border p-3 text-left transition disabled:opacity-50 ${value === r ? 'border-lime-400 bg-lime-400/10' : 'border-slate-700 hover:border-slate-500'}`}>
          <div className={`text-sm font-semibold ${value === r ? 'text-lime-300' : ''}`}>{ROLES[r].label}</div>
          <div className="text-xs text-slate-500 mt-0.5">{ROLES[r].desc}</div>
        </button>
      ))}
    </div>
  )
}

function NuevoUsuario({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [u, setU] = useState({ nombre: '', email: '', password: '', rol: 'empleado' as Rol })
  const { run, busy } = useAction()
  return (
    <Modal open onClose={onClose} title="Nuevo usuario">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => api.crearUsuario(u), `Usuario ${u.email} creado`).then((ok) => ok && onSaved()) }}>
        <Field label="Nombre"><input className="input" value={u.nombre} onChange={(e) => setU({ ...u, nombre: e.target.value })} placeholder="Ej: Juan (turno noche)" autoFocus /></Field>
        <Field label="Email" hint="Es el que va a usar para ingresar"><input className="input" type="email" required autoComplete="off" value={u.email} onChange={(e) => setU({ ...u, email: e.target.value })} /></Field>
        <Field label="Contraseña" hint="Mínimo 6 caracteres. Pasásela a la persona; después la puede cambiar el administrador."><input className="input" type="text" required minLength={6} autoComplete="new-password" value={u.password} onChange={(e) => setU({ ...u, password: e.target.value })} /></Field>
        <Field label="Rol"><SelectorRol value={u.rol} onChange={(rol) => setU({ ...u, rol })} /></Field>
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Creando…' : 'Crear usuario'}</button>
      </form>
    </Modal>
  )
}

function EditarUsuario({ usuario, esYo, onClose, onSaved }: { usuario: Perfil; esYo: boolean; onClose: () => void; onSaved: () => void }) {
  const [nombre, setNombre] = useState(usuario.nombre)
  const [rol, setRol] = useState<Rol>(usuario.rol)
  const [password, setPassword] = useState('')
  const { run, busy } = useAction()

  const guardar = () => run(() => api.actualizarUsuario(usuario.id, {
    ...(nombre !== usuario.nombre ? { nombre } : {}),
    ...(rol !== usuario.rol ? { rol } : {}),
    ...(password ? { password } : {}),
  }), 'Usuario actualizado').then((ok) => ok && onSaved())

  const toggleActivo = () => run(() => api.actualizarUsuario(usuario.id, { activo: !usuario.activo }),
    usuario.activo ? 'Usuario desactivado' : 'Usuario reactivado').then((ok) => ok && onSaved())

  return (
    <Modal open onClose={onClose} title="Editar usuario">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); guardar() }}>
        <p className="text-sm text-slate-400">{usuario.email}</p>
        <Field label="Nombre"><input className="input" value={nombre} onChange={(e) => setNombre(e.target.value)} /></Field>
        <Field label="Rol"><SelectorRol value={rol} onChange={setRol} disabled={esYo} /></Field>
        <Field label="Nueva contraseña" hint="Dejalo vacío para no cambiarla"><input className="input" type="text" minLength={6} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <div className="flex gap-2 pt-2">
          <button className="btn-primary flex-1" disabled={busy}>Guardar</button>
          {!esYo && (
            <button type="button" className={usuario.activo ? 'btn-danger' : 'btn-secondary'} disabled={busy} onClick={toggleActivo}>
              {usuario.activo ? 'Desactivar' : 'Reactivar'}
            </button>
          )}
        </div>
        {!esYo && usuario.activo && <p className="text-xs text-slate-500">Desactivar impide que vuelva a ingresar, pero conserva su historial.</p>}
      </form>
    </Modal>
  )
}
