import { motion } from 'motion/react'
import { useRef, useState } from 'react'
import { BusinessButton } from '../components/Business'
import { Button } from '../components/Button'
import { AccountCard } from '../components/Cards'
import { SummaryTile } from '../components/Metrics'
import { TopBar } from '../components/TopBar'
import { LinkRow, Money, Pill, SectionHead } from '../components/zen'
import { DondeGanasResumen } from '../components/zen/Consejos'
import { SunatMes } from '../components/zen/SunatMes'
import { UtilidadBrutaSheet } from '../components/zen/UtilidadBrutaSheet'
import styles from '../components/zen/zen.module.css'
import { HOY } from '../config/demo'
import { businessName } from '../data/businesses'
import { getPeriod, periodLabel, variation } from '../data/selectors'
import { totalCobranzas } from '../domain/collections'
import { fmtDiaMes } from '../domain/util'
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
 * «Mi negocio»: los números del negocio en un solo lugar. Cómo te va en el mes, dónde ganas y dónde
 * pierdes, tu plata (caja, cobros y cuentas) y los reportes.
 */
export function Negocio() {
  const { business, ledger, periodKey, connections } = useApp()
  const { a } = useZen()
  const caja = useCaja(60)
  const cobranzas = useCobranzas()
  const resultados = useResultados()
  const [ayudaBruta, setAyudaBruta] = useState(false)
  const period = getPeriod(ledger, periodKey)
  const month = periodLabel(period).toLowerCase()
  const utilidadMes = resultados.find((e) => e.enCurso) ?? [...resultados].reverse().find((e) => !e.enCurso) ?? null
  const vencidas = cobranzas.filter((c) => c.diasVencidos > 0)
  const mesUtilidad = utilidadMes ? MONTHS[Number(utilidadMes.mes.slice(5, 7)) - 1].toLowerCase() : month

  return (
    <div className="z-page">
      <TopBar title="Mi negocio" subtitle={businessName(business)} hideBack end={<BusinessButton />} />
      <motion.div className={`z-container ${styles.page}`} variants={staggerContainer(0.05)} initial="hidden" animate="show">
        {/* 1 · Cómo te va: cuánto entró, cuánto salió y cuánto queda */}
        {!ledger.empty && (
          <motion.section className={styles.section} variants={fadeUp}>
            <SectionHead title={`Cómo te va en ${month}`} />
            <div className={home.tiles} data-tour="summary" role="group" aria-label={`${businessName(business)} de un vistazo`}>
              <SummaryTile kind="income" label="Ingresos" value={period.ingresos} caption={`Entró en ${month}`} to="/movimientos/ingresos" delta={variation(ledger, periodKey, 'ingresos')} />
              <SummaryTile kind="expense" label="Egresos" value={period.egresos} caption={`Salió en ${month}`} to="/movimientos/egresos" delta={variation(ledger, periodKey, 'egresos')} />
              <div className={home.tileWide}>
                {utilidadMes ? (
                  <>
                    <SummaryTile
                      kind="total"
                      label={utilidadMes.enCurso ? `Utilidad bruta del mes · al ${fmtDiaMes(HOY)}` : `Utilidad bruta de ${mesUtilidad}`}
                      value={utilidadMes.utilidadBruta}
                      caption="Ventas menos el costo de la mercadería vendida"
                      help={{ label: '¿Qué es la utilidad bruta?', onClick: () => setAyudaBruta(true) }}
                      to="/resultados"
                      status={utilidadMes.margenBruto === null ? undefined : { label: `Margen bruto ${Math.round(utilidadMes.margenBruto * 100)}%`, negative: utilidadMes.utilidadBruta < 0 }}
                    />
                    <UtilidadBrutaSheet
                      open={ayudaBruta}
                      onClose={() => setAyudaBruta(false)}
                      mes={mesUtilidad}
                      ventas={utilidadMes.ventas.total}
                      costo={utilidadMes.costoVentas}
                      utilidadBruta={utilidadMes.utilidadBruta}
                    />
                  </>
                ) : (
                  <SummaryTile kind="total" label="Flujo del mes" value={Math.round((period.ingresos - period.egresos) * 100) / 100} caption={`Entró menos salió en ${month}`} to="/movimientos/todo" />
                )}
              </div>
            </div>
          </motion.section>
        )}

        {/* 2 · Dónde ganas y dónde pierdes */}
        {a && (
          <motion.section className={styles.section} variants={fadeUp}>
            <SectionHead title="Dónde ganas y dónde pierdes" hint="Últimos 90 días" />
            <DondeGanasResumen />
          </motion.section>
        )}

        {/* 3 · Tu plata */}
        <motion.section className={styles.section} variants={fadeUp}>
          <SectionHead title="Tu plata" />
          <div className={styles.list}>
            {caja && (
              <LinkRow
                tone={caja.alerta ? 'warning' : 'positive'}
                to="/caja"
                icon="monitoring"
                title="Caja"
                sub={caja.alerta ? `Baja de tu colchón el ${fmtDiaMes(caja.alerta.fecha)}` : 'Sana los próximos 60 días'}
                end={<Money value={caja.saldoInicial} />}
              />
            )}
            {a && (
              <LinkRow
                tone={vencidas.length ? 'warning' : 'info'}
                to="/cobrar"
                icon="payments"
                title="Cobros"
                sub={vencidas.length ? `${vencidas.length} vencido${vencidas.length === 1 ? '' : 's'}` : 'Nada vencido'}
                end={<Money value={totalCobranzas(cobranzas)} />}
              />
            )}
            <LinkRow tone="info" to="/conexiones" icon="link" title="Cuentas y conexiones" sub="Bancos, Yape, Plin, POS y archivos" end={<Pill tone="neutral">{connections.length}</Pill>} />
          </div>
          {!ledger.empty && <Cuentas />}
          {ledger.empty && (
            <Button size="lg" icon="add" to="/conexiones/nueva">
              Conectar la primera cuenta
            </Button>
          )}
        </motion.section>

        <SunatMes />

        {/* 4 · Reportes */}
        <motion.section className={styles.section} variants={fadeUp}>
          <SectionHead title="Reportes" />
          <div className={styles.list}>
            <LinkRow tone="positive" to="/resultados" icon="receipt_long" title="Estado de resultados" sub="Cuánto ganas de verdad, mes a mes" />
            <LinkRow tone="positive" to="/movimientos/ingresos" icon="trending_up" title="Ingresos" sub="Lo que entró, por periodo y cuenta" />
            <LinkRow tone="negative" to="/movimientos/egresos" icon="trending_down" title="Egresos" sub="Lo que salió, por periodo y cuenta" />
            <LinkRow tone="violet" to="/personal" icon="person" title="Gasto personal" sub="Lo que sacaste del negocio para ti" />
          </div>
        </motion.section>
      </motion.div>
    </div>
  )
}
