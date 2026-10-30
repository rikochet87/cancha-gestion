import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../lib/api'
import { useEnVivo } from '../lib/envivo'
import type { Movimiento, Producto, ProductoInput } from '../lib/types'
import { $ } from '../lib/format'
import { beep, useBarcodeScanner } from '../hooks/useBarcodeScanner'
import CameraScanner from '../components/Camera'
import { Empty, Field, Modal, Stat, useAction, useToast } from '../components/ui'

type Filtro = 'todos' | 'bajo' | 'inactivos'

export default function Stock() {
  const [productos, setProductos] = useState<Producto[]>([])
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [editar, setEditar] = useState<Partial<Producto> | null>(null)
  const [ajuste, setAjuste] = useState<Producto | null>(null)
  const [historial, setHistorial] = useState<Producto | null>(null)
  const [ingreso, setIngreso] = useState(false)
  const [camara, setCamara] = useState(false)

  const cargar = useCallback(() => api.listProductos().then(setProductos), [])
  useEffect(() => { cargar() }, [cargar])
  useEnVivo(['productos', 'movimientos_stock'], cargar)

  // Escanear en la lista de stock: abre el producto o propone crearlo
  const onScan = useCallback((codigo: string) => {
    const p = productos.find((x) => x.codigo_barras === codigo)
    beep(!!p)
    setEditar(p ?? { codigo_barras: codigo })
  }, [productos])
  useBarcodeScanner(onScan, !editar && !ajuste && !ingreso && !camara && !historial)

  const filtrados = productos.filter((p) => {
    if (filtro === 'inactivos' ? p.activo : !p.activo) return false
    if (filtro === 'bajo' && p.stock > p.stock_minimo) return false
    const q = busca.toLowerCase()
    return !q || p.nombre.toLowerCase().includes(q) || p.codigo_barras?.includes(q) || p.categoria.toLowerCase().includes(q)
  })

  const activos = productos.filter((p) => p.activo)
  const valorCosto = activos.reduce((s, p) => s + Math.max(p.stock, 0) * p.costo, 0)
  const valorVenta = activos.reduce((s, p) => s + Math.max(p.stock, 0) * p.precio_venta, 0)
  const bajos = activos.filter((p) => p.stock <= p.stock_minimo).length

  function exportar() {
    const filas = [['Código', 'Producto', 'Categoría', 'Stock', 'Mínimo', 'Costo', 'Precio venta']]
    activos.forEach((p) => filas.push([p.codigo_barras ?? '', p.nombre, p.categoria, String(p.stock), String(p.stock_minimo), String(p.costo), String(p.precio_venta)]))
    const csv = '﻿' + filas.map((f) => f.map((c) => `"${c.replace(/"/g, '""')}"`).join(';')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    a.download = `stock-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl sm:text-4xl"><span className="title-brush">Stock</span></h1>
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" onClick={exportar}>Exportar</button>
          <button className="btn-secondary" onClick={() => setIngreso(true)}>Ingreso de mercadería</button>
          <button className="btn-primary" onClick={() => setEditar({})}>+ Producto</button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Productos" value={activos.length} />
        <Stat label="Stock bajo" value={bajos} tone={bajos ? 'warn' : 'default'} />
        <Stat label="Valor al costo" value={$(valorCosto)} />
        <Stat label="Valor a la venta" value={$(valorVenta)} tone="good" sub={`Margen ${$(valorVenta - valorCosto)}`} />
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <input className="input flex-1 min-w-[200px]" placeholder="Buscar… (o escaneá un código)" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <button className="btn-secondary" onClick={() => setCamara(true)}>Escanear</button>
        <div className="flex rounded-xl border border-slate-700 overflow-hidden text-sm">
          {(['todos', 'bajo', 'inactivos'] as Filtro[]).map((f) => (
            <button key={f} onClick={() => setFiltro(f)} className={`px-3 py-2 ${filtro === f ? 'bg-slate-700 text-white' : 'text-slate-400'}`}>
              {f === 'todos' ? 'Todos' : f === 'bajo' ? 'Stock bajo' : 'Inactivos'}
            </button>
          ))}
        </div>
      </div>

      {filtrados.length === 0 ? <Empty>No hay productos</Empty> : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-slate-400">
              <tr>
                <th className="p-3">Producto</th>
                <th className="p-3 hidden md:table-cell">Código</th>
                <th className="p-3 text-right">Precio</th>
                <th className="p-3 text-right hidden sm:table-cell">Costo</th>
                <th className="p-3 text-right">Stock</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map((p) => (
                <tr key={p.id} className="border-t border-slate-800 hover:bg-slate-800/30">
                  <td className="p-3">
                    <button className="text-left font-medium hover:text-lime-300" onClick={() => setEditar(p)}>{p.nombre}</button>
                    <div className="text-xs text-slate-500">{p.categoria}</div>
                  </td>
                  <td className="p-3 hidden md:table-cell font-mono text-xs text-slate-400">{p.codigo_barras ?? '—'}</td>
                  <td className="p-3 text-right tabular-nums">{$(p.precio_venta)}</td>
                  <td className="p-3 text-right tabular-nums text-slate-400 hidden sm:table-cell">{$(p.costo)}</td>
                  <td className="p-3 text-right">
                    <span className={`tabular-nums font-bold ${p.stock <= 0 ? 'text-rose-300' : p.stock <= p.stock_minimo ? 'text-amber-300' : ''}`}>{p.stock}</span>
                    <div className="text-[10px] text-slate-500">mín {p.stock_minimo}</div>
                  </td>
                  <td className="p-3 text-right whitespace-nowrap">
                    <button className="btn-ghost text-xs py-1.5" onClick={() => setAjuste(p)}>Ajustar</button>
                    <button className="btn-ghost text-xs py-1.5" onClick={() => setHistorial(p)}>Historial</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editar && <ProductoModal inicial={editar} onClose={() => setEditar(null)} onSaved={() => { setEditar(null); cargar() }} />}
      {ajuste && <AjusteModal producto={ajuste} onClose={() => setAjuste(null)} onSaved={() => { setAjuste(null); cargar() }} />}
      {historial && <HistorialModal producto={historial} onClose={() => setHistorial(null)} />}
      {ingreso && <IngresoModal productos={productos} onClose={() => { setIngreso(false); cargar() }} />}
      {camara && <CameraScanner onDetect={onScan} onClose={() => setCamara(false)} />}
    </div>
  )
}

// ------------------------------------------------------------------
export function ProductoModal({ inicial, onClose, onSaved, titulo }: {
  inicial: Partial<Producto>; onClose: () => void; onSaved: (p: Producto) => void; titulo?: string
}) {
  const editando = !!inicial.id
  const [p, setP] = useState<ProductoInput>({
    nombre: '', categoria: 'Bebidas', precio_venta: 0, costo: 0, stock_minimo: 5, activo: true, stock: 0, codigo_barras: '',
    ...inicial,
  })
  const [camara, setCamara] = useState(false)
  const { run, busy } = useAction()
  const set = <K extends keyof ProductoInput>(k: K, v: ProductoInput[K]) => setP((x) => ({ ...x, [k]: v }))
  const margen = p.precio_venta && p.costo ? Math.round((p.precio_venta - p.costo) / p.costo * 100) : null

  async function guardar() {
    let guardado: Producto | null = null
    const ok = await run(async () => {
      if (!p.nombre.trim()) throw new Error('Ingresá el nombre del producto')
      guardado = await api.saveProducto({ ...p, nombre: p.nombre.trim(), codigo_barras: p.codigo_barras?.trim() || null })
    }, editando ? 'Producto actualizado' : 'Producto creado')
    if (ok && guardado) onSaved(guardado)
  }

  return (
    <Modal open onClose={onClose} title={titulo ?? (editando ? 'Editar producto' : 'Nuevo producto')}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); guardar() }}>
        <Field label="Código de barras" hint="Escaneá con el lector o la cámara, o dejalo vacío">
          <div className="flex gap-2">
            <input className="input font-mono" data-scanner="ignore" value={p.codigo_barras ?? ''} onChange={(e) => set('codigo_barras', e.target.value)} placeholder="7790000000000"
              onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} />
            <button type="button" className="btn-secondary shrink-0" onClick={() => setCamara(true)}>Cámara</button>
          </div>
        </Field>
        <Field label="Nombre"><input className="input" value={p.nombre} onChange={(e) => set('nombre', e.target.value)} autoFocus required placeholder="Ej: Coca-Cola 500 ml" /></Field>
        <Field label="Categoría">
          <input className="input" list="categorias" value={p.categoria} onChange={(e) => set('categoria', e.target.value)} />
          <datalist id="categorias">{['Bebidas', 'Snacks', 'Golosinas', 'Comidas', 'Cervezas', 'Varios'].map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Costo"><input type="number" className="input" min={0} value={p.costo} onChange={(e) => set('costo', +e.target.value)} /></Field>
          <Field label="Precio de venta" hint={margen !== null ? `Margen ${margen}%` : undefined}><input type="number" className="input" min={0} value={p.precio_venta} onChange={(e) => set('precio_venta', +e.target.value)} /></Field>
          {!editando && <Field label="Stock inicial"><input type="number" className="input" min={0} value={p.stock ?? 0} onChange={(e) => set('stock', +e.target.value)} /></Field>}
          <Field label="Stock mínimo" hint="Avisa cuando hay que reponer"><input type="number" className="input" min={0} value={p.stock_minimo} onChange={(e) => set('stock_minimo', +e.target.value)} /></Field>
        </div>
        {editando && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={p.activo} onChange={(e) => set('activo', e.target.checked)} className="w-4 h-4 accent-lime-500" />
            Producto activo (visible en el buffet)
          </label>
        )}
        <div className="flex gap-2 pt-2">
          <button className="btn-primary flex-1" disabled={busy}>Guardar</button>
          {editando && (
            <button type="button" className="btn-danger" disabled={busy} onClick={() => confirm('¿Eliminar el producto? Si tiene ventas, se desactiva.') &&
              run(() => api.deleteProducto(inicial.id!), 'Producto eliminado').then((ok) => ok && onSaved(inicial as Producto))}>Eliminar</button>
          )}
        </div>
      </form>
      {camara && <CameraScanner onDetect={(c) => set('codigo_barras', c)} onClose={() => setCamara(false)} />}
    </Modal>
  )
}

// ------------------------------------------------------------------
function AjusteModal({ producto, onClose, onSaved }: { producto: Producto; onClose: () => void; onSaved: () => void }) {
  const [nuevo, setNuevo] = useState(producto.stock)
  const [motivo, setMotivo] = useState('Conteo físico')
  const { run, busy } = useAction()
  const dif = nuevo - producto.stock
  return (
    <Modal open onClose={onClose} title={`Ajustar stock · ${producto.nombre}`}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => api.ajustarStock(producto.id, nuevo, motivo), 'Stock ajustado').then((ok) => ok && onSaved()) }}>
        <p className="text-sm text-slate-400">Stock actual en sistema: <b className="text-white">{producto.stock}</b></p>
        <Field label="Stock real contado"><input type="number" className="input text-2xl font-bold" value={nuevo} onChange={(e) => setNuevo(+e.target.value)} autoFocus /></Field>
        {dif !== 0 && <p className={`text-sm ${dif > 0 ? 'text-lime-300' : 'text-rose-300'}`}>Diferencia: {dif > 0 ? '+' : ''}{dif} unidades</p>}
        <Field label="Motivo">
          <select className="input" value={motivo} onChange={(e) => setMotivo(e.target.value)}>
            {['Conteo físico', 'Rotura / vencido', 'Consumo interno', 'Robo / faltante', 'Corrección de carga'].map((m) => <option key={m}>{m}</option>)}
          </select>
        </Field>
        <button className="btn-primary w-full" disabled={busy || dif === 0}>Confirmar ajuste</button>
      </form>
    </Modal>
  )
}

// ------------------------------------------------------------------
function HistorialModal({ producto, onClose }: { producto: Producto; onClose: () => void }) {
  const [movs, setMovs] = useState<Movimiento[] | null>(null)
  useEffect(() => { api.listMovimientos(producto.id).then(setMovs) }, [producto.id])
  const label = { ingreso: 'Ingreso', venta: 'Venta', ajuste: 'Ajuste', anulacion: 'Anulación' }
  return (
    <Modal open onClose={onClose} title={`Historial · ${producto.nombre}`}>
      {!movs ? <Empty>Cargando…</Empty> : movs.length === 0 ? <Empty>Sin movimientos</Empty> : (
        <ul className="divide-y divide-slate-800 text-sm">
          {movs.map((m) => (
            <li key={m.id} className="py-2 flex items-center gap-3">
              <div className="flex-1">
                <div className="font-medium">{label[m.tipo]}</div>
                <div className="text-xs text-slate-500">{new Date(m.fecha).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })}{m.motivo ? ` · ${m.motivo}` : ''}</div>
              </div>
              <span className={`tabular-nums font-bold ${m.cantidad > 0 ? 'text-lime-300' : 'text-rose-300'}`}>{m.cantidad > 0 ? '+' : ''}{m.cantidad}</span>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}

// ------------------------------------------------------------------
type LineaIngreso = { producto: Producto; cantidad: number; costo: number }

function IngresoModal({ productos: iniciales, onClose }: { productos: Producto[]; onClose: () => void }) {
  const [productos, setProductos] = useState(iniciales)
  const [lineas, setLineas] = useState<LineaIngreso[]>([])
  const [busca, setBusca] = useState('')
  const [camara, setCamara] = useState(false)
  const [nuevo, setNuevo] = useState<string | null>(null)
  const { run, busy } = useAction()
  const toast = useToast()
  const lineasRef = useRef(lineas)
  lineasRef.current = lineas

  const sumar = useCallback((p: Producto) => {
    const c = lineasRef.current
    const next = c.some((l) => l.producto.id === p.id)
      ? c.map((l) => l.producto.id === p.id ? { ...l, cantidad: l.cantidad + 1 } : l)
      : [{ producto: p, cantidad: 1, costo: p.costo }, ...c]
    lineasRef.current = next
    setLineas(next)
  }, [])

  const onScan = useCallback((codigo: string) => {
    const p = productos.find((x) => x.codigo_barras === codigo)
    beep(!!p)
    setBusca('')
    if (p) sumar(p)
    else { setCamara(false); setNuevo(codigo) }
  }, [productos, sumar])
  useBarcodeScanner(onScan, !camara && nuevo === null)

  const sugeridos = useMemo(() => busca.length < 2 ? [] : productos.filter((p) => p.activo && (p.nombre.toLowerCase().includes(busca.toLowerCase()) || p.codigo_barras?.includes(busca))).slice(0, 6), [busca, productos])
  const total = lineas.reduce((s, l) => s + l.cantidad * l.costo, 0)
  const upd = (id: string, k: 'cantidad' | 'costo', v: number) => setLineas((c) => c.map((l) => l.producto.id === id ? { ...l, [k]: v } : l))

  async function confirmar() {
    const ok = await run(async () => {
      for (const l of lineas) if (l.cantidad > 0) await api.ingresoStock(l.producto.id, l.cantidad, l.costo, 'Ingreso de mercadería')
    })
    if (ok) { toast(`Ingreso registrado: ${lineas.reduce((s, l) => s + l.cantidad, 0)} unidades`); onClose() }
  }

  return (
    <Modal open onClose={onClose} title="Ingreso de mercadería" wide>
      <div className="space-y-4">
        <p className="text-sm text-slate-400">Escaneá cada unidad con el lector (o la cámara). Cada lectura suma 1. También podés buscar por nombre.</p>
        <div className="flex gap-2 relative">
          <input className="input" data-scanner="capture" placeholder="Buscar producto o escanear…" value={busca} onChange={(e) => setBusca(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && sugeridos.length === 1) { e.preventDefault(); sumar(sugeridos[0]); setBusca('') } }} />
          <button className="btn-secondary shrink-0" onClick={() => setCamara(true)}>Cámara</button>
          {sugeridos.length > 0 && (
            <ul className="absolute top-full mt-1 inset-x-0 z-20 card bg-slate-900 p-1 shadow-xl">
              {sugeridos.map((p) => (
                <li key={p.id}><button className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-800 text-sm flex justify-between" onClick={() => { sumar(p); setBusca('') }}>
                  <span>{p.nombre}</span><span className="text-slate-500">stock {p.stock}</span>
                </button></li>
              ))}
            </ul>
          )}
        </div>

        {lineas.length === 0 ? <Empty>Todavía no cargaste productos</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-slate-400 text-left"><tr><th className="py-2">Producto</th><th className="py-2 w-24">Cant.</th><th className="py-2 w-28">Costo u.</th><th className="py-2 text-right">Subtotal</th><th></th></tr></thead>
              <tbody>
                {lineas.map((l) => (
                  <tr key={l.producto.id} className="border-t border-slate-800">
                    <td className="py-2 pr-2">{l.producto.nombre}<div className="text-xs text-slate-500">stock actual {l.producto.stock} → {l.producto.stock + l.cantidad}</div></td>
                    <td className="py-2 pr-2"><input type="number" min={0} className="input py-1.5" value={l.cantidad} onChange={(e) => upd(l.producto.id, 'cantidad', +e.target.value)} /></td>
                    <td className="py-2 pr-2"><input type="number" min={0} className="input py-1.5" value={l.costo} onChange={(e) => upd(l.producto.id, 'costo', +e.target.value)} /></td>
                    <td className="py-2 text-right tabular-nums">{$(l.cantidad * l.costo)}</td>
                    <td className="py-2 text-right"><button className="text-slate-500 hover:text-rose-300 px-2" onClick={() => setLineas((c) => c.filter((x) => x.producto.id !== l.producto.id))}>×</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-800 pt-4">
          <div className="text-sm text-slate-400">Total compra: <b className="text-white text-lg tabular-nums">{$(total)}</b></div>
          <button className="btn-primary" disabled={!lineas.length || busy} onClick={confirmar}>Confirmar ingreso</button>
        </div>
      </div>
      {camara && <CameraScanner onDetect={onScan} onClose={() => setCamara(false)} continuo />}
      {nuevo !== null && (
        <ProductoModal inicial={{ codigo_barras: nuevo }} titulo="Código nuevo · crear producto" onClose={() => setNuevo(null)}
          onSaved={(p) => { setNuevo(null); setProductos((ps) => [...ps, p]); sumar(p) }} />
      )}
    </Modal>
  )
}
