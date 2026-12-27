import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { ease } from '../lib/motion'
import { HojasFigura } from './Hojas'

interface EmptyStateProps {
  title: string
  description: string
  action?: ReactNode
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <motion.div
      style={{
        display: 'grid',
        justifyItems: 'center',
        gap: 12,
        padding: '48px 24px',
        borderRadius: 'var(--z-radius-2xl)',
        background: 'var(--z-surface)',
        textAlign: 'center',
        color: 'var(--z-on-surface-variant)',
      }}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.5, ease: ease.decelerate } }}
    >
      <HojasFigura falta />
      <p className="t-body-l">{title}</p>
      <p className="t-headline-m" style={{ color: 'var(--z-on-surface)', maxWidth: 300 }}>
        {description}
      </p>
      {action && <div style={{ marginTop: 12 }}>{action}</div>}
    </motion.div>
  )
}
