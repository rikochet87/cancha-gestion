import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { resetDemo } from '../lib/api-local'
import type { Cancha, Configuracion } from '../lib/types'
import { $ } from '../lib/format'
import { Field, Modal, useAction } from '../components/ui'
import Usuarios from '../components/Usuarios'
import { useAuth } from '../lib/auth'
import { Navigate } from 'react-router-dom'

export default function Config() {
  const [cfg, setCfg] = useState<Configuracion | null>(null)
  const [canchas, setCanchas] = useState<Cancha[]>([])
  const [editar, setEditar] = useState<Partial<Cancha> | null>(null)
  const { run, busy } = useAction()
  const { esAdmin, perfil } = useAuth()

  const cargar = () => Promise.all([api.getConfig(), api.listCanchas()]).then(([c, cs]) => { setCfg(c); setCanchas(cs) })
  useEffect(() => { cargar() }, [])

  if (perfil && !esAdmin) return <Navigate to="/" replace />
  if (!cfg) return null
  const set = <K extends keyof Configuracion>(k: K, v: Configuracion[K]) => setCfg({ ...cfg, [k]: v })

  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="text-3xl sm:text-4xl"><span className="title-brush">Ajustes</span></h1>

      <section className="card p-5 space-y-4">
        <h2 className="font-semibold">Negocio y horarios</h2>
        <Field label="Nombre del negocio"><input className="input" value={cfg.nombre_negocio} onChange={(e) => set('nombre_negocio', e.target.value)} /></Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Abre (hora)"><input type="number" min={0} max={23} className="input" value={cfg.hora_apertura} onChange={(e) => set('hora_apertura', +e.target.value)} /></Field>
          <Field label="Cierra (hora)"><input type="number" min={1} max={24} className="input" value={cfg.hora_cierre} onChange={(e) => set('hora_cierre', +e.target.value)} /></Field>
          <Field label="Turno (min)">
            <select className="input" value={cfg.duracion_turno} onChange={(e) => set('duracion_turno', +e.target.value)}>
              {[30, 60, 90].map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </Field>
        </div>
        <button className="btn-primary" disabled={busy} onClick={() => run(async () => {
          if (cfg.hora_cierre <= cfg.hora_apertura) throw new Error('La hora de cierre debe ser mayor a la de apertura')
          await api.saveConfig(cfg)
        }, 'Ajustes guardados')}>Guardar</button>
      </section>

      <section className="card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Canchas</h2>
          <button className="btn-secondary text-sm" onClick={() => setEditar({ nombre: '', tipo: 'Fútbol 5', precio_hora: canchas[0]?.precio_hora ?? 0, activa: true, orden: canchas.length + 1 })}>+ Cancha</button>
        </div>
        <ul className="divide-y divide-slate-800">
          {canchas.map((c) => (
            <li key={c.id} className="py-3 flex items-center gap-3">
              <div className="flex-1">
                <div className="font-medium">{c.nombre} {!c.activa && <span className="chip border-slate-600 text-slate-400 ml-2">Inactiva</span>}</div>
                <div className="text-xs text-slate-500">{c.tipo} · {$(c.precio_hora)} por hora</div>
              </div>
              <button className="btn-ghost text-sm" onClick={() => setEditar(c)}>Editar</button>
            </li>
          ))}
        </ul>
      </section>

      <Usuarios />

      {api.modo === 'demo' && (
        <section className="card p-5 space-y-3 border-amber-500/30">
          <h2 className="font-semibold text-amber-200">Modo demo</h2>
          <p className="text-sm text-slate-400">Los datos están guardados sólo en este navegador. Para usarlo en varios dispositivos configurá Supabase (ver README).</p>
          <button className="btn-secondary" onClick={() => { if (confirm('¿Borrar todos los datos demo y empezar de nuevo?')) { resetDemo(); location.reload() } }}>Reiniciar datos demo</button>
        </section>
      )}

      {editar && (
        <Modal open onClose={() => setEditar(null)} title={editar.id ? 'Editar cancha' : 'Nueva cancha'}>
          <form className="space-y-4" onSubmit={(e) => {
            e.preventDefault()
            run(async () => { if (!editar.nombre?.trim()) throw new Error('Ingresá un nombre'); await api.saveCancha(editar as Cancha) }, 'Cancha guardada')
              .then((ok) => { if (ok) { setEditar(null); cargar() } })
          }}>
            <Field label="Nombre"><input className="input" value={editar.nombre ?? ''} onChange={(e) => setEditar({ ...editar, nombre: e.target.value })} autoFocus /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Tipo">
                <select className="input" value={editar.tipo} onChange={(e) => setEditar({ ...editar, tipo: e.target.value })}>
                  {['Fútbol 5', 'Fútbol 7', 'Fútbol 8', 'Fútbol 11', 'Pádel', 'Otro'].map((t) => <option key={t}>{t}</option>)}
                </select>
              </Field>
              <Field label="Precio por hora"><input type="number" min={0} className="input" value={editar.precio_hora ?? 0} onChange={(e) => setEditar({ ...editar, precio_hora: +e.target.value })} /></Field>
              <Field label="Orden"><input type="number" className="input" value={editar.orden ?? 0} onChange={(e) => setEditar({ ...editar, orden: +e.target.value })} /></Field>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="w-4 h-4 accent-lime-500" checked={editar.activa ?? true} onChange={(e) => setEditar({ ...editar, activa: e.target.checked })} /> Activa
            </label>
            <div className="flex gap-2">
              <button className="btn-primary flex-1" disabled={busy}>Guardar</button>
              {editar.id && <button type="button" className="btn-danger" disabled={busy} onClick={() => confirm('¿Eliminar la cancha y TODOS sus turnos? Mejor desactivala si tiene historial.') &&
                run(() => api.deleteCancha(editar.id!), 'Cancha eliminada').then((ok) => { if (ok) { setEditar(null); cargar() } })}>Eliminar</button>}
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
