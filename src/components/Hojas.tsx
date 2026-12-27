import { motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import { HOJA_ABAJO_SUAVE, HOJA_ARRIBA_SUAVE, HOJA_BORDE } from '../lib/marcaPath'
import styles from './Hojas.module.css'

interface Dato {
  label: string
  monto: ReactNode
}

/**
 * Las dos hojas de Zenity con datos: arriba lo que dice el comprobante, abajo lo que pasó en el banco.
 * Entran desde sus lados y encajan. Solo para comparar dos montos que deben cuadrar.
 */
export function HojasMonto({ arriba, abajo }: { arriba: Dato; abajo: Dato }) {
  const quieto = useReducedMotion()
  const entra = (lado: 1 | -1) => ({
    initial: quieto ? false : { x: lado * 28, opacity: 0 },
    animate: { x: 0, opacity: 1 },
    transition: { type: 'spring' as const, stiffness: 190, damping: 22, delay: 0.12 },
  })
  return (
    <div className={styles.hojas}>
      <motion.p className={styles.arriba} {...entra(-1)}>
        <span>{arriba.label}</span>
        <strong>{arriba.monto}</strong>
      </motion.p>
      <motion.p className={styles.abajo} {...entra(1)}>
        <span>{abajo.label}</span>
        <strong>{abajo.monto}</strong>
      </motion.p>
    </div>
  )
}

/** Las dos hojas como figura: juntas cuando todo cuadra; con la de abajo punteada cuando faltan datos. */
export function HojasFigura({ size = 88, falta = false }: { size?: number; falta?: boolean }) {
  const quieto = useReducedMotion()
  const hoja = (lado: 1 | -1) => ({
    initial: quieto ? false : { x: lado * 30, opacity: 0 },
    animate: { x: 0, opacity: 1 },
    transition: { type: 'spring' as const, stiffness: 170, damping: 17, delay: 0.15 },
    strokeLinejoin: 'round' as const,
  })
  return (
    <svg viewBox="-2 -2 96 94" width={size} height={size} aria-hidden style={{ overflow: 'visible', flexShrink: 0 }}>
      <motion.path d={HOJA_ARRIBA_SUAVE} fill="var(--z-chip-night)" stroke="var(--z-chip-night)" strokeWidth={HOJA_BORDE} {...hoja(-1)} />
      {falta ? (
        <motion.path d={HOJA_ABAJO_SUAVE} fill="none" stroke="var(--z-on-surface-low)" strokeWidth={2} strokeDasharray="5 5" {...hoja(1)} />
      ) : (
        <motion.path d={HOJA_ABAJO_SUAVE} fill="var(--z-chip-gold)" stroke="var(--z-chip-gold)" strokeWidth={HOJA_BORDE} {...hoja(1)} />
      )}
    </svg>
  )
}
