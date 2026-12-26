import { motion } from 'motion/react'
import { useRef } from 'react'
import { Link } from 'react-router'
import { BusinessButton } from '../components/Business'
import { Button } from '../components/Button'
import { AccountCard } from '../components/Cards'
import { Icon } from '../components/Icon'
import { SummaryTile } from '../components/Metrics'
import { TopBar } from '../components/TopBar'
import { LinkRow, Money, SectionHead } from '../components/zen'
import { DondeGanasResumen } from '../components/zen/Consejos'
import { SunatMes } from '../components/zen/SunatMes'
import styles from '../components/zen/zen.module.css'
import { businessName } from '../data/businesses'
import { getPeriod, periodLabel, variation } from '../data/selectors'
import { totalCobranzas } from '../domain/collections'
import { semanasDeCaja } from '../domain/cashflow'
import { fmtDiaTexto } from '../domain/util'
import { MONTHS } from '../lib/format'
import { ease, fadeUp, staggerContainer } from '../lib/motion'
import { useApp } from '../state/context'
import { useCaja, useCobranzas, useResultados, useZen } from '../state/useZen'
import home from './Home.module.css'

/** Carrusel de cuentas y canales de venta del negocio. */
function Cuentas() {
  const { connections } = useApp()
  const ref = useRef<HTMLDivElement>(null)
  return (
    <div className={home.carouselWrap}>
      <motion.div
        ref={ref}
        className={`${home.carousel} no-scrollbar`}
        variants={staggerContainer(0.07, 0.15)}
        initial="hidden"
        animate="show"
        aria-label="Tus cuentas"
      >
        {connections.map((c) => (
          <motion.div
            key={c.id}
            variants={{
              hidden: { opacity: 0, x: 40, scale: 0.95 },
              show: { opacity: 1, x: 0, scale: 1, transition: { duration: 0.6, ease: ease.decelerate } },
            }}
            style={{ scrollSnapAlign: 'start', flexShrink: 0 }}
          >
            <AccountCard connection={c} />
          </motion.div>
        ))}
      </motion.div>
    </div>
  )
}

/** Una respuesta en un bloque de color: noche = tengo, verde = gané, rojo = perdí, champán = me deben. */
function Ficha({ color, to, titulo, monto, nota, ancha }: { color: 'noche' | 'verde' | 'rojo' | 'champan'; to: string; titulo: string; monto: number; nota: string; ancha?: boolean }) {
  return (
    <Link to={to} className={styles.ficha} data-color={color} data-ancha={ancha || undefined} data-ripple="">
      <span className={styles.fichaCabeza}>
        {titulo}
        {ancha && <Icon name="chevron_right" size={20} />}
      </span>
      <span className={styles.fichaCuerpo}>
        <Money value={monto} className={styles.fichaMonto} />
        <span className={styles.fichaNota}>{nota}</span>
      </span>
    </Link>
  )
}

/**
 * «Mi dinero»: las preguntas del dueño, en orden y en palabras simples. Cuánto tengo, cuánto gané,
 * cuánto me deben (tablero de color) y dónde gano o pierdo. Debajo, impuestos y cuentas.
 */
