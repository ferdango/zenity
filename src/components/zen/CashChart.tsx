import { motion } from 'motion/react'
import { type CashPoint, semanasDeCaja } from '../../domain/cashflow'
import { HOY } from '../../config/demo'
import { fmtSolesCorto } from '../../domain/util'
import { MONTHS_SHORT } from '../../lib/format'
import { fadeUp } from '../../lib/motion'
import { Icon } from '../Icon'
import styles from './zen.module.css'

type Estado = 'bien' | 'justo' | 'falta'

const ESTADO: Record<Estado, { texto: string; icon: string }> = {
  bien: { texto: 'Bien', icon: 'check_circle' },
  justo: { texto: 'Ajustado', icon: 'warning' },
  falta: { texto: 'Te falta plata', icon: 'error' },
}

/** «16 dic» o «28 nov al 4 dic»: fechas como se dicen, sin barras ni números de mes. */
const dia = (f: string) => `${Number(f.slice(8, 10))} ${MONTHS_SHORT[Number(f.slice(5, 7)) - 1].toLowerCase()}`
/** «18 al 24 nov» si es el mismo mes; «30 dic al 5 ene» si cambia. */
const rango = (desde: string, hasta: string) => (desde.slice(5, 7) === hasta.slice(5, 7) ? `${Number(desde.slice(8, 10))} al ${dia(hasta)}` : `${dia(desde)} al ${dia(hasta)}`)

/**
 * La caja semana por semana, como un semáforo: una fila por semana con lo mínimo que vas a tener y
 * si alcanza (verde), queda ajustado bajo tu colchón (ámbar) o falta plata (rojo). Sin ejes ni barras:
 * se lee de arriba abajo, en palabras.
 */
export function CashChart({ serie, colchon }: { serie: CashPoint[]; colchon: number }) {
  const semanas = semanasDeCaja(serie)
  const estado = (v: number): Estado => (v < 0 ? 'falta' : v < colchon ? 'justo' : 'bien')

  return (
    <figure className={styles.semaforo} aria-label="Tu caja semana por semana">
      <figcaption className={styles.semaforoTitulo}>
        Lo mínimo que tendrás cada semana
        <span>
          «Bien»: te alcanza. «Ajustado»: alcanza, pero te queda menos de una semana de gastos (<span style={{ whiteSpace: 'nowrap' }}>{fmtSolesCorto(Math.round(colchon))}</span>).
        </span>
      </figcaption>
      <ol className={styles.semaforoLista}>
        {semanas.map((s, i) => {
          const v = s.minimo.base
          const e = estado(v)
          return (
            <motion.li key={s.desde} className={styles.semana} data-estado={e} variants={fadeUp}>
              <span className={styles.semanaFechas}>
                <strong>{i === 0 && s.desde === HOY ? 'Esta semana' : `Semana del ${dia(s.desde)}`}</strong>
                <small>{rango(s.desde, s.hasta)}</small>
              </span>
              <span className={styles.semanaMonto}>
                {v < 0 ? `−${fmtSolesCorto(Math.round(-v))}` : fmtSolesCorto(Math.round(v))}
                <span className={styles.semanaEstado} data-estado={e}>
                  <Icon name={ESTADO[e].icon} size={16} fill />
                  {ESTADO[e].texto}
                </span>
              </span>
            </motion.li>
          )
        })}
      </ol>
    </figure>
  )
}
