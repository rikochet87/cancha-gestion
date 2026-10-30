import { useState } from 'react'
import { esIOS, useInstall } from '../lib/install'
import { Modal } from './ui'

const DESCARGA = 'M12 3v12m0 0l-4-4m4 4l4-4M5 21h14'

/** Botón "Instalar app": diálogo nativo en Chrome/Edge/Android, instrucciones en iPhone y otros navegadores */
export default function InstallButton({ variant = 'full', className = '' }: { variant?: 'full' | 'compact'; className?: string }) {
  const { instalada, nativo, instalar } = useInstall()
  const [ayuda, setAyuda] = useState(false)
  if (instalada) return null

  const click = async () => {
    if (nativo) await instalar()
    else setAyuda(true)
  }

  const icono = (
    <svg viewBox="0 0 24 24" className={variant === 'compact' ? 'w-4 h-4' : 'w-5 h-5'} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d={DESCARGA} /></svg>
  )

  return (
    <>
      {variant === 'compact' ? (
        <button type="button" onClick={click} className={`flex items-center gap-1.5 rounded-full bg-lime-400 text-black text-xs font-bold uppercase tracking-wide px-3 py-1.5 shadow-[0_0_16px_-4px_rgba(126,245,27,.8)] ${className}`}>
          {icono} Instalar
        </button>
      ) : (
        <button type="button" onClick={click} className={`btn-primary w-full py-3 flex items-center justify-center gap-2 ${className}`}>
          {icono} Instalar app
        </button>
      )}

      <Modal open={ayuda} onClose={() => setAyuda(false)} title="Instalar la app">
        {esIOS() ? (
          <ol className="space-y-3 text-sm text-slate-300 list-decimal pl-5">
            <li>Abrí esta página en <b className="text-white">Safari</b>.</li>
            <li>Tocá el botón <b className="text-white">Compartir</b> <span className="inline-block align-middle text-lime-300">⬆︎</span> de la barra inferior.</li>
            <li>Elegí <b className="text-white">“Agregar a pantalla de inicio”</b>.</li>
            <li>Confirmá con <b className="text-white">Agregar</b>. ¡Listo, la vas a ver junto a tus apps!</li>
          </ol>
        ) : (
          <ol className="space-y-3 text-sm text-slate-300 list-decimal pl-5">
            <li>Abrí esta página en <b className="text-white">Chrome</b> o <b className="text-white">Edge</b>.</li>
            <li>Abrí el menú <b className="text-white">⋮</b> del navegador.</li>
            <li>Elegí <b className="text-white">“Instalar app”</b> o <b className="text-white">“Agregar a pantalla principal”</b>.</li>
          </ol>
        )}
        <button type="button" onClick={() => setAyuda(false)} className="btn-secondary w-full mt-5">Entendido</button>
      </Modal>
    </>
  )
}
