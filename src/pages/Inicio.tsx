import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useEnVivo } from '../lib/envivo'
import type { Cancha, Producto, Turno, Venta } from '../lib/types'
import { $, cobradoTurno, ESTADOS, fechaLarga, isoDate, rangoDiaISO, toMin } from '../lib/format'
import { Empty, Stat } from '../components/ui'

export default function Inicio() {
  const hoy = isoDate()
  const [turnos, setTurnos] = useState<Turno[]>([])
  const [canchas, setCanchas] = useState<Cancha[]>([])
  const [ventas, setVentas] = useState<Venta[]>([])
  const [productos, setProductos] = useState<Producto[]>([])

  const cargar = useCallback(() => {
    const [a, b] = rangoDiaISO(hoy)
    return Promise.all([api.listTurnos(hoy, hoy), api.listCanchas(), api.listVentas(a, b), api.listProductos()])
      .then(([t, c, v, p]) => { setTurnos(t); setCanchas(c); setVentas(v); setProductos(p) })
  }, [hoy])
  useEffect(() => { cargar() }, [cargar])
  useEnVivo(['turnos', 'ventas', 'productos', 'canchas'], cargar)

  const activos = turnos.filter((t) => t.estado !== 'cancelado')
  const cobradoTurnos = turnos.reduce((s, t) => s + cobradoTurno(t), 0)
  const pendiente = activos.filter((t) => t.estado === 'reservado' || t.estado === 'senado').reduce((s, t) => s + t.precio - t.sena, 0)
  const ventasOk = ventas.filter((v) => !v.anulada)
  const totalBuffet = ventasOk.reduce((s, v) => s + v.total, 0)
  const bajos = productos.filter((p) => p.activo && p.stock <= p.stock_minimo)

  const ahora = new Date()
  const minAhora = ahora.getHours() * 60 + ahora.getMinutes()
  const proximos = activos.filter((t) => toMin(t.hora_inicio) + t.duracion_min > minAhora).slice(0, 6)
  const nombreCancha = (id: string) => canchas.find((c) => c.id === id)?.nombre ?? '—'

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl sm:text-4xl"><span className="title-brush">Hoy</span></h1>
        <p className="text-slate-400 first-letter:uppercase">{fechaLarga(hoy)}</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Turnos hoy" value={activos.length} sub={`${activos.filter((t) => t.estado === 'pagado').length} pagados`} />
        <Stat label="Cobrado turnos" value={$(cobradoTurnos)} sub={`Pendiente ${$(pendiente)}`} tone="good" />
        <Stat label="Ventas buffet" value={$(totalBuffet)} sub={`${ventasOk.length} ventas`} tone="good" />
        <Stat label="Stock bajo" value={bajos.length} sub="productos para reponer" tone={bajos.length ? 'warn' : 'default'} />
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <section className="card p-4 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold">Próximos turnos</h2>
            <Link to="/turnos" className="text-sm text-lime-300">Ver agenda →</Link>
          </div>
          {proximos.length === 0 ? <Empty>No hay más turnos por hoy</Empty> : (
            <ul className="divide-y divide-slate-800">
              {proximos.map((t) => (
                <li key={t.id} className="py-3 flex items-center gap-3">
                  <div className="text-lg font-bold tabular-nums w-14">{t.hora_inicio}</div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{t.cliente_nombre}</div>
                    <div className="text-xs text-slate-500">{nombreCancha(t.cancha_id)}{t.cliente_telefono ? ` · ${t.cliente_telefono}` : ''}</div>
                  </div>
                  <span className={`chip ${ESTADOS[t.estado].cls}`}>{ESTADOS[t.estado].label}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold">Para reponer</h2>
            <Link to="/stock" className="text-sm text-lime-300">Stock →</Link>
          </div>
          {bajos.length === 0 ? <Empty>Todo el stock está bien</Empty> : (
            <ul className="space-y-2">
              {bajos.map((p) => (
                <li key={p.id} className="flex items-center justify-between text-sm">
                  <span className="truncate">{p.nombre}</span>
                  <span className={`tabular-nums font-semibold ${p.stock <= 0 ? 'text-rose-300' : 'text-amber-300'}`}>{p.stock} u.</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:hidden">
        <Link to="/turnos" className="btn-secondary py-4">+ Nuevo turno</Link>
        <Link to="/buffet" className="btn-primary py-4">Vender</Link>
      </div>
    </div>
  )
}
