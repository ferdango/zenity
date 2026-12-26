import type { CSSProperties } from 'react'
import { cn } from '../lib/cn'
import { ICONOS } from '../lib/iconos'

interface IconProps {
  /** Nombre del ícono (ver MAPA en scripts/iconos.mjs) */
  name: string
  fill?: boolean
  size?: number
  weight?: number
  gradient?: boolean
  className?: string
  /** Si se define, el icono se anuncia a lectores de pantalla */
  label?: string
  style?: CSSProperties
}

/** Ícono de la familia Solar: puntas y esquinas redondeadas, de línea o relleno. Toma el color del texto. */
export function Icon({ name, fill = false, size = 24, weight = 400, gradient, className, label, style }: IconProps) {
  const [linea, relleno] = ICONOS[name] ?? ['']
  // En tamaños chicos el trazo va más grueso para que se distinga bien
  const trazo = weight >= 600 ? 2.2 : size <= 18 ? 2 : 1.75
  return (
    <span
      className={cn('z-icon', gradient && 'z-icon--gradient', className)}
      style={{ width: size, height: size, ...style }}
      data-icono={name}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
    >
      <svg viewBox="0 0 24 24" style={{ '--z-trazo': trazo } as CSSProperties} dangerouslySetInnerHTML={{ __html: (fill && relleno) || linea }} />
    </span>
  )
}
