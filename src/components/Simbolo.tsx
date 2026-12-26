import { motion, useReducedMotion } from 'motion/react'
import { HOJA_ABAJO, HOJA_ARRIBA, LOGO_NOMBRE, LOGO_NOMBRE_X, LOGO_VIEWBOX } from '../lib/marcaPath'

interface SimboloProps {
  size?: number
  /** "thinking": las dos hojas se separan y vuelven a encajar mientras Zenity responde */
  state?: 'idle' | 'thinking'
  /** Al aparecer, las hojas entran desde los lados y encajan */
  animateIn?: boolean
  className?: string
  title?: string
}

/** Símbolo de Zenity: dos hojas iguales que encajan en una Z. El color sale de `--z-mark`. */
export function Simbolo({ size = 24, state = 'idle', animateIn = false, className, title }: SimboloProps) {
  const reduceMotion = useReducedMotion()
  const thinking = state === 'thinking' && !reduceMotion
  const entra = animateIn && !reduceMotion

  const hoja = (lado: 1 | -1) => ({
    initial: entra ? { x: lado * 34, opacity: 0 } : false,
    animate: thinking ? { x: [0, lado * 13, 0], opacity: 1 } : { x: 0, opacity: 1 },
    transition: thinking
      ? { duration: 1.6, repeat: Infinity, ease: 'easeInOut' as const }
      : { duration: 0.8, ease: [0.2, 0, 0, 1] as const, delay: entra ? 0.1 : 0 },
  })

  return (
    <svg
      viewBox="-6 -7 104 104"
      width={size}
      height={size}
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      fill="var(--z-mark)"
      style={{ overflow: 'visible', flexShrink: 0 }}
    >
      <motion.path d={HOJA_ARRIBA} {...hoja(-1)} />
      <motion.path d={HOJA_ABAJO} {...hoja(1)} />
    </svg>
  )
}

/** Logo completo. `height` es la altura del símbolo; la «y» baja un poco más. */
export function Logo({ height = 24, className }: { height?: number; className?: string }) {
  const [, , w, h] = LOGO_VIEWBOX.split(' ').map(Number)
  const k = height / 90
  return (
    <svg viewBox={LOGO_VIEWBOX} width={w * k} height={h * k} className={className} role="img" aria-label="Zenity" style={{ flexShrink: 0 }}>
      <path d={HOJA_ARRIBA} fill="var(--z-mark)" />
      <path d={HOJA_ABAJO} fill="var(--z-mark)" />
      <path d={LOGO_NOMBRE} transform={`translate(${LOGO_NOMBRE_X} 0)`} fill="currentColor" />
    </svg>
  )
}
