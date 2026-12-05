export type EstadoTurno = 'reservado' | 'senado' | 'pagado' | 'cancelado' | 'ausente'
export type MedioPago = 'efectivo' | 'transferencia' | 'tarjeta' | 'mercadopago'

export interface Configuracion {
  nombre_negocio: string
  hora_apertura: number
  hora_cierre: number
  duracion_turno: number
}

export interface Cancha {
  id: string
  nombre: string
  tipo: string
  precio_hora: number
  activa: boolean
  orden: number
}

export interface Turno {
  id: string
  cancha_id: string
  fecha: string // yyyy-mm-dd
  hora_inicio: string // HH:MM
  duracion_min: number
  cliente_nombre: string
  cliente_telefono: string | null
  precio: number
  sena: number
  estado: EstadoTurno
  medio_pago: MedioPago | null
  notas: string | null
  grupo_fijo: string | null
}

export type TurnoInput = Omit<Turno, 'id' | 'grupo_fijo'> & { grupo_fijo?: string | null }

export interface Producto {
  id: string
  codigo_barras: string | null
  nombre: string
  categoria: string
  precio_venta: number
  costo: number
  stock: number
  stock_minimo: number
  activo: boolean
}

export type ProductoInput = Omit<Producto, 'id' | 'stock'> & { id?: string; stock?: number }

export interface VentaItem {
  producto_id: string
  nombre: string
  cantidad: number
  precio_unitario: number
}

export interface Venta {
  id: string
  fecha: string // ISO
  total: number
  medio_pago: MedioPago
  turno_id: string | null
  anulada: boolean
  items: VentaItem[]
}

export type TipoMovimiento = 'ingreso' | 'venta' | 'ajuste' | 'anulacion'

export interface Movimiento {
  id: string
  producto_id: string
  tipo: TipoMovimiento
  cantidad: number
  costo_unitario: number | null
  motivo: string | null
  fecha: string
}

export type Rol = 'admin' | 'empleado'

export interface Perfil {
  id: string
  email: string
  nombre: string
  rol: Rol
  activo: boolean
}

export interface Api {
  modo: 'supabase' | 'demo'
  getConfig(): Promise<Configuracion>
  saveConfig(c: Configuracion): Promise<void>

  listCanchas(): Promise<Cancha[]>
  saveCancha(c: Partial<Cancha> & { nombre: string }): Promise<void>
  deleteCancha(id: string): Promise<void>

  listTurnos(desde: string, hasta: string): Promise<Turno[]>
  createTurnos(t: TurnoInput[]): Promise<void>
  updateTurno(id: string, t: Partial<Turno>): Promise<void>
  deleteTurno(id: string): Promise<void>
  deleteGrupoFijoDesde(grupo: string, desde: string): Promise<void>

  listProductos(): Promise<Producto[]>
  saveProducto(p: ProductoInput): Promise<Producto>
  /** Elimina el producto. Si ya tiene ventas registradas no se puede borrar: se desactiva. */
  deleteProducto(id: string): Promise<'eliminado' | 'desactivado'>
  ingresoStock(productoId: string, cantidad: number, costo?: number | null, motivo?: string): Promise<void>
  ajustarStock(productoId: string, nuevoStock: number, motivo?: string): Promise<void>
  listMovimientos(productoId: string): Promise<Movimiento[]>

  registrarVenta(items: { producto_id: string; cantidad: number }[], medio: MedioPago, turnoId?: string | null): Promise<string>
  listVentas(desdeISO: string, hastaISO: string): Promise<Venta[]>
  anularVenta(id: string): Promise<void>

  miPerfil(): Promise<Perfil | null>
  listUsuarios(): Promise<Perfil[]>
  crearUsuario(u: { email: string; password: string; nombre: string; rol: Rol }): Promise<void>
  actualizarUsuario(id: string, cambios: { nombre?: string; rol?: Rol; activo?: boolean; password?: string }): Promise<void>
}
