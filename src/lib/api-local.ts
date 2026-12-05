// Modo demo: guarda todo en el navegador (localStorage). Misma lógica que Supabase.
import type { Api, Cancha, Configuracion, Movimiento, Perfil, Producto, Turno, Venta } from './types'
import { addDays, isoDate, toMin, uid } from './format'

interface DB {
  config: Configuracion
  canchas: Cancha[]
  turnos: Turno[]
  productos: Producto[]
  ventas: Venta[]
  movimientos: Movimiento[]
  usuarios?: Perfil[]
}

const KEY = 'cancha-demo-v1'

function seed(): DB {
  const hoy = isoDate()
  const c1 = uid(), c2 = uid()
  const canchas: Cancha[] = [
    { id: c1, nombre: 'Cancha 1', tipo: 'Fútbol 5', precio_hora: 30000, activa: true, orden: 1 },
    { id: c2, nombre: 'Cancha 2', tipo: 'Fútbol 5', precio_hora: 30000, activa: true, orden: 2 },
  ]
  const t = (cancha: string, fecha: string, hora: string, nombre: string, estado: Turno['estado'], sena = 0): Turno => ({
    id: uid(), cancha_id: cancha, fecha, hora_inicio: hora, duracion_min: 60, cliente_nombre: nombre,
    cliente_telefono: '3624' + Math.floor(100000 + Math.random() * 899999), precio: 30000, sena, estado,
    medio_pago: estado === 'pagado' ? 'efectivo' : estado === 'senado' ? 'transferencia' : null, notas: null, grupo_fijo: null,
  })
  const turnos = [
    t(c1, hoy, '18:00', 'Los Pibes del Barrio', 'pagado'),
    t(c1, hoy, '19:00', 'Martín Gómez', 'senado', 10000),
    t(c2, hoy, '19:00', 'Oficina Contable', 'reservado'),
    t(c1, hoy, '21:00', 'Juan Pérez', 'reservado'),
    t(c2, hoy, '22:00', 'Veteranos FC', 'senado', 10000),
    t(c1, addDays(hoy, 1), '20:00', 'Lucas Fernández', 'reservado'),
    t(c2, addDays(hoy, 1), '21:00', 'Amigos del Martes', 'senado', 15000),
  ]
  const p = (codigo: string, nombre: string, categoria: string, precio: number, costo: number, stock: number, min = 6): Producto => ({
    id: uid(), codigo_barras: codigo, nombre, categoria, precio_venta: precio, costo, stock, stock_minimo: min, activo: true,
  })
  const productos = [
    p('7790895000997', 'Coca-Cola 500 ml', 'Bebidas', 2000, 1100, 24),
    p('7790895001000', 'Sprite 500 ml', 'Bebidas', 2000, 1100, 4),
    p('7798062540012', 'Agua mineral 500 ml', 'Bebidas', 1200, 550, 36),
    p('7790950000017', 'Gatorade 500 ml', 'Bebidas', 2500, 1400, 18),
    p('7792798007387', 'Cerveza lata 473 ml', 'Bebidas', 3000, 1700, 3, 12),
    p('7790580123458', 'Alfajor triple', 'Snacks', 1500, 800, 20),
    p('7790310981236', 'Papas fritas 80 g', 'Snacks', 1800, 950, 12),
    p('7791234000016', 'Turrón', 'Snacks', 500, 220, 40, 10),
  ]
  return {
    config: { nombre_negocio: 'Peniel Fútbol 5', hora_apertura: 9, hora_cierre: 24, duracion_turno: 60 },
    canchas, turnos, productos, ventas: [], movimientos: [],
  }
}

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw)
  } catch { /* noop */ }
  const db = seed()
  save(db)
  return db
}
function save(db: DB) {
  try { localStorage.setItem(KEY, JSON.stringify(db)) } catch { /* noop */ }
}

const delay = <T>(v: T) => new Promise<T>((r) => setTimeout(() => r(structuredClone(v)), 60))

export function resetDemo() {
  try { localStorage.removeItem(KEY) } catch { /* noop */ }
}

