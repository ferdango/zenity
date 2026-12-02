import { motion } from 'motion/react'
import { Link } from 'react-router'
import { ease } from '../../lib/motion'
import { BottomSheet } from '../BottomSheet'
import { Icon } from '../Icon'
import { Money } from './index'
import styles from './UtilidadBruta.module.css'

interface Props {
  open: boolean
  onClose: () => void
  /** «noviembre» */
  mes: string
  ventas: number
  costo: number
  utilidadBruta: number
}

const NO_RESTA = [
  { icon: 'storefront', texto: 'Alquiler' },
  { icon: 'groups', texto: 'Sueldos' },
  { icon: 'bolt', texto: 'Luz, agua, internet' },
  { icon: 'account_balance', texto: 'Impuestos' },
] as const

/**
 * «¿Qué es la utilidad bruta?»: un ejemplo de una sola venta y la barra del mes del negocio
 * (ventas = costo de la mercadería + utilidad bruta), y lo que todavía falta restar.
 */
export function UtilidadBrutaSheet({ open, onClose, mes, ventas, costo, utilidadBruta }: Props) {
  const pctCosto = ventas > 0 ? Math.min(100, Math.max(0, (costo / ventas) * 100)) : 0
  const margen = ventas > 0 ? Math.round((utilidadBruta / ventas) * 100) : 0

  return (
    <BottomSheet open={open} onClose={onClose} title="¿Qué es la utilidad bruta?">
      <div className={styles.body}>
        <p className={styles.lead}>
          Es lo que te queda de lo que vendes <strong>después de pagar la mercadería</strong> que vendiste.
        </p>

        {/* Ejemplo de una sola venta */}
        <div className={styles.ejemplo} aria-label="Ejemplo: vendes un martillo a S/ 10 que te costó S/ 6; te quedan S/ 4">
          <div className={styles.paso}>
            <span className={`${styles.circulo} ${styles.venta}`}>
              <Icon name="sell" size={22} />
            </span>
            <span className={styles.pasoMonto}>S/ 10</span>
            <span className={styles.pasoTexto}>Vendes un martillo</span>
          </div>
          <span className={styles.signo} aria-hidden>
            −
          </span>
          <div className={styles.paso}>
            <span className={`${styles.circulo} ${styles.costo}`}>
              <Icon name="inventory_2" size={22} />
            </span>
            <span className={styles.pasoMonto}>S/ 6</span>
            <span className={styles.pasoTexto}>Te costó</span>
          </div>
          <span className={styles.signo} aria-hidden>
            =
          </span>
          <div className={styles.paso}>
            <span className={`${styles.circulo} ${styles.bruta}`}>
              <Icon name="savings" size={22} />
            </span>
            <span className={styles.pasoMonto}>S/ 4</span>
            <span className={styles.pasoTexto}>Utilidad bruta</span>
          </div>
        </div>

        {/* El mes del negocio, en una barra */}
        <section className={styles.mes} aria-label={`Tus ventas de ${mes}`}>
          <h3 className={styles.mesTitulo}>Tus ventas de {mes}</h3>
          <div className={styles.barra} role="img" aria-label={`De cada S/ 100 que vendes, S/ ${100 - margen} se van en mercadería y te quedan S/ ${margen}`}>
            <motion.span
              className={styles.barraCosto}
              initial={{ width: 0 }}
              animate={{ width: `${pctCosto}%` }}
              transition={{ duration: 0.8, ease: ease.emphasized, delay: 0.15 }}
            />
            <motion.span
              className={styles.barraBruta}
              initial={{ width: 0 }}
              animate={{ width: `${100 - pctCosto}%` }}
              transition={{ duration: 0.8, ease: ease.emphasized, delay: 0.35 }}
            />
          </div>
          <dl className={styles.leyenda}>
            <div>
              <dt>
                <span className={styles.punto} data-tono="venta" />
                Vendiste
              </dt>
              <dd>
                <Money value={ventas} />
              </dd>
            </div>
            <div>
              <dt>
                <span className={styles.punto} data-tono="costo" />
                Costo de la mercadería
              </dt>
              <dd>
                <Money value={-costo} />
              </dd>
            </div>
            <div className={styles.total}>
              <dt>
                <span className={styles.punto} data-tono="bruta" />
                Utilidad bruta
              </dt>
              <dd>
                <Money value={utilidadBruta} />
              </dd>
            </div>
          </dl>
          <p className={styles.nota}>
            De cada <strong>S/ 100</strong> que vendes, te quedan <strong>S/ {margen}</strong> para cubrir tus otros gastos.
          </p>
        </section>

        {/* Lo que todavía falta restar */}
        <section>
          <h3 className={styles.mesTitulo}>Todavía no resta</h3>
          <ul className={styles.chips}>
            {NO_RESTA.map((g) => (
              <li key={g.texto}>
                <Icon name={g.icon} size={16} />
                {g.texto}
              </li>
            ))}
          </ul>
          <p className={styles.nota}>
            Cuando restas esos gastos, lo que queda es tu <strong>utilidad neta</strong>: lo que de verdad ganaste.
          </p>
        </section>

        <Link to="/resultados" className={styles.cta} onClick={onClose} data-ripple="">
          Ver mi estado de resultados
          <Icon name="arrow_forward" size={18} />
        </Link>
      </div>
    </BottomSheet>
  )
}
