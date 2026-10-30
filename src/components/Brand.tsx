/** Marca en estilo del flyer: letras blancas de pincel, números en verde neón */
export default function Brand({ nombre, className = '' }: { nombre: string; className?: string }) {
  const partes = (nombre || 'Mi Cancha').split(/(\d+)/)
  return (
    <span className={`brush leading-none text-white [text-shadow:0_2px_0_#000,0_0_18px_rgba(126,245,27,.35)] ${className}`}>
      {partes.map((p, i) => /^\d+$/.test(p) ? <span key={i} className="text-lime-400">{p}</span> : p)}
    </span>
  )
}
