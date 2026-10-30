import { useEffect, useRef, useState } from 'react'
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser'
import { BarcodeFormat, DecodeHintType } from '@zxing/library'

interface Props {
  onDetect: (code: string) => void
  onClose: () => void
  /** Seguir escaneando después de cada lectura (útil para ingreso de mercadería) */
  continuo?: boolean
}

const FORMATOS = [
  BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E,
  BarcodeFormat.CODE_128, BarcodeFormat.CODE_39, BarcodeFormat.ITF, BarcodeFormat.QR_CODE,
]

export default function CameraScanner({ onDetect, onClose, continuo = false }: Props) {
  const video = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [ultimo, setUltimo] = useState<string | null>(null)
  const detect = useRef(onDetect)
  detect.current = onDetect

  useEffect(() => {
    let controls: IScannerControls | undefined
    let cancel = false
    let lastCode = ''
    let lastTime = 0
    const hints = new Map()
    hints.set(DecodeHintType.POSSIBLE_FORMATS, FORMATOS)
    hints.set(DecodeHintType.TRY_HARDER, true)
    const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 120 })

    reader
      .decodeFromConstraints(
        { video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } },
        video.current!,
        (result) => {
          if (!result || cancel) return
          const code = result.getText()
          const now = Date.now()
          if (code === lastCode && now - lastTime < 2000) return // evita lecturas repetidas
          lastCode = code
          lastTime = now
          setUltimo(code)
          detect.current(code)
          if (!continuo) { cancel = true; controls?.stop(); onClose() }
        },
      )
      .then((c) => { controls = c; if (cancel) c.stop() })
      .catch((e) => {
        setError(e?.name === 'NotAllowedError'
          ? 'Permiso de cámara denegado. Habilitalo en la configuración del navegador.'
          : 'No se pudo abrir la cámara. ' + (location.protocol !== 'https:' && location.hostname !== 'localhost' ? 'La cámara requiere HTTPS.' : ''))
      })

    return () => { cancel = true; controls?.stop() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="fixed inset-0 z-[60] bg-black/90 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-semibold">Escanear código</h3>
          <button onClick={onClose} className="btn-ghost">Cerrar</button>
        </div>
        <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-[4/3]">
          <video ref={video} className="w-full h-full object-cover" muted playsInline />
          <div className="absolute inset-x-8 top-1/2 -translate-y-1/2 h-28 border-2 border-lime-400 rounded-xl shadow-[0_0_0_9999px_rgba(0,0,0,.35)]" />
          <div className="absolute inset-x-10 top-1/2 h-0.5 bg-rose-500/80 animate-pulse" />
        </div>
        {error ? (
          <p className="mt-3 text-rose-300 text-sm">{error}</p>
        ) : (
          <p className="mt-3 text-slate-400 text-sm text-center">
            Centrá el código de barras dentro del recuadro
            {ultimo && <><br /><span className="text-lime-300">Último: {ultimo}</span></>}
          </p>
        )}
      </div>
    </div>
  )
}