function superpone(db: DB, t: Pick<Turno, 'cancha_id' | 'fecha' | 'hora_inicio' | 'duracion_min' | 'estado'>, ignorar?: string) {
  if (t.estado === 'cancelado') return false
  const a = toMin(t.hora_inicio), b = a + t.duracion_min
  return db.turnos.some((x) => x.id !== ignorar && x.estado !== 'cancelado' && x.cancha_id === t.cancha_id && x.fecha === t.fecha &&
    toMin(x.hora_inicio) < b && a < toMin(x.hora_inicio) + x.duracion_min)
}

export function createLocalApi(): Api {
  const db = load()
  const commit = () => save(db)
  const mov = (m: Omit<Movimiento, 'id' | 'fecha'>) => db.movimientos.push({ ...m, id: uid(), fecha: new Date().toISOString() })
  const prod = (id: string) => {
    const p = db.productos.find((x) => x.id === id)
    if (!p) throw new Error('Producto inexistente')
    return p
  }

  return {
    modo: 'demo',
    getConfig: async () => delay(db.config),
    saveConfig: async (c) => { db.config = c; commit() },

    listCanchas: async () => delay([...db.canchas].sort((a, b) => a.orden - b.orden)),
    saveCancha: async (c) => {
      if (c.id) Object.assign(db.canchas.find((x) => x.id === c.id)!, c)
      else db.canchas.push({ tipo: 'Fútbol 5', precio_hora: 0, activa: true, orden: db.canchas.length + 1, ...c, id: uid() })
      commit()
    },
    deleteCancha: async (id) => {
      db.canchas = db.canchas.filter((c) => c.id !== id)
      db.turnos = db.turnos.filter((t) => t.cancha_id !== id)
      commit()
    },

    listTurnos: async (desde, hasta) => delay(db.turnos.filter((t) => t.fecha >= desde && t.fecha <= hasta)
      .sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio))),
    createTurnos: async (ts) => {
      for (const t of ts) if (superpone(db, t)) throw new Error(`Ya hay un turno en esa cancha el ${t.fecha} a las ${t.hora_inicio}`)
      ts.forEach((t) => db.turnos.push({ grupo_fijo: null, ...t, id: uid() }))
      commit()
    },
    updateTurno: async (id, cambios) => {
      const t = db.turnos.find((x) => x.id === id)!
      const nuevo = { ...t, ...cambios }
      if (superpone(db, nuevo, id)) throw new Error('Ya hay un turno en esa cancha y horario')
      Object.assign(t, cambios)
      commit()
    },
    deleteTurno: async (id) => { db.turnos = db.turnos.filter((t) => t.id !== id); commit() },
    deleteGrupoFijoDesde: async (g, desde) => { db.turnos = db.turnos.filter((t) => !(t.grupo_fijo === g && t.fecha >= desde)); commit() },

    listProductos: async () => delay([...db.productos].sort((a, b) => a.nombre.localeCompare(b.nombre))),
    saveProducto: async (p) => {
      if (p.codigo_barras && db.productos.some((x) => x.codigo_barras === p.codigo_barras && x.id !== p.id))
        throw new Error('Ya existe un producto con ese código de barras')
      if (p.id) {
        const { stock: _s, ...rest } = p
        const actual = prod(p.id)
        Object.assign(actual, rest, { codigo_barras: rest.codigo_barras || null })
        commit()
        return structuredClone(actual)
      }
      const nuevo: Producto = { ...p, codigo_barras: p.codigo_barras || null, id: uid(), stock: p.stock ?? 0 }
      db.productos.push(nuevo)
      if (nuevo.stock > 0) mov({ producto_id: nuevo.id, tipo: 'ingreso', cantidad: nuevo.stock, costo_unitario: nuevo.costo, motivo: 'Stock inicial' })
      commit()
      return structuredClone(nuevo)
    },
    deleteProducto: async (id) => {
      const usado = db.ventas.some((v) => v.items.some((i) => i.producto_id === id))
      if (usado) { const p = prod(id); p.activo = false; p.stock = 0 }
      else { db.productos = db.productos.filter((p) => p.id !== id); db.movimientos = db.movimientos.filter((m) => m.producto_id !== id) }
      commit()
      return usado ? 'desactivado' : 'eliminado'
    },
    ingresoStock: async (id, cant, costo, motivo) => {
      if (cant <= 0) throw new Error('La cantidad debe ser mayor a 0')
      const p = prod(id)
      p.stock += cant
      if (costo != null) p.costo = costo
      mov({ producto_id: id, tipo: 'ingreso', cantidad: cant, costo_unitario: costo ?? null, motivo: motivo || 'Ingreso de mercadería' })
      commit()
    },
    ajustarStock: async (id, nuevo, motivo) => {
      const p = prod(id)
      if (p.stock === nuevo) return
      mov({ producto_id: id, tipo: 'ajuste', cantidad: nuevo - p.stock, costo_unitario: null, motivo: motivo || 'Ajuste de inventario' })
      p.stock = nuevo
      commit()
    },
    listMovimientos: async (id) => delay(db.movimientos.filter((m) => m.producto_id === id).sort((a, b) => b.fecha.localeCompare(a.fecha))),

    registrarVenta: async (items, medio, turnoId) => {
      if (!items.length) throw new Error('La venta no tiene productos')
      // validar todo antes de tocar nada (atómico)
      const totales = new Map<string, number>()
      items.forEach((i) => totales.set(i.producto_id, (totales.get(i.producto_id) ?? 0) + i.cantidad))
      for (const [id, cant] of totales) {
        const p = prod(id)
        if (p.stock < cant) throw new Error(`Stock insuficiente de "${p.nombre}" (quedan ${p.stock})`)
      }
      const venta: Venta = { id: uid(), fecha: new Date().toISOString(), total: 0, medio_pago: medio, turno_id: turnoId ?? null, anulada: false, items: [] }
      for (const i of items) {
        const p = prod(i.producto_id)
        p.stock -= i.cantidad
        venta.items.push({ producto_id: p.id, nombre: p.nombre, cantidad: i.cantidad, precio_unitario: p.precio_venta })
        venta.total += i.cantidad * p.precio_venta
        mov({ producto_id: p.id, tipo: 'venta', cantidad: -i.cantidad, costo_unitario: null, motivo: 'Venta buffet' })
      }
      db.ventas.push(venta)
      commit()
      return venta.id
    },
    listVentas: async (desde, hasta) => delay(db.ventas.filter((v) => v.fecha >= desde && v.fecha < hasta).sort((a, b) => b.fecha.localeCompare(a.fecha))),
    anularVenta: async (id) => {
      const v = db.ventas.find((x) => x.id === id)!
      if (v.anulada) throw new Error('La venta ya estaba anulada')
      for (const i of v.items) {
        const p = db.productos.find((x) => x.id === i.producto_id)
        if (p) p.stock += i.cantidad
        mov({ producto_id: i.producto_id, tipo: 'anulacion', cantidad: i.cantidad, costo_unitario: null, motivo: 'Anulación de venta' })
      }
      v.anulada = true
      commit()
    },

    // Usuarios simulados (en modo demo no hay login real)
    miPerfil: async () => delay(usuarios()[0]),
    listUsuarios: async () => delay(usuarios()),
    crearUsuario: async (u) => {
      if (!u.email || !u.password) throw new Error('Email y contraseña son obligatorios')
      if (u.password.length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres')
      if (usuarios().some((x) => x.email === u.email.toLowerCase())) throw new Error('Ya existe un usuario con ese email')
      usuarios().push({ id: uid(), email: u.email.toLowerCase(), nombre: u.nombre || u.email.split('@')[0], rol: u.rol, activo: true })
      commit()
    },
    actualizarUsuario: async (id, c) => {
      const u = usuarios().find((x) => x.id === id)!
      if (id === usuarios()[0].id && (c.rol === 'empleado' || c.activo === false))
        throw new Error('No podés quitarte el rol de administrador ni desactivarte a vos mismo')
      if (c.password !== undefined && c.password.length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres')
      if (c.nombre !== undefined) u.nombre = c.nombre
      if (c.rol) u.rol = c.rol
      if (typeof c.activo === 'boolean') u.activo = c.activo
      commit()
    },
  }

  function usuarios() {
    if (!db.usuarios) db.usuarios = [{ id: uid(), email: 'demo@cancha', nombre: 'Administrador', rol: 'admin', activo: true }]
    return db.usuarios
  }
}
