import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Api, Configuracion, Movimiento, Perfil, Producto, Turno, Venta } from './types'

export function createSupabaseApi(url: string, key: string): { api: Api; client: SupabaseClient } {
  const sb = createClient(url, key)

  const ok = <T>(r: { data: T | null; error: { message: string } | null }): T => {
    if (r.error) throw new Error(traducir(r.error.message))
    return r.data as T
  }

  const fixTurno = (t: Turno): Turno => ({ ...t, hora_inicio: t.hora_inicio.slice(0, 5), precio: +t.precio, sena: +t.sena })
  const fixProd = (p: Producto): Producto => ({ ...p, precio_venta: +p.precio_venta, costo: +p.costo })

  const api: Api = {
    modo: 'supabase',

    async getConfig() {
      return ok(await sb.from('configuracion').select('*').eq('id', 1).single()) as Configuracion
    },
    async saveConfig(c) {
      ok(await sb.from('configuracion').update(c).eq('id', 1))
    },

    async listCanchas() {
      return ok(await sb.from('canchas').select('*').order('orden')).map((c: any) => ({ ...c, precio_hora: +c.precio_hora }))
    },
    async saveCancha(c) {
      if (c.id) ok(await sb.from('canchas').update(c).eq('id', c.id))
      else ok(await sb.from('canchas').insert(c))
    },
    async deleteCancha(id) {
      ok(await sb.from('canchas').delete().eq('id', id))
    },

    async listTurnos(desde, hasta) {
      const d = ok(await sb.from('turnos').select('*').gte('fecha', desde).lte('fecha', hasta).order('hora_inicio'))
      return (d as Turno[]).map(fixTurno)
    },
    async createTurnos(ts) {
      ok(await sb.from('turnos').insert(ts))
    },
    async updateTurno(id, t) {
      ok(await sb.from('turnos').update(t).eq('id', id))
    },
    async deleteTurno(id) {
      ok(await sb.from('turnos').delete().eq('id', id))
    },
    async deleteGrupoFijoDesde(grupo, desde) {
      ok(await sb.from('turnos').delete().eq('grupo_fijo', grupo).gte('fecha', desde))
    },

    async listProductos() {
      return (ok(await sb.from('productos').select('*').order('nombre')) as Producto[]).map(fixProd)
    },
    async saveProducto(p) {
      const { stock, ...rest } = p
      const payload = { ...rest, codigo_barras: rest.codigo_barras || null }
      if (p.id) {
        return fixProd(ok(await sb.from('productos').update(payload).eq('id', p.id).select().single()) as Producto)
      }
      const nuevo = fixProd(ok(await sb.from('productos').insert({ ...payload, stock: 0 }).select().single()) as Producto)
      if (stock && stock > 0) {
        await api.ingresoStock(nuevo.id, stock, p.costo, 'Stock inicial')
        nuevo.stock = stock
      }
      return nuevo
    },
    async deleteProducto(id) {
      // Si tiene ventas no se puede borrar (las ventas lo referencian): se desactiva
      const r = await sb.from('productos').delete().eq('id', id).select('id')
      if (r.error) {
        if (r.error.code !== '23503') throw new Error(traducir(r.error.message))
        ok(await sb.from('productos').update({ activo: false, stock: 0 }).eq('id', id))
        return 'desactivado'
      }
      if (!r.data?.length) throw new Error('No se pudo eliminar el producto (¿tenés permisos de administrador?)')
      return 'eliminado'
    },
    async ingresoStock(producto_id, cantidad, costo, motivo) {
      ok(await sb.rpc('ingreso_stock', { p_producto_id: producto_id, p_cantidad: cantidad, p_costo: costo ?? null, p_motivo: motivo ?? null }))
    },
    async ajustarStock(producto_id, nuevo, motivo) {
      ok(await sb.rpc('ajustar_stock', { p_producto_id: producto_id, p_nuevo_stock: nuevo, p_motivo: motivo ?? null }))
    },
    async listMovimientos(producto_id) {
      return ok<Movimiento[]>(await sb.from('movimientos_stock').select('*').eq('producto_id', producto_id).order('fecha', { ascending: false }).limit(100))
    },

    async registrarVenta(items, medio, turnoId) {
      return ok(await sb.rpc('registrar_venta', { p_items: items, p_medio_pago: medio, p_turno_id: turnoId ?? null })) as string
    },
    async listVentas(desde, hasta) {
      const d = ok(await sb.from('ventas').select('*, items:venta_items(producto_id,nombre,cantidad,precio_unitario)')
        .gte('fecha', desde).lt('fecha', hasta).order('fecha', { ascending: false }))
      return (d as any[]).map((v) => ({
        ...v, total: +v.total,
        items: v.items.map((i: any) => ({ ...i, precio_unitario: +i.precio_unitario })),
      })) as Venta[]
    },
    async anularVenta(id) {
      ok(await sb.rpc('anular_venta', { p_venta_id: id }))
    },

    async miPerfil() {
      const { data: s } = await sb.auth.getSession()
      if (!s.session) return null
      const r = await sb.from('perfiles').select('*').eq('id', s.session.user.id).maybeSingle()
      return (r.data as Perfil) ?? null
    },
    async listUsuarios() {
      return ok<Perfil[]>(await sb.from('perfiles').select('*').order('created_at'))
    },
    async crearUsuario(u) {
      await adminUsuarios({ accion: 'crear', ...u })
    },
    async actualizarUsuario(id, cambios) {
      await adminUsuarios({ accion: 'actualizar', id, ...cambios })
    },
  }

  async function adminUsuarios(body: Record<string, unknown>) {
    const { data, error } = await sb.functions.invoke('admin-usuarios', { body })
    if (error) {
      // el mensaje real viene en el cuerpo de la respuesta
      let msg = error.message
      try { msg = (await (error as any).context.json()).error ?? msg } catch { /* noop */ }
      if (/Failed to send|FunctionsFetchError/i.test(msg)) msg = 'No se pudo contactar al servidor de usuarios (¿está publicada la función admin-usuarios?)'
      throw new Error(msg)
    }
    if (data?.error) throw new Error(data.error)
  }
  return { api, client: sb }
}

function traducir(msg: string) {
  if (msg.includes('turnos_sin_superposicion')) return 'Ya hay un turno en esa cancha y horario'
  if (msg.includes('productos_codigo_barras_key')) return 'Ya existe un producto con ese código de barras'
  if (msg.includes('Invalid login credentials')) return 'Email o contraseña incorrectos'
  return msg
}
