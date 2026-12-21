import { motion } from 'motion/react'
import { useRef } from 'react'
import { BusinessButton } from '../components/Business'
import { Button } from '../components/Button'
import { AccountCard } from '../components/Cards'
import { SummaryTile } from '../components/Metrics'
import { TopBar } from '../components/TopBar'
import { LinkRow, Money, Pill, SectionHead } from '../components/zen'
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

/**
 * «Mi dinero»: las cuatro preguntas del dueño, en orden y en palabras simples. ¿Cuánto tengo?
 * ¿Cuánto estoy ganando? ¿Cuánto me deben? ¿Dónde gano y dónde pierdo? Debajo, impuestos, cuentas
 * y el detalle para quien lo quiera.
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

        {/* 1 · ¿Cuánto tengo? */}
        {caja && (
          <motion.section className={styles.section} variants={fadeUp}>
            <SectionHead title="¿Cuánto tengo?" />
            <div className={styles.list}>
              <LinkRow
                tone={justa ? 'warning' : 'positive'}
                to="/caja"
                icon="account_balance_wallet"
                title="En caja hoy"
                sub={justa ? `Justa desde el ${fmtDiaTexto(justa.desde)}` : 'Te alcanza'}
                end={<Money value={caja.saldoInicial} />}
              />
            </div>
          </motion.section>
        )}

        {/* 2 · ¿Cuánto estoy ganando? */}
        {!ledger.empty && (
          <motion.section className={styles.section} variants={fadeUp}>
            <SectionHead title="¿Cuánto estoy ganando?" />
            <div className={styles.list}>
              {cerrado && (
                <LinkRow
                  tone={cerrado.utilidadNeta >= 0 ? 'positive' : 'negative'}
                  to="/resultados"
                  icon="receipt_long"
                  title={cerrado.utilidadNeta >= 0 ? `Ganaste en ${mesCerrado}` : `Perdiste en ${mesCerrado}`}
                  sub={
                    cerrado.margenNeto !== null && cerrado.utilidadNeta >= 0
                      ? `S/ ${Math.round(cerrado.margenNeto * 100)} de cada S/ 100 vendidos`
                      : 'Después de pagar todo'
                  }
                  end={<Money value={Math.abs(cerrado.utilidadNeta)} />}
                />
              )}
            </div>
            <div className={home.tiles} data-tour="summary" role="group" aria-label={`Lo que entró y salió en ${month}`}>
              <SummaryTile kind="income" label="Entró" value={period.ingresos} caption={`En ${month}`} to="/movimientos/ingresos" delta={variation(ledger, periodKey, 'ingresos')} />
              <SummaryTile kind="expense" label="Salió" value={period.egresos} caption={`En ${month}`} to="/movimientos/egresos" delta={variation(ledger, periodKey, 'egresos')} />
            </div>
          </motion.section>
        )}

        {/* 3 · ¿Cuánto me deben? */}
        {a && (
          <motion.section className={styles.section} variants={fadeUp}>
            <SectionHead title="¿Cuánto me deben?" />
            <div className={styles.list}>
              <LinkRow
                tone={vencidas.length ? 'warning' : 'info'}
                to="/cobrar"
                icon="request_quote"
                title="Por cobrar"
                sub={vencidas.length ? `${vencidas.length} ${vencidas.length === 1 ? 'vencida' : 'vencidas'}` : 'Nada vencido'}
                end={<Money value={totalCobranzas(cobranzas)} />}
              />
            </div>
          </motion.section>
        )}

        {/* 4 · ¿Dónde gano y dónde pierdo? */}
        {a && (
          <motion.section className={styles.section} variants={fadeUp}>
            <SectionHead title="¿Dónde gano y dónde pierdo?" />
            <DondeGanasResumen />
          </motion.section>
        )}

        {/* Impuestos del mes */}
        <SunatMes />

        {/* Tus cuentas */}
        <motion.section className={styles.section} variants={fadeUp}>
          <SectionHead title="Tus cuentas" />
          <div className={styles.list}>
            <LinkRow tone="info" to="/conexiones" icon="link" title="Cuentas y conexiones" sub="Bancos, Yape, Plin, POS y archivos" end={<Pill tone="neutral">{connections.length}</Pill>} />
          </div>
          {!ledger.empty && <Cuentas />}
        </motion.section>

        {/* Más detalle */}
        {!ledger.empty && (
          <motion.section className={styles.section} variants={fadeUp}>
            <SectionHead title="Más detalle" />
            <div className={styles.list}>
              <LinkRow tone="info" to="/movimientos/todo" icon="list" title="Todos tus movimientos" sub="Lo que entró y salió, por día y cuenta" />
              <LinkRow tone="violet" to="/personal" icon="person" title="Gasto personal" sub="Lo que sacaste del negocio para ti" />
            </div>
          </motion.section>
        )}
      </motion.div>
    </div>
  )
}
