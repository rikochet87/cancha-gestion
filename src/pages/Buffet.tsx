import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../lib/api'
import { useEnVivo } from '../lib/envivo'
import type { Cancha, MedioPago, Producto, Turno } from '../lib/types'
import { $, isoDate, MEDIOS } from '../lib/format'
import { beep, useBarcodeScanner } from '../hooks/useBarcodeScanner'
import CameraScanner from '../components/Camera'
import { Empty, useAction, useToast } from '../components/ui'
import { ProductoModal } from './Stock'

type Linea = { producto: Producto; cantidad: number }

export default function Buffet() {
  const [productos, setProductos] = useState<Producto[]>([])
  const [turnos, setTurnos] = useState<Turno[]>([])
  const [canchas, setCanchas] = useState<Cancha[]>([])
  const [carrito, setCarrito] = useState<Linea[]>([])
  const [busca, setBusca] = useState('')
  const [cat, setCat] = useState('Todas')
  const [medio, setMedio] = useState<MedioPago>('efectivo')
  const [turnoId, setTurnoId] = useState('')
  const [pagaCon, setPagaCon] = useState('')
  const [camara, setCamara] = useState(false)
  const [nuevoCodigo, setNuevoCodigo] = useState<string | null>(null)
  const [verCarrito, setVerCarrito] = useState(false)
  const toast = useToast()
  const { run, busy } = useAction()
  const buscaRef = useRef<HTMLInputElement>(null)

  const cargar = useCallback(async () => {
    const hoy = isoDate()
    const [p, t, c] = await Promise.all([api.listProductos(), api.listTurnos(hoy, hoy), api.listCanchas()])
    setProductos(p.filter((x) => x.activo)); setTurnos(t.filter((x) => x.estado !== 'cancelado')); setCanchas(c)
  }, [])
  useEffect(() => { cargar() }, [cargar])
  useEnVivo(['productos', 'turnos', 'canchas'], cargar)

  const enCarrito = (id: string) => carrito.find((l) => l.producto.id === id)?.cantidad ?? 0

  const carritoRef = useRef(carrito)
  carritoRef.current = carrito
  const actualizar = (next: Linea[]) => { carritoRef.current = next; setCarrito(next) }

  const agregar = useCallback((p: Producto, n = 1) => {
    const c = carritoRef.current
    const actual = c.find((l) => l.producto.id === p.id)?.cantidad ?? 0
    if (actual + n > p.stock) {
      toast(`Sin stock suficiente de ${p.nombre} (quedan ${p.stock})`, 'error'); beep(false)
      return
    }
    beep(true)
    actualizar(actual ? c.map((l) => l.producto.id === p.id ? { ...l, cantidad: l.cantidad + n } : l) : [...c, { producto: p, cantidad: n }])
  }, [toast])

  const onScan = useCallback((codigo: string) => {
    setBusca('')
    const p = productos.find((x) => x.codigo_barras === codigo)
    if (p) agregar(p)
    else { beep(false); setCamara(false); setNuevoCodigo(codigo) }
  }, [productos, agregar])

  useBarcodeScanner(onScan, !camara && nuevoCodigo === null)

  const cambiar = (id: string, n: number) => {
    const l = carritoRef.current.find((x) => x.producto.id === id)
    if (!l) return
    const q = l.cantidad + n
    if (q > l.producto.stock) { toast(`Quedan ${l.producto.stock} de ${l.producto.nombre}`, 'error'); return }
    actualizar(q <= 0 ? carritoRef.current.filter((x) => x.producto.id !== id) : carritoRef.current.map((x) => x.producto.id === id ? { ...x, cantidad: q } : x))
  }

  const total = carrito.reduce((s, l) => s + l.cantidad * l.producto.precio_venta, 0)
  const unidades = carrito.reduce((s, l) => s + l.cantidad, 0)
  const vuelto = pagaCon ? +pagaCon - total : 0

  const categorias = useMemo(() => ['Todas', ...Array.from(new Set(productos.map((p) => p.categoria))).sort()], [productos])
  const filtrados = productos.filter((p) =>
    (cat === 'Todas' || p.categoria === cat) &&
    (!busca || p.nombre.toLowerCase().includes(busca.toLowerCase()) || p.codigo_barras?.includes(busca)))

  async function cobrar() {
    const ok = await run(async () => {
      await api.registrarVenta(carrito.map((l) => ({ producto_id: l.producto.id, cantidad: l.cantidad })), medio, turnoId || null)
    }, `Venta registrada · ${$(total)}`)
    if (ok) { actualizar([]); setPagaCon(''); setTurnoId(''); setVerCarrito(false); cargar() }
  }

  const nombreCancha = (id: string) => canchas.find((c) => c.id === id)?.nombre ?? ''

  const panelCarrito = (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-semibold">Venta actual</h2>
        {carrito.length > 0 && <button className="text-sm text-slate-400 hover:text-rose-300" onClick={() => actualizar([])}>Vaciar</button>}
      </div>
      <div className="flex-1 overflow-y-auto -mx-1 px-1">
        {carrito.length === 0 ? <Empty>Escaneá un producto o tocá uno de la lista</Empty> : (
          <ul className="space-y-2">
            {carrito.map((l) => (
              <li key={l.producto.id} className="flex items-center gap-2 bg-slate-950 rounded-xl p-2 border border-slate-800">
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{l.producto.nombre}</div>
                  <div className="text-xs text-slate-500">{$(l.producto.precio_venta)} c/u</div>
                </div>
                <button className="btn-secondary w-9 h-9 p-0" onClick={() => cambiar(l.producto.id, -1)}>−</button>
                <span className="w-6 text-center tabular-nums font-semibold">{l.cantidad}</span>
                <button className="btn-secondary w-9 h-9 p-0" onClick={() => cambiar(l.producto.id, 1)}>+</button>
                <div className="w-20 text-right tabular-nums font-semibold text-sm">{$(l.cantidad * l.producto.precio_venta)}</div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="border-t border-slate-800 pt-3 mt-3 space-y-3">
        <div className="grid grid-cols-2 gap-2">
          {MEDIOS.map((m) => (
            <button key={m.value} onClick={() => setMedio(m.value as MedioPago)}
              className={`rounded-xl border px-2 py-2 text-sm font-medium transition ${medio === m.value ? 'border-lime-500 bg-lime-500/15 text-lime-200' : 'border-slate-700 text-slate-400 hover:text-white'}`}>
              {m.label}
            </button>
          ))}
        </div>
        {turnos.length > 0 && (
          <select className="input text-sm" value={turnoId} onChange={(e) => setTurnoId(e.target.value)}>
            <option value="">Sin asociar a turno</option>
            {turnos.map((t) => <option key={t.id} value={t.id}>{t.hora_inicio} · {nombreCancha(t.cancha_id)} · {t.cliente_nombre}</option>)}
          </select>
        )}
        {medio === 'efectivo' && carrito.length > 0 && (
          <div className="flex items-center gap-2 text-sm">
            <input className="input py-2" type="number" inputMode="numeric" placeholder="Paga con…" value={pagaCon} onChange={(e) => setPagaCon(e.target.value)} />
            <div className={`shrink-0 w-32 text-right ${vuelto < 0 ? 'text-rose-300' : 'text-lime-300'}`}>{pagaCon ? `Vuelto ${$(Math.max(vuelto, 0))}` : ''}</div>
          </div>
        )}
        <div className="flex items-end justify-between">
          <span className="text-slate-400">{unidades} {unidades === 1 ? 'unidad' : 'unidades'}</span>
          <span className="text-3xl font-bold tabular-nums">{$(total)}</span>
        </div>
        <button className="btn-primary w-full py-4 text-lg" disabled={!carrito.length || busy} onClick={cobrar}>
          {busy ? 'Registrando…' : 'Cobrar'}
        </button>
      </div>
    </div>
  )

  return (
    <div className="lg:grid lg:grid-cols-[1fr_380px] gap-5">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-3xl sm:text-4xl"><span className="title-brush">Buffet</span></h1>
          <button className="btn-secondary" onClick={() => setCamara(true)}>
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M3 7V5a2 2 0 012-2h2M17 3h2a2 2 0 012 2v2M21 17v2a2 2 0 01-2 2h-2M7 21H5a2 2 0 01-2-2v-2M7 8v8M10 8v8M13 8v8M17 8v8" /></svg>
            Escanear
          </button>
        </div>

        <div className="relative">
          <input ref={buscaRef} data-scanner="capture" className="input pl-10" placeholder="Buscar por nombre o código · o usá el lector" value={busca}
            onChange={(e) => setBusca(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && busca) {
                const exacto = productos.find((p) => p.codigo_barras === busca.trim())
                if (exacto) { agregar(exacto); setBusca('') }
                else if (filtrados.length === 1) { agregar(filtrados[0]); setBusca('') }
              }
            }} />
          <svg viewBox="0 0 24 24" className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="11" cy="11" r="7" /><path d="M21 21l-4-4" /></svg>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
          {categorias.map((c) => (
            <button key={c} onClick={() => setCat(c)} className={`chip py-1.5 px-3 text-sm shrink-0 ${cat === c ? 'border-lime-500 bg-lime-500/15 text-lime-200' : 'border-slate-700 text-slate-400'}`}>{c}</button>
          ))}
        </div>

        {filtrados.length === 0 ? <Empty>No se encontraron productos</Empty> : (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
            {filtrados.map((p) => {
              const q = enCarrito(p.id)
              const sinStock = p.stock - q <= 0
              return (
                <button key={p.id} onClick={() => agregar(p)} disabled={p.stock <= 0}
                  className={`card p-3 text-left hover:border-lime-500/50 transition relative disabled:opacity-40 ${q ? 'border-lime-500/60' : ''}`}>
                  {q > 0 && <span className="absolute -top-2 -right-2 bg-lime-500 text-slate-950 text-xs font-bold w-6 h-6 rounded-full grid place-items-center">{q}</span>}
                  <div className="text-sm font-medium leading-tight line-clamp-2 min-h-[2.5em]">{p.nombre}</div>
                  <div className="mt-2 flex items-end justify-between">
                    <span className="font-bold tabular-nums">{$(p.precio_venta)}</span>
                    <span className={`text-xs ${sinStock ? 'text-rose-300' : p.stock <= p.stock_minimo ? 'text-amber-300' : 'text-slate-500'}`}>{p.stock - q} u.</span>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Carrito escritorio */}
      <aside className="hidden lg:block card p-4 sticky top-6 h-[calc(100dvh-3rem)]">{panelCarrito}</aside>

      {/* Carrito móvil */}
      {carrito.length > 0 && !verCarrito && (
        <button onClick={() => setVerCarrito(true)} className="lg:hidden fixed bottom-20 inset-x-4 z-20 btn-primary py-4 shadow-2xl shadow-lime-500/20 justify-between">
          <span>Ver venta · {unidades} u.</span><span className="text-lg">{$(total)}</span>
        </button>
      )}
      {verCarrito && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black/60" onClick={() => setVerCarrito(false)}>
          <div className="absolute inset-x-0 bottom-0 max-h-[90dvh] h-[85dvh] bg-slate-900 rounded-t-2xl p-4 border-t border-slate-700" onClick={(e) => e.stopPropagation()}>
            {panelCarrito}
          </div>
        </div>
      )}

      {camara && <CameraScanner onDetect={onScan} onClose={() => setCamara(false)} continuo />}

      {nuevoCodigo !== null && (
        <ProductoModal
          inicial={{ codigo_barras: nuevoCodigo }}
          titulo="Código no registrado · nuevo producto"
          onClose={() => setNuevoCodigo(null)}
          onSaved={(p) => { setNuevoCodigo(null); cargar(); if (p.stock > 0) agregar(p) }}
        />
      )}
    </div>
  )
}