export function Negocio() {
  const { business, ledger, periodKey, connections } = useApp()
  const { a } = useZen()
  const caja = useCaja(60)
  const cobranzas = useCobranzas()
  const resultados = useResultados()
  const period = getPeriod(ledger, periodKey)
  const month = periodLabel(period).toLowerCase()
  // La ganancia de un mes cerrado: el mes en curso todavía no tiene todos sus pagos
  const cerrado = [...resultados].reverse().find((e) => !e.enCurso && e.ventas.total > 0) ?? null
  const mesCerrado = cerrado ? MONTHS[Number(cerrado.mes.slice(5, 7)) - 1].toLowerCase() : month
  const vencidas = cobranzas.filter((c) => c.diasVencidos > 0)
  // Lo mismo que dice el semáforo de Caja: la primera semana en que queda justa
  const justa = caja ? semanasDeCaja(caja.serie).find((s) => s.minimo.base < caja.colchon) : undefined

  return (
    <div className="z-page">
      <TopBar title="Mi dinero" subtitle={businessName(business)} hideBack end={<BusinessButton />} />
      <motion.div className={`z-container ${styles.page}`} variants={staggerContainer(0.05)} initial="hidden" animate="show">
        {ledger.empty && (
          <motion.section className={styles.section} variants={fadeUp}>
            <SectionHead title="Conecta tu primera cuenta" />
            <Button size="lg" icon="add" to="/conexiones/nueva">
              Conectar la primera cuenta
            </Button>
          </motion.section>
        )}

        {/* Cuánto tengo, cuánto gané y cuánto me deben: un bloque de color por respuesta */}
        {!ledger.empty && (
          <motion.div className={styles.tablero} variants={fadeUp}>
            {caja && (
              <Ficha
                ancha
                color="noche"
                to="/caja"
                titulo="Tengo en caja"
                monto={caja.saldoInicial}
                nota={justa ? `Alcanza, pero queda justa desde el ${fmtDiaTexto(justa.desde)}` : 'Te alcanza para los próximos 60 días'}
              />
            )}
            {cerrado && (
              <Ficha
                color={cerrado.utilidadNeta >= 0 ? 'verde' : 'rojo'}
                to="/resultados"
                titulo={cerrado.utilidadNeta >= 0 ? `Gané en ${mesCerrado}` : `Perdí en ${mesCerrado}`}
                monto={Math.abs(cerrado.utilidadNeta)}
                nota={
                  cerrado.margenNeto !== null && cerrado.utilidadNeta >= 0
                    ? `S/ ${Math.round(cerrado.margenNeto * 100)} de cada S/ 100`
                    : 'Después de pagar todo'
                }
              />
            )}
            {a && (
              <Ficha
                color="champan"
                to="/cobrar"
                titulo="Me deben"
                monto={totalCobranzas(cobranzas)}
                nota={vencidas.length ? `${vencidas.length} ${vencidas.length === 1 ? 'factura vencida' : 'facturas vencidas'}` : 'Nada vencido'}
              />
            )}
          </motion.div>
        )}

        {/* Lo que entró y salió en el mes */}
        {!ledger.empty && (
          <motion.section className={styles.section} variants={fadeUp}>
            <SectionHead
              title={`En ${month}`}
              action={
                <Button size="sm" variant="text" to="/movimientos/todo">
                  Ver movimientos
                </Button>
              }
            />
            <div className={home.tiles} data-tour="summary" role="group" aria-label={`Lo que entró y salió en ${month}`}>
              <SummaryTile kind="income" label="Entró" value={period.ingresos} caption="vs. mes anterior" to="/movimientos/ingresos" delta={variation(ledger, periodKey, 'ingresos')} />
              <SummaryTile kind="expense" label="Salió" value={period.egresos} caption="vs. mes anterior" to="/movimientos/egresos" delta={variation(ledger, periodKey, 'egresos')} />
            </div>
          </motion.section>
        )}

        {/* ¿Dónde gano y dónde pierdo? */}
        {a && (
          <motion.section className={styles.section} variants={fadeUp}>
            <SectionHead title="¿Dónde gano y dónde pierdo?" />
            <DondeGanasResumen />
          </motion.section>
        )}

        {/* Impuestos del mes */}
        <SunatMes />

        {/* Tus cuentas */}
        {!ledger.empty && (
          <motion.section className={styles.section} variants={fadeUp}>
            <SectionHead
              title="Tus cuentas"
              action={
                <Button size="sm" variant="text" to="/conexiones">
                  Ver las {connections.length}
                </Button>
              }
            />
            <Cuentas />
          </motion.section>
        )}

        {!ledger.empty && a && (
          <motion.div className={styles.list} variants={fadeUp}>
            <LinkRow tone="violet" to="/personal" icon="person" title="Gasto personal" sub="Lo que sacaste del negocio para ti" />
          </motion.div>
        )}
      </motion.div>
    </div>
  )
}
