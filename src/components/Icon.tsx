import { type CSSProperties, useId } from 'react'
import { cn } from '../lib/cn'
import { icono } from '../lib/iconos'

interface IconProps {
  /** Nombre del ícono (ver `src/lib/iconos.ts`) */
  name: string
  /** Versión rellena: para lo activo y los avisos */
  fill?: boolean
  size?: number
  /** Grosor, en la misma escala que la tipografía (400 a 700) */
  weight?: number
  gradient?: boolean
  className?: string
  /** Si se define, el icono se anuncia a lectores de pantalla */
  label?: string
  style?: CSSProperties
}

/** Trazo en unidades de la cuadrícula. Los tamaños pequeños llevan un poco más de cuerpo. */
function grosor(size: number, weight: number) {
  const base = size <= 14 ? 2.2 : size <= 18 ? 1.9 : size >= 32 ? 1.5 : 1.7
  return base + ((Math.max(400, weight) - 400) / 300) * 0.9
}

/** Ícono de la marca Zenity. El color sale de `currentColor`. */
export function Icon({ name, fill = false, size = 24, weight = 400, gradient, className, label, style }: IconProps) {
  const id = useId()
  const dibujo = icono(name)
  if (!dibujo && import.meta.env.DEV) console.warn(`Falta el ícono «${name}» en src/lib/iconos.ts`)
  const { cuerpo, detalle, solido, aparte, trazo } = dibujo ?? {}
  const relleno = fill && cuerpo
  const recorte = relleno && (detalle || solido) ? `icono-${id.replace(/[^a-zA-Z0-9_-]/g, '')}` : undefined

  return (
    <span
      className={cn('z-icon', gradient && 'z-icon--gradient', className)}
      style={{ width: size, height: size, ...style }}
      data-icono={name}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
    >
      <svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" strokeWidth={grosor(size, weight)} strokeLinecap="round" strokeLinejoin="round">
        {recorte && (
          <mask id={recorte} maskUnits="userSpaceOnUse" x="-2" y="-2" width="28" height="28">
            <rect x="-2" y="-2" width="28" height="28" fill="#fff" stroke="none" />
            {detalle && <path d={detalle} stroke="#000" />}
            {solido && <path d={solido} fill="#000" stroke="#000" strokeWidth={1} />}
          </mask>
        )}
        {cuerpo && <path d={cuerpo} fill={relleno ? 'currentColor' : 'none'} mask={recorte && `url(#${recorte})`} />}
        {!relleno && detalle && <path d={detalle} />}
        {!relleno && solido && <path d={solido} fill="currentColor" strokeWidth={1} />}
        {aparte && <path d={aparte} fill="currentColor" strokeWidth={1} />}
        {trazo && <path d={trazo} />}
      </svg>
    </span>
  )
}
