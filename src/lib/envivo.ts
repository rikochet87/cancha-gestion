import { useEffect, useRef } from 'react'
import { supabase } from './api'

/**
 * Mantiene una pantalla actualizada: vuelve a llamar a `recargar` cuando otro
 * dispositivo cambia alguna de las `tablas` (Supabase Realtime), cuando la app
 * vuelve a primer plano o cuando se recupera la conexión.
 */
export function useEnVivo(tablas: string[], recargar: () => unknown) {
  const ref = useRef(recargar)
  ref.current = recargar
  const clave = tablas.join(',')

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    // Agrupa ráfagas de cambios (ej. una venta toca ventas, items y productos) en una sola recarga
    const disparar = () => {
      clearTimeout(timer)
      timer = setTimeout(() => { Promise.resolve(ref.current()).catch(() => {}) }, 400)
    }
    const alVolver = () => document.visibilityState === 'visible' && disparar()

    document.addEventListener('visibilitychange', alVolver)
    window.addEventListener('online', disparar)

    const canal = supabase?.channel(`envivo-${clave}-${Math.random().toString(36).slice(2)}`)
    if (canal) {
      for (const table of clave.split(',')) {
        canal.on('postgres_changes', { event: '*', schema: 'public', table }, disparar)
      }
      canal.subscribe()
    }

    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', alVolver)
      window.removeEventListener('online', disparar)
      if (canal) supabase?.removeChannel(canal)
    }
  }, [clave])
}
