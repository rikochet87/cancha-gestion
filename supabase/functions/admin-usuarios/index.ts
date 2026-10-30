// Edge Function: administración de usuarios de la app (sólo administradores)
//
// POST { accion: 'crear', email, password, nombre, rol }
// POST { accion: 'actualizar', id, nombre?, rol?, activo?, password? }
//
// Usa la clave service_role (sólo existe en el servidor de Supabase, nunca en la app).
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405)

  const url = Deno.env.get('SUPABASE_URL')!
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  // 1) ¿Quién llama? Debe ser un administrador activo
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: quien, error: errUser } = await admin.auth.getUser(token)
  if (errUser || !quien?.user) return json({ error: 'Sesión inválida' }, 401)
  const { data: perfil } = await admin.from('perfiles').select('rol, activo').eq('id', quien.user.id).single()
  if (!perfil || perfil.rol !== 'admin' || !perfil.activo) return json({ error: 'Sólo un administrador puede gestionar usuarios' }, 403)

  let body: Record<string, unknown>
  try { body = await req.json() } catch { return json({ error: 'Datos inválidos' }, 400) }

  const rol = body.rol === 'admin' ? 'admin' : 'empleado'
  const nombre = String(body.nombre ?? '').trim()
  const password = body.password ? String(body.password) : undefined
  if (password !== undefined && password.length < 6) return json({ error: 'La contraseña debe tener al menos 6 caracteres' }, 400)

  // 2) Crear usuario
  if (body.accion === 'crear') {
    const email = String(body.email ?? '').trim().toLowerCase()
    if (!email || !password) return json({ error: 'Email y contraseña son obligatorios' }, 400)
    const { data, error } = await admin.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { nombre, rol },
    })
    if (error) {
      const msg = /already|registered|exists/i.test(error.message) ? 'Ya existe un usuario con ese email' : error.message
      return json({ error: msg }, 400)
    }
    // el trigger crea el perfil; aseguramos nombre y rol
    await admin.from('perfiles').update({ nombre: nombre || email.split('@')[0], rol }).eq('id', data.user.id)
    return json({ ok: true, id: data.user.id })
  }

  // 3) Actualizar usuario
  if (body.accion === 'actualizar') {
    const id = String(body.id ?? '')
    if (!id) return json({ error: 'Falta el usuario' }, 400)
    const esYoMismo = id === quien.user.id
    if (esYoMismo && (body.rol === 'empleado' || body.activo === false))
      return json({ error: 'No podés quitarte el rol de administrador ni desactivarte a vos mismo' }, 400)

    const cambiosAuth: Record<string, unknown> = {}
    if (password) cambiosAuth.password = password
    if (typeof body.activo === 'boolean') cambiosAuth.ban_duration = body.activo ? 'none' : '876000h'
    if (Object.keys(cambiosAuth).length) {
      const { error } = await admin.auth.admin.updateUserById(id, cambiosAuth)
      if (error) return json({ error: error.message }, 400)
    }

    const cambiosPerfil: Record<string, unknown> = {}
    if (body.nombre !== undefined) cambiosPerfil.nombre = nombre
    if (body.rol !== undefined) cambiosPerfil.rol = rol
    if (typeof body.activo === 'boolean') cambiosPerfil.activo = body.activo
    if (Object.keys(cambiosPerfil).length) {
      const { error } = await admin.from('perfiles').update(cambiosPerfil).eq('id', id)
      if (error) return json({ error: error.message }, 400)
    }
    return json({ ok: true })
  }

  return json({ error: 'Acción desconocida' }, 400)
})
