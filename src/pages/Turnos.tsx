import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from '../lib/api'
import { useEnVivo } from '../lib/envivo'
import type { Cancha, Configuracion, EstadoTurno, MedioPago, Turno, TurnoInput } from '../lib/types'
import { $, addDays, cobradoTurno, ESTADOS, fechaLarga, hhmm, isoDate, MEDIOS, toMin, uid } from '../lib/format'
import { Empty, Field, Modal, useAction } from '../components/ui'

type Draft = TurnoInput & { id?: string; grupo_fijo?: string | null; repetir: number }

export default function Turnos() {
  const [fecha, setFecha] = useState(isoDate())
  const [cfg, setCfg] = useState<Configuracion | null>(null)
  const [canchas, setCanchas] = useState<Cancha[]>([])
  const [turnos, setTurnos] = useState<Turno[]>([])
  const [draft, setDraft] = useState<Draft | null>(null)

  const cargar = useCallback(async () => {
    const [c, cs, ts] = await Promise.all([api.getConfig(), api.listCanchas(), api.listTurnos(fecha, fecha)])
    setCfg(c); setCanchas(cs.filter((x) => x.activa)); setTurnos(ts)
  }, [fecha])
  useEffect(() => { cargar() }, [cargar])
  useEnVivo(['turnos', 'canchas', 'configuracion'], cargar)

  const slots = useMemo(() => {
    if (!cfg) return []
    const out: number[] = []
    for (let m = cfg.hora_apertura * 60; m < cfg.hora_cierre * 60; m += cfg.duracion_turno) out.push(m)
    return out
  }, [cfg])

  const activos = turnos.filter((t) => t.estado !== 'cancelado')
  const enSlot = (canchaId: string, m: number) =>
    activos.find((t) => t.cancha_id === canchaId && toMin(t.hora_inicio) >= m && toMin(t.hora_inicio) < m + (cfg?.duracion_turno ?? 60))
  const cubre = (canchaId: string, m: number) =>
    activos.find((t) => t.cancha_id === canchaId && toMin(t.hora_inicio) < m && toMin(t.hora_inicio) + t.duracion_min > m)

  function nuevo(cancha: Cancha, m: number) {
    const dur = cfg?.duracion_turno ?? 60
    setDraft({
      cancha_id: cancha.id, fecha, hora_inicio: hhmm(m), duracion_min: dur, cliente_nombre: '', cliente_telefono: '',
      precio: Math.round(cancha.precio_hora * dur / 60), sena: 0, estado: 'reservado', medio_pago: null, notas: '', repetir: 1,
    })
  }

  const hoy = isoDate()
  const cobrado = turnos.reduce((s, t) => s + cobradoTurno(t), 0)
  const cancelados = turnos.filter((t) => t.estado === 'cancelado')

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div>
          <h1 className="text-3xl sm:text-4xl"><span className="title-brush">Turnos</span></h1>
          <p className="text-slate-400 first-letter:uppercase">{fechaLarga(fecha)}</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn-secondary px-3" onClick={() => setFecha(addDays(fecha, -1))} aria-label="Día anterior">‹</button>
          <input type="date" className="input w-auto" value={fecha} onChange={(e) => e.target.value && setFecha(e.target.value)} />
          <button className="btn-secondary px-3" onClick={() => setFecha(addDays(fecha, 1))} aria-label="Día siguiente">›</button>
          {fecha !== hoy && <button className="btn-ghost" onClick={() => setFecha(hoy)}>Hoy</button>}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        <span className="chip border-slate-700 text-slate-300">{activos.length} turnos</span>
        <span className="chip border-lime-500/40 text-lime-300">Cobrado {$(cobrado)}</span>
        {cancelados.length > 0 && <span className="chip border-slate-700 text-slate-400">{cancelados.length} cancelados</span>}
      </div>

      {canchas.length === 0 ? (
        <Empty>No hay canchas activas. Agregalas en Ajustes.</Empty>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full border-collapse table-fixed" style={{ minWidth: 60 + canchas.length * 130 }}>
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-slate-400">
                <th className="sticky left-0 bg-slate-900 p-3 w-[60px] z-10">Hora</th>
                {canchas.map((c) => <th key={c.id} className="p-3 font-medium">{c.nombre}<div className="normal-case text-slate-500 font-normal">{$(c.precio_hora)}/h</div></th>)}
              </tr>
            </thead>
            <tbody>
              {slots.map((m) => (
                <tr key={m} className="border-t border-slate-800/80">
                  <td className="sticky left-0 bg-slate-900 p-3 text-sm font-semibold tabular-nums text-slate-300 align-top z-10">{hhmm(m)}</td>
                  {canchas.map((c) => {
                    const t = enSlot(c.id, m)
                    if (t) return (
                      <td key={c.id} className="p-1.5 align-top">
                        <button onClick={() => setDraft({ ...t, repetir: 1 })} className={`w-full text-left rounded-xl border px-3 py-2 hover:brightness-125 transition ${ESTADOS[t.estado].cls}`}>
                          <div className="font-semibold text-sm text-white truncate">{t.cliente_nombre}</div>
                          <div className="text-xs opacity-80 flex justify-between gap-2">
                            <span>{t.hora_inicio} · {t.duracion_min}′{t.grupo_fijo ? ' · Fijo' : ''}</span>
                            <span>{ESTADOS[t.estado].label}</span>
                          </div>
                        </button>
                      </td>
                    )
                    const cont = cubre(c.id, m)
                    if (cont) return <td key={c.id} className="p-1.5"><div className="h-full min-h-10 rounded-xl border border-dashed border-slate-700 text-xs text-slate-500 grid place-items-center">{cont.cliente_nombre} (cont.)</div></td>
                    return (
                      <td key={c.id} className="p-1.5">
                        <button onClick={() => nuevo(c, m)} className="w-full min-h-12 rounded-xl border border-dashed border-slate-800 text-slate-600 hover:border-lime-500/50 hover:text-lime-300 hover:bg-lime-500/5 transition text-sm">
                          + Libre
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {cancelados.length > 0 && (
        <details className="card p-4 text-sm">
          <summary className="cursor-pointer text-slate-400">Turnos cancelados ({cancelados.length})</summary>
          <ul className="mt-3 space-y-1">
            {cancelados.map((t) => (
              <li key={t.id}><button className="text-slate-400 hover:text-white" onClick={() => setDraft({ ...t, repetir: 1 })}>
                {t.hora_inicio} · {canchas.find((c) => c.id === t.cancha_id)?.nombre} · {t.cliente_nombre}{t.sena ? ` (seña ${$(t.sena)})` : ''}
              </button></li>
            ))}
          </ul>
        </details>
      )}

      {draft && <TurnoModal draft={draft} canchas={canchas} onClose={() => setDraft(null)} onSaved={() => { setDraft(null); cargar() }} />}
    </div>
  )
}

function TurnoModal({ draft, canchas, onClose, onSaved }: { draft: Draft; canchas: Cancha[]; onClose: () => void; onSaved: () => void }) {
  const [d, setD] = useState<Draft>(draft)
  const { run, busy } = useAction()
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }))
  const editando = !!d.id

  function cambiarDuracion(min: number) {
    const c = canchas.find((x) => x.id === d.cancha_id)
    setD((x) => ({ ...x, duracion_min: min, precio: c ? Math.round(c.precio_hora * min / 60) : x.precio }))
  }

  async function guardar(cambios: Partial<Draft> = {}) {
    const t = { ...d, ...cambios }
    if (!t.cliente_nombre.trim()) throw new Error('Ingresá el nombre del cliente')
    const { id, repetir, grupo_fijo, ...data } = t
    const payload = {
      ...data, cliente_nombre: data.cliente_nombre.trim(), cliente_telefono: data.cliente_telefono || null, notas: data.notas || null,
      medio_pago: (t.estado === 'pagado' || t.estado === 'senado') ? (data.medio_pago ?? 'efectivo') : data.medio_pago,
    }
    if (id) {
      await api.updateTurno(id, payload)
    } else {
      const grupo = repetir > 1 ? uid() : null
      const lista = Array.from({ length: repetir }, (_, i) => ({ ...payload, fecha: addDays(payload.fecha, i * 7), grupo_fijo: grupo, ...(i > 0 ? { estado: 'reservado' as EstadoTurno, sena: 0, medio_pago: null } : {}) }))
      await api.createTurnos(lista)
    }
  }

  const accion = (cambios: Partial<Draft>, msg: string) => run(() => guardar(cambios), msg).then((ok) => ok && onSaved())

  const tel = (d.cliente_telefono ?? '').replace(/\D/g, '')
  const wa = tel ? `https://wa.me/${tel.startsWith('54') ? tel : '549' + tel}?text=${encodeURIComponent(`Hola ${d.cliente_nombre}! Te confirmamos el turno del ${fechaLarga(d.fecha)} a las ${d.hora_inicio} hs.`)}` : null

  return (
    <Modal open onClose={onClose} title={editando ? 'Editar turno' : 'Nuevo turno'}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(guardar, editando ? 'Turno actualizado' : 'Turno reservado').then((ok) => ok && onSaved()) }}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Cancha">
            <select className="input" value={d.cancha_id} onChange={(e) => set('cancha_id', e.target.value)}>
              {canchas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </Field>
          <Field label="Fecha"><input type="date" className="input" value={d.fecha} onChange={(e) => set('fecha', e.target.value)} required /></Field>
          <Field label="Hora"><input type="time" className="input" value={d.hora_inicio} onChange={(e) => set('hora_inicio', e.target.value)} required step={900} /></Field>
          <Field label="Duración">
            <select className="input" value={d.duracion_min} onChange={(e) => cambiarDuracion(+e.target.value)}>
              {[60, 90, 120].map((m) => <option key={m} value={m}>{m} min</option>)}
            </select>
          </Field>
        </div>
        <Field label="Cliente / equipo"><input className="input" value={d.cliente_nombre} onChange={(e) => set('cliente_nombre', e.target.value)} placeholder="Ej: Juan Pérez" autoFocus={!editando} required /></Field>
        <Field label="Teléfono">
          <div className="flex gap-2">
            <input className="input" inputMode="tel" value={d.cliente_telefono ?? ''} onChange={(e) => set('cliente_telefono', e.target.value)} placeholder="3624 123456" />
            {wa && <a href={wa} target="_blank" rel="noreferrer" className="btn-secondary shrink-0" title="Enviar WhatsApp">WhatsApp</a>}
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Precio"><input type="number" className="input" value={d.precio} onChange={(e) => set('precio', +e.target.value)} min={0} /></Field>
          <Field label="Seña"><input type="number" className="input" value={d.sena} onChange={(e) => set('sena', +e.target.value)} min={0} /></Field>
          <Field label="Estado">
            <select className="input" value={d.estado} onChange={(e) => set('estado', e.target.value as EstadoTurno)}>
              {Object.entries(ESTADOS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </Field>
          <Field label="Medio de pago">
            <select className="input" value={d.medio_pago ?? ''} onChange={(e) => set('medio_pago', (e.target.value || null) as MedioPago | null)}>
              <option value="">—</option>
              {MEDIOS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </Field>
        </div>
        {!editando && (
          <Field label="Turno fijo" hint="Reserva el mismo día y horario las próximas semanas">
            <select className="input" value={d.repetir} onChange={(e) => set('repetir', +e.target.value)}>
              <option value={1}>No, sólo esta fecha</option>
              {[4, 8, 12, 24].map((n) => <option key={n} value={n}>Sí, {n} semanas</option>)}
            </select>
          </Field>
        )}
        <Field label="Notas"><textarea className="input" rows={2} value={d.notas ?? ''} onChange={(e) => set('notas', e.target.value)} /></Field>

        {editando && d.estado !== 'pagado' && d.estado !== 'cancelado' && (
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2">
            <div className="text-sm text-slate-400">Saldo a cobrar: <b className="text-white">{$(d.precio - d.sena)}</b></div>
            <div className="flex flex-wrap gap-2">
              {MEDIOS.map((m) => (
                <button key={m.value} type="button" disabled={busy} className="btn-primary text-sm py-2"
                  onClick={() => accion({ estado: 'pagado', medio_pago: m.value as MedioPago }, 'Turno cobrado')}>
                  Cobrar · {m.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-2">
          <button className="btn-primary flex-1" disabled={busy}>{editando ? 'Guardar' : 'Reservar'}</button>
          {editando && d.estado !== 'cancelado' && (
            <>
              <button type="button" className="btn-secondary" disabled={busy} onClick={() => accion({ estado: 'ausente' }, 'Marcado como "no vino"')}>No vino</button>
              <button type="button" className="btn-secondary" disabled={busy} onClick={() => confirm('¿Cancelar el turno? La seña queda registrada.') && accion({ estado: 'cancelado' }, 'Turno cancelado')}>Cancelar turno</button>
            </>
          )}
          {editando && (
            <button type="button" className="btn-danger" disabled={busy} onClick={() => {
              if (d.grupo_fijo && confirm('Es un turno fijo. ¿Eliminar este y todos los siguientes?\n(Cancelar = eliminar sólo este)')) {
                run(() => api.deleteGrupoFijoDesde(d.grupo_fijo!, d.fecha), 'Turnos fijos eliminados').then((ok) => ok && onSaved())
              } else if (confirm('¿Eliminar definitivamente este turno?')) {
                run(() => api.deleteTurno(d.id!), 'Turno eliminado').then((ok) => ok && onSaved())
              }
            }}>Eliminar</button>
          )}
        </div>
      </form>
    </Modal>
  )
}
