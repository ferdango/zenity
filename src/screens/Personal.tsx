import { motion } from 'motion/react'
import { BarChart } from '../components/BarChart'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { TopBar } from '../components/TopBar'
import { LessonCard, Money, NoDemoData, Pill, ProgressBar, SectionHead } from '../components/zen'
import styles from '../components/zen/zen.module.css'
import { HOY, MESES_DEMO } from '../config/demo'
import { businessName } from '../data/businesses'
import { tituloMovimiento } from '../data/demoLedger'
import { personalesDelMes, progresoReto, RETO_DIAS } from '../domain/personal'
import type { BankMovement } from '../domain/types'
import { fmtDiaMes, fmtFecha, round2 } from '../domain/util'
import { formatCompactMoney, MONTHS_SHORT } from '../lib/format'
import { fadeUp, staggerContainer } from '../lib/motion'
import { useApp } from '../state/context'
import { corregir, deshacer } from '../state/demoStore'
import { useZen } from '../state/useZen'

/** F-04 · Separación personal / negocio. */
export function Personal() {
  const { business, toast } = useApp()
  const { a, demo } = useZen()
  const mes = HOY.slice(0, 7)

  if (!a) {
    return (
      <div className="z-page">
        <TopBar title="Personal vs negocio" subtitle={businessName(business)} />
        <div className="z-container z-gutter">
          <NoDemoData feature="Personal vs negocio" />
        </div>
      </div>
    )
  }

  const lista = personalesDelMes(a, mes)
  const total = round2(lista.reduce((s, m) => s - m.monto, 0))
  const meses = MESES_DEMO.slice(-3)
  const serie = meses.map((m) => ({ label: MONTHS_SHORT[Number(m.slice(5)) - 1], value: round2(personalesDelMes(a, m).reduce((s, x) => s - x.monto, 0)) }))
  const inicio = demo.retoInicio[a.business.id] ?? `${mes}-01`
  const reto = progresoReto(a, inicio, HOY)
  const owns = new Set(demo.corrections.filter((c) => c.businessId === a.business.id).map((c) => c.movementId))

  const marcar = (m: BankMovement, personal: boolean) => {
    const token = corregir({
      movementIds: [m.id],
      businessId: a.business.id,
      rubro: a.business.rubro,
      elegida: personal ? 'retiro_dueno' : 'otros',
      esNegocio: !personal,
    })
    toast(personal ? 'Confirmado como gasto personal' : 'Lo dejamos como gasto del negocio', personal ? 'person' : 'storefront', {
      label: 'Deshacer',
      onClick: () => deshacer(token),
    })
  }

  return (
    <div className="z-page">
      <TopBar title="Personal vs negocio" subtitle={businessName(business)} />
      <motion.div className={`z-container ${styles.page}`} variants={staggerContainer(0.05)} initial="hidden" animate="show">
        <motion.section className={styles.hero} variants={fadeUp}>
          <span className={styles.heroLabel}>Este mes salieron del negocio para gastos personales</span>
          <Money animated value={total} className={styles.heroAmount} />
          <span className={styles.heroMeta}>
            {lista.length} movimiento{lista.length === 1 ? '' : 's'} · Si baja mes a mes, estás separando mejor tus cuentas.
          </span>
        </motion.section>

        <motion.div className={styles.card} variants={fadeUp}>
          <SectionHead title="Últimos 3 meses" hint={serie.length > 1 && serie[2].value < serie[1].value ? 'Vas bajando 👏' : undefined} />
          <BarChart label="Gasto personal de los últimos 3 meses" data={serie} selected={serie.length - 1} onSelect={() => {}} formatValue={formatCompactMoney} />
        </motion.div>

        <motion.div variants={fadeUp}>
          <div className={styles.stat}>
            <span className={styles.statLabel}>
              <Icon name="emoji_events" size={16} /> Reto 30 días
            </span>
            <span className={styles.statValue}>
              {reto.dias}/{RETO_DIAS}
            </span>
            <ProgressBar value={reto.dias / RETO_DIAS} label="Reto 30 días con cuentas separadas" />
          </div>
        </motion.div>

        <motion.div className={styles.card} variants={fadeUp}>
          <SectionHead title="Reto «30 días con cuentas separadas»" />
          <p className={styles.small}>
            {reto.dias >= RETO_DIAS
              ? '¡Lo lograste! 30 días sin pagar gastos personales con la plata del negocio.'
              : reto.reinicio
                ? `Se reinició el ${fmtDiaMes(reto.reinicio.fecha)} por «${tituloMovimiento(reto.reinicio)}», un gasto personal pagado con la cuenta del negocio.`
                : `Llevas ${reto.dias} días sin pagar gastos personales con la cuenta del negocio. Sigue así hasta llegar a 30.`}
          </p>
        </motion.div>

        <LessonCard id="L05" />

        <motion.section className={styles.section} variants={fadeUp}>
          <SectionHead title="Gastos personales de este mes" hint={`${lista.length}`} />
          {lista.length === 0 && <p className={`${styles.card} ${styles.muted}`}>No detectamos gastos personales este mes.</p>}
          <div className={styles.list}>
            {lista.map((m) => {
              const cl = a.classifications.get(m.id)!
              const confirmado = owns.has(m.id)
              const senales = a.personal.get(m.id)?.senales ?? []
              return (
                <div key={m.id} className={styles.card} style={{ gap: 10 }}>
                  <div className={styles.row} style={{ padding: 0, background: 'none', minHeight: 0 }}>
                    <span className={styles.rowIcon}>
                      <Icon name="person" size={20} />
                    </span>
                    <span className={styles.rowText}>
                      <span className={styles.rowTitle}>{tituloMovimiento(m)}</span>
                      <span className={styles.rowSub}>
                        {fmtFecha(m.fecha)} · {m.fecha.slice(11, 16)}
                      </span>
                    </span>
                    <span className={styles.rowEnd}>
                      <Money value={m.monto} />
                      {confirmado ? <Pill tone="alta">Confirmado</Pill> : <Pill tone="media">¿Personal?</Pill>}
                    </span>
                  </div>
                  {!confirmado && <p className={styles.muted}>{senales.length ? senales.join(' · ') : cl.motivo}</p>}
                  {!confirmado && (
                    <div className={styles.actions}>
                      <Button size="sm" variant="tonal" icon="check" onClick={() => marcar(m, true)}>
                        Sí, es personal
                      </Button>
                      <Button size="sm" variant="text" icon="storefront" onClick={() => marcar(m, false)}>
                        No, es del negocio
                      </Button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </motion.section>
      </motion.div>

    </div>
  )
}
