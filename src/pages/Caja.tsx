import { useCallback, useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useEnVivo } from '../lib/envivo'
import type { Cancha, Producto, Turno, Venta } from '../lib/types'
import { $, addDays, cobradoTurno, fechaCorta, horaDeISO, isoDate, MEDIOS, medioLabel, rangoDiaISO } from '../lib/format'
import { Empty, Modal, Stat, useAction } from '../components/ui'

export default function Caja() {
  const hoy = isoDate()
  const [desde, setDesde] = useState(hoy)
  const [hasta, setHasta] = useState(hoy)
  const [ventas, setVentas] = useState<Venta[]>([])
  const [turnos, setTurnos] = useState<Turno[]>([])
  const [canchas, setCanchas] = useState<Cancha[]>([])
  const [productos, setProductos] = useState<Producto[]>([])
  const [detalle, setDetalle] = useState<Venta | null>(null)

  const cargar = useCallback(async () => {
    const [a, b] = rangoDiaISO(desde, hasta)
    const [v, t, c, p] = await Promise.all([api.listVentas(a, b), api.listTurnos(desde, hasta), api.listCanchas(), api.listProductos()])
    setVentas(v); setTurnos(t); setCanchas(c); setProductos(p)
  }, [desde, hasta])
  useEffect(() => { cargar() }, [cargar])
  useEnVivo(['ventas', 'turnos', 'canchas', 'productos'], cargar)

  const rango = (d: number, h = 0) => { setDesde(addDays(hoy, d)); setHasta(addDays(hoy, h)) }
  const inicioMes = hoy.slice(0, 8) + '01'

  const ok = ventas.filter((v) => !v.anulada)
  const totalBuffet = ok.reduce((s, v) => s + v.total, 0)
  const costoBuffet = ok.reduce((s, v) => s + v.items.reduce((x, i) => x + i.cantidad * (productos.find((p) => p.id === i.producto_id)?.costo ?? 0), 0), 0)
  const cobrados = turnos.filter((t) => cobradoTurno(t) > 0)
  const totalTurnos = cobrados.reduce((s, t) => s + cobradoTurno(t), 0)

  const porMedio = MEDIOS.map((m) => ({
    ...m,
    turnos: cobrados.filter((t) => (t.medio_pago ?? 'efectivo') === m.value).reduce((s, t) => s + cobradoTurno(t), 0),
    buffet: ok.filter((v) => v.medio_pago === m.value).reduce((s, v) => s + v.total, 0),
  })).filter((m) => m.turnos || m.buffet)

  const ranking = new Map<string, { nombre: string; cant: number; total: number }>()
  ok.forEach((v) => v.items.forEach((i) => {
    const r = ranking.get(i.producto_id) ?? { nombre: i.nombre, cant: 0, total: 0 }
    r.cant += i.cantidad; r.total += i.cantidad * i.precio_unitario
    ranking.set(i.producto_id, r)
  }))
  const top = [...ranking.values()].sort((a, b) => b.cant - a.cant).slice(0, 8)
  const multiDia = desde !== hasta

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl sm:text-4xl"><span className="title-brush">Caja</span></h1>
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn-ghost text-sm" onClick={() => rango(0)}>Hoy</button>
          <button className="btn-ghost text-sm" onClick={() => rango(-1, -1)}>Ayer</button>
          <button className="btn-ghost text-sm" onClick={() => rango(-6)}>7 días</button>
          <button className="btn-ghost text-sm" onClick={() => { setDesde(inicioMes); setHasta(hoy) }}>Este mes</button>
          <input type="date" className="input w-auto py-2" value={desde} onChange={(e) => e.target.value && setDesde(e.target.value)} />
          <span className="text-slate-500">a</span>
          <input type="date" className="input w-auto py-2" value={hasta} onChange={(e) => e.target.value && setHasta(e.target.value)} />
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Total ingresos" value={$(totalTurnos + totalBuffet)} tone="good" />
        <Stat label="Turnos" value={$(totalTurnos)} sub={`${cobrados.length} turnos con cobro`} />
        <Stat label="Buffet" value={$(totalBuffet)} sub={`${ok.length} ventas`} />
        <Stat label="Ganancia buffet" value={$(totalBuffet - costoBuffet)} sub="ventas − costo" tone="good" />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <section className="card p-4">
          <h2 className="font-semibold mb-3">Por medio de pago</h2>
          {porMedio.length === 0 ? <Empty>Sin movimientos</Empty> : (
            <table className="w-full text-sm">
              <thead className="text-xs text-slate-400 text-left"><tr><th className="py-1">Medio</th><th className="py-1 text-right">Turnos</th><th className="py-1 text-right">Buffet</th><th className="py-1 text-right">Total</th></tr></thead>
              <tbody>
                {porMedio.map((m) => (
                  <tr key={m.value} className="border-t border-slate-800">
                    <td className="py-2">{m.label}</td>
                    <td className="py-2 text-right tabular-nums">{$(m.turnos)}</td>
                    <td className="py-2 text-right tabular-nums">{$(m.buffet)}</td>
                    <td className="py-2 text-right tabular-nums font-semibold">{$(m.turnos + m.buffet)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="card p-4">
          <h2 className="font-semibold mb-3">Más vendidos</h2>
          {top.length === 0 ? <Empty>Sin ventas</Empty> : (
            <ul className="space-y-2 text-sm">
              {top.map((r) => (
                <li key={r.nombre} className="flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="truncate">{r.nombre}</div>
                    <div className="h-1.5 rounded bg-slate-800 mt-1"><div className="h-full rounded bg-lime-500" style={{ width: `${(r.cant / top[0].cant) * 100}%` }} /></div>
                  </div>
                  <span className="tabular-nums w-10 text-right">{r.cant}</span>
                  <span className="tabular-nums w-24 text-right text-slate-400">{$(r.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card p-4">
        <h2 className="font-semibold mb-3">Ventas del buffet</h2>
        {ventas.length === 0 ? <Empty>Sin ventas en el período</Empty> : (
          <ul className="divide-y divide-slate-800 text-sm">
            {ventas.map((v) => (
              <li key={v.id}>
                <button onClick={() => setDetalle(v)} className={`w-full py-2.5 flex items-center gap-3 text-left hover:bg-slate-800/30 rounded-lg px-1 ${v.anulada ? 'opacity-50 line-through' : ''}`}>
                  <span className="tabular-nums text-slate-400 w-24 shrink-0">{multiDia && fechaCorta(isoDate(new Date(v.fecha))) + ' '}{horaDeISO(v.fecha)}</span>
                  <span className="flex-1 truncate">{v.items.map((i) => `${i.cantidad}× ${i.nombre}`).join(', ')}</span>
                  <span className="text-xs text-slate-500 hidden sm:block">{medioLabel(v.medio_pago)}</span>
                  <span className="tabular-nums font-semibold w-24 text-right">{$(v.total)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card p-4">
        <h2 className="font-semibold mb-3">Turnos cobrados</h2>
        {cobrados.length === 0 ? <Empty>Sin cobros de turnos en el período</Empty> : (
          <ul className="divide-y divide-slate-800 text-sm">
            {cobrados.map((t) => (
              <li key={t.id} className="py-2.5 flex items-center gap-3">
                <span className="tabular-nums text-slate-400 w-24 shrink-0">{multiDia && fechaCorta(t.fecha) + ' '}{t.hora_inicio}</span>
                <span className="flex-1 truncate">{t.cliente_nombre} <span className="text-slate-500">· {canchas.find((c) => c.id === t.cancha_id)?.nombre}</span></span>
                <span className="text-xs text-slate-500 hidden sm:block">{t.estado === 'pagado' ? 'Pago total' : 'Seña'} · {medioLabel(t.medio_pago)}</span>
                <span className="tabular-nums font-semibold w-24 text-right">{$(cobradoTurno(t))}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {detalle && <DetalleVenta venta={detalle} onClose={() => setDetalle(null)} onChanged={() => { setDetalle(null); cargar() }} />}
    </div>
  )
}

function DetalleVenta({ venta, onClose, onChanged }: { venta: Venta; onClose: () => void; onChanged: () => void }) {
  const { run, busy } = useAction()
  return (
    <Modal open onClose={onClose} title="Detalle de venta">
      <div className="space-y-4 text-sm">
        <div className="text-slate-400">{new Date(venta.fecha).toLocaleString('es-AR')} · {medioLabel(venta.medio_pago)}</div>
        <ul className="divide-y divide-slate-800">
          {venta.items.map((i, k) => (
            <li key={k} className="py-2 flex justify-between"><span>{i.cantidad} × {i.nombre}</span><span className="tabular-nums">{$(i.cantidad * i.precio_unitario)}</span></li>
          ))}
        </ul>
        <div className="flex justify-between text-lg font-bold"><span>Total</span><span>{$(venta.total)}</span></div>
        {venta.anulada ? <p className="text-rose-300">Venta anulada</p> : (
          <button className="btn-danger w-full" disabled={busy} onClick={() => confirm('¿Anular la venta? El stock se devuelve.') &&
            run(() => api.anularVenta(venta.id), 'Venta anulada').then((ok) => ok && onChanged())}>Anular venta</button>
        )}
      </div>
    </Modal>
  )
}
