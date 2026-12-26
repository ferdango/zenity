import type { CSSProperties } from 'react'
import { PATRON_MARCA } from '../lib/marcaPath'
import styles from './BrandPattern.module.css'

/**
 * Fondo con el patrón de la marca, apenas visible. Va detrás del contenido de una página con
 * `isolation: isolate` (`.z-page`).
 */
export function BrandPattern({ className }: { className?: string }) {
  return <div className={`${styles.patron} ${className ?? ''}`} aria-hidden style={{ '--patron': PATRON_MARCA } as CSSProperties} />
}
