import { motion, useReducedMotion } from 'motion/react'
import { HOJA_ABAJO, HOJA_ABAJO_SUAVE, HOJA_ARRIBA, HOJA_ARRIBA_SUAVE, HOJA_BORDE, LOGO_NOMBRE, LOGO_NOMBRE_X, LOGO_VIEWBOX } from '../lib/marcaPath'

interface SimboloProps {
  size?: number
  /** "thinking": las dos hojas se separan y vuelven a encajar mientras Zenity responde */
  state?: 'idle' | 'thinking'
  /** Al aparecer, las hojas entran desde los lados y encajan */
  animateIn?: boolean
  className?: string
  title?: string
}

/**
 * La Z de Zenity como ícono dentro de la app: dos hojas que encajan, con esquinas suaves como el resto
 * de los íconos. El logo y la bienvenida conservan el trazo original. El color sale de `--z-mark`.
 */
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
      stroke="var(--z-mark)"
      strokeWidth={HOJA_BORDE}
      strokeLinejoin="round"
      style={{ overflow: 'visible', flexShrink: 0 }}
    >
      <motion.path d={HOJA_ARRIBA_SUAVE} {...hoja(-1)} />
      <motion.path d={HOJA_ABAJO_SUAVE} {...hoja(1)} />
    </svg>
  )
}

/**
 * Símbolo de la bienvenida, en grande. Cuenta el lema «Todo cuadra.»: cada hoja se dibuja desde su lado
 * recto, las dos se deslizan hasta encajar y, cada pocos segundos, se abren y vuelven a cuadrar.
 * Con «reducir movimiento» activado queda quieto.
 */
export function SimboloBienvenida({ size = 224, className }: { size?: number; className?: string }) {
  const quieto = useReducedMotion()

  // lado −1: la hoja de arriba, anclada a la izquierda; lado 1: la de abajo, anclada a la derecha
  const hoja = (d: string, lado: 1 | -1) => (
    <motion.g
      initial={quieto ? false : { x: lado * 30 }}
      animate={{ x: 0 }}
      transition={{ type: 'spring', stiffness: 170, damping: 17, delay: 0.75 }}
    >
      <motion.g
        initial={quieto ? false : { scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 0.7, ease: [0.2, 0, 0, 1], delay: lado === -1 ? 0.1 : 0.22 }}
        style={{ originX: lado === -1 ? 0 : 1, originY: 0.5 }}
      >
        <motion.path
          d={d}
          animate={quieto ? undefined : { x: [0, lado * 20, lado * 20, 0, 0], y: [0, lado * 5, lado * 5, lado * -1, 0] }}
          transition={{ duration: 2.6, times: [0, 0.36, 0.5, 0.86, 1], ease: 'easeInOut', delay: 2.8, repeat: Infinity, repeatDelay: 2.2 }}
        />
      </motion.g>
    </motion.g>
  )

  return (
    <svg viewBox="-6 -7 104 104" width={size} height={size} className={className} role="img" aria-label="Zenity" fill="var(--z-mark)" style={{ overflow: 'visible', flexShrink: 0 }}>
      {hoja(HOJA_ARRIBA, -1)}
      {hoja(HOJA_ABAJO, 1)}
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
