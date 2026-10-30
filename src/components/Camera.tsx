import { lazy, Suspense, type ComponentProps } from 'react'

const Scanner = lazy(() => import('./CameraScanner'))

/** Carga el lector de cámara (zxing) sólo cuando se abre */
export default function Camera(props: ComponentProps<typeof Scanner>) {
  return (
    <Suspense fallback={<div className="fixed inset-0 z-[60] bg-black/90 grid place-items-center text-slate-400">Abriendo cámara…</div>}>
      <Scanner {...props} />
    </Suspense>
  )
}
