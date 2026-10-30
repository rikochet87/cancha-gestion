const money = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 })
export const $ = (n: number) => money.format(n || 0)

const pad = (n: number) => String(n).padStart(2, '0')

/** Fecha local en formato yyyy-mm-dd */
export function isoDate(d: Date = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function parseDate(s: string) {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(s: string, n: number) {
  const d = parseDate(s)
  d.setDate(d.getDate() + n)
  return isoDate(d)
}

export function fechaLarga(s: string) {
  return parseDate(s).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })
}

export function fechaCorta(s: string) {
  return parseDate(s).toLocaleDateString('es-AR', { weekday: 'short', day: '2-digit', month: '2-digit' })
}

export function horaDeISO(iso: string) {
  return new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })
}

export const hhmm = (min: number) => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`
export const toMin = (h: string) => {
  const [a, b] = h.split(':').map(Number)
  return a * 60 + (b || 0)
}

/** Inicio y fin del día local en ISO (para filtrar ventas) */
export function rangoDiaISO(desde: string, hasta: string = desde) {
  const a = parseDate(desde)
  const b = parseDate(hasta)
  b.setDate(b.getDate() + 1)
  return [a.toISOString(), b.toISOString()] as const
}

export const ESTADOS: Record<string, { label: string; cls: string }> = {
  reservado: { label: 'Reservado', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/40' },
  senado: { label: 'Señado', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/40' },
  pagado: { label: 'Pagado', cls: 'bg-lime-500/15 text-lime-300 border-lime-500/40' },
  cancelado: { label: 'Cancelado', cls: 'bg-slate-500/10 text-slate-400 border-slate-500/30 line-through' },
  ausente: { label: 'No vino', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/40' },
}

export const MEDIOS: { value: string; label: string }[] = [
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'transferencia', label: 'Transferencia' },
  { value: 'mercadopago', label: 'Mercado Pago' },
  { value: 'tarjeta', label: 'Tarjeta' },
]
export const medioLabel = (v: string | null) => MEDIOS.find((m) => m.value === v)?.label ?? '—'

/** Lo cobrado de un turno según su estado */
export function cobradoTurno(t: { estado: string; precio: number; sena: number }) {
  if (t.estado === 'pagado') return t.precio
  if (t.estado === 'senado' || t.estado === 'ausente' || t.estado === 'cancelado') return t.sena
  return 0
}

export function uid() {
  return crypto.randomUUID()
}
