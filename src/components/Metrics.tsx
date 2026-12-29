import { Link } from 'react-router'
import type { CSSProperties } from 'react'
import { cn } from '../lib/cn'
import { formatMoney } from '../lib/format'
import { Amount } from './Amount'
import { Icon } from './Icon'
import styles from './Metrics.module.css'

interface SummaryTileProps {
  kind: 'income' | 'expense' | 'total' | 'tax'
  label: string
  value: number
  /** Respuesta en palabras simples: "Entró en marzo", "Te queda en marzo" */
  caption: string
  to: string
  delta?: number | null
  /** Píldora junto al monto: "Margen 53%" */
  status?: { label: string; icon?: string; negative?: boolean }
  /** Pregunta en lugar del caption («¿Qué es la utilidad bruta?») que abre una explicación */
  help?: { label: string; onClick: () => void }
}

const ICONS = { income: 'trending_up', expense: 'trending_down', total: 'savings', tax: 'account_balance' } as const

/**
 * Tiles principales del Inicio: ingresos, egresos y utilidad (e impuestos SUNAT),
 * al estilo de las tarjetas por categoría: etiqueta, círculo de color y monto grande.
 */
export function SummaryTile({ kind, label, value, caption, to, delta, status, help }: SummaryTileProps) {
  // Con pregunta, la tarjeta es un div y el enlace la cubre por detrás (un botón no puede ir dentro de un enlace)
  const Root = help ? 'div' : Link
  const rootProps = help ? {} : { to }
  return (
    <Root {...(rootProps as { to: string })} className={cn(styles.summary, styles[kind])} data-ripple="">
      {help && <Link to={to} className={styles.summaryCover} aria-label={`${label}: ver estado de resultados`} />}
      <span className={styles.summaryLabel}>{label}</span>
      <span className={styles.summaryIcon} aria-hidden>
        <Icon name={ICONS[kind]} size={22} weight={500} />
      </span>
      <Amount value={value} className={styles.summaryValue} sign={kind === 'total' ? 'always' : 'never'} />
      <span className={styles.summaryFoot}>
        {help ? (
          <button type="button" className={styles.summaryHelp} onClick={help.onClick} aria-haspopup="dialog">
            <Icon name="help" size={16} weight={500} />
            {help.label}
          </button>
        ) : (
          <span className={styles.summaryCaption}>{caption}</span>
        )}
        {delta !== undefined && delta !== null && (
          <span className={styles.delta} data-negative={kind === 'expense' ? delta > 0 : delta < 0}>
            <Icon name={delta >= 0 ? 'arrow_upward' : 'arrow_downward'} size={13} weight={600} />
            {Math.abs(delta)}%
            <span className="visually-hidden">{delta >= 0 ? 'más' : 'menos'}</span>
          </span>
        )}
        {status && (
          <span className={cn(styles.delta, !status.icon && styles.deltaPlain)} data-negative={Boolean(status.negative)}>
            {status.icon && <Icon name={status.icon} size={13} weight={600} />}
            {status.label}
          </span>
        )}
      </span>
    </Root>
  )
}

interface MetricCardProps {
  label: string
  value: number
  caption?: string
  icon?: 'up' | 'down'
  tone?: 'neutral' | 'auto'
  size?: 'md' | 'lg'
  outlined?: boolean
  sign?: 'auto' | 'always' | 'never'
}

/** Tarjetas de métricas (Balance, Ingresos, Egresos) de Movimientos y Conexión. */
export function MetricCard({ label, value, caption, icon, tone = 'neutral', size = 'md', outlined, sign = 'never' }: MetricCardProps) {
  const iconNode = icon && (
    <Icon
      name={icon === 'up' ? 'trending_up' : 'trending_down'}
      size={size === 'lg' ? 36 : 26}
      weight={300}
      className={styles.metricIcon}
      style={{ color: icon === 'up' ? 'var(--z-positive)' : 'var(--z-negative)' }}
    />
  )
  return (
    <div className={cn(styles.metric, size === 'lg' && styles.metricLarge, outlined && styles.metricOutlined)}>
      {size !== 'lg' && iconNode}
      {/* El monto se achica según su largo para no salirse de la tarjeta en pantallas angostas */}
      <div className={styles.metricBody} style={{ '--chars': formatMoney(value, sign).length } as CSSProperties}>
        <span className={styles.metricLabel}>{label}</span>
        <Amount value={value} tone={tone} sign={sign} className={styles.metricValue} />
        {caption && <span className={styles.metricCaption}>{caption}</span>}
      </div>
      {size === 'lg' && iconNode}
    </div>
  )
}
