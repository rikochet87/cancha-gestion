import { useEffect, useRef } from 'react'

/**
 * Detecta lecturas de pistolas USB/Bluetooth (modo teclado).
 * El lector "tipea" muy rápido y termina con Enter: se distingue de una persona
 * por el tiempo entre teclas. Funciona aunque ningún input tenga el foco.
 * Si el foco está en un input marcado con data-scanner="ignore" no interviene.
 */
export function useBarcodeScanner(onScan: (code: string) => void, enabled = true) {
  const cb = useRef(onScan)
  cb.current = onScan

  useEffect(() => {
    if (!enabled) return
    let buffer = ''
    let last = 0

    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const enInput = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      if (enInput && target?.dataset.scanner !== 'capture') return

      const now = performance.now()
      if (now - last > 60) buffer = '' // demasiado lento: es una persona
      last = now

      if (e.key === 'Enter') {
        if (buffer.length >= 4) {
          e.preventDefault()
          cb.current(buffer)
        }
        buffer = ''
        return
      }
      if (e.key.length === 1) buffer += e.key
    }
    window.addEventListener('keydown', handler, true)
    return () => window.removeEventListener('keydown', handler, true)
  }, [enabled])
}

/** Sonido corto + vibración para confirmar una lectura */
export function beep(ok = true) {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext
    const ctx = new Ctx()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = ok ? 1400 : 300
    g.gain.value = 0.08
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + (ok ? 0.08 : 0.25))
    o.onended = () => ctx.close()
  } catch { /* noop */ }
  try { navigator.vibrate?.(ok ? 40 : [80, 40, 80]) } catch { /* noop */ }
}
