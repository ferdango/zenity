import { motion } from 'motion/react'
import { TopBar } from '../components/TopBar'
import { Icon } from '../components/Icon'
import { Money, NoDemoData, SectionHead } from '../components/zen'
import { DondeGanasResumen } from '../components/zen/Consejos'
import c from '../components/zen/Consejos.module.css'
import styles from '../components/zen/zen.module.css'
import { businessName } from '../data/businesses'
import { fmtDiaMes } from '../domain/util'
import { fadeUp, staggerContainer } from '../lib/motion'
import { useApp } from '../state/context'
import { useRentabilidad } from '../state/useZen'

/**
 * «¿Dónde ganas y dónde pierdes?»: qué operación le deja más utilidad al negocio y qué gasto le hace
 * perder más, con los últimos 90 días.
 */
export function Rentabilidad() {
  const { business } = useApp()
  const r = useRentabilidad()

  if (!r || !r.operaciones.length) {
    return (
      <div className="z-page">
        <TopBar title="Dónde ganas y pierdes" subtitle={businessName(business)} backTo="/negocio" />
        <div className={`z-container ${styles.page}`}>
          <NoDemoData feature="Dónde ganas y dónde pierdes" />
        </div>
      </div>
    )
  }

  const maxUtilidad = Math.max(...r.operaciones.map((o) => o.utilidad), 1)
  const maxGasto = Math.max(...r.gastos.map((g) => g.total), 1)
  const pierde = r.gastoQueMasPierde

  return (
    <div className="z-page">
      <TopBar title="Dónde ganas y pierdes" subtitle={`${businessName(business)} · del ${fmtDiaMes(r.desde)} al ${fmtDiaMes(r.hasta)}`} backTo="/negocio" />
      <motion.div className={`z-container ${styles.page}`} variants={staggerContainer(0.05)} initial="hidden" animate="show">
        <DondeGanasResumen />

        {/* 1 · Qué operación te deja más utilidad */}
        <motion.section className={styles.section} variants={fadeUp} aria-labelledby="ops-titulo">
          <SectionHead title="¿Qué operación te deja más utilidad?" hint="Últimos 90 días" />
          <div className={c.barras}>
            {r.operaciones.map((o) => (
              <div key={o.id} className={c.barra}>
                <div className={c.barraHead}>
                  <span className={`${styles.rowIcon} ${o.id === r.mejorOperacion?.id ? styles.toneInfo : styles.tonePositive}`}>
                    <Icon name={o.icon} size={20} />
                  </span>
                  <span className={c.barraLabel}>
                    {o.label}
                    <small>
                      {o.operaciones} venta{o.operaciones === 1 ? '' : 's'} · {Math.round(o.participacion * 100)}% de lo que vendes
                    </small>
                  </span>
                  <span className={c.barraValor}>
                    <Money value={o.utilidad} />
                    <small>S/ {Math.round(o.por100)} de cada S/ 100</small>
                  </span>
                </div>
                <div className={c.track} aria-hidden>
                  <div className={c.fill} data-tono={o.id === r.mejorOperacion?.id ? 'mejor' : undefined} style={{ width: `${Math.max(2, (o.utilidad / maxUtilidad) * 100)}%` }} />
                </div>
                <span className={c.motivo}>
                  {o.id === r.mejorOperacion?.id && <span className={c.badge}>La que más utilidad te deja</span>}
                  {o.id === r.mejorPor100?.id && <span className={c.badge}>La que más te deja por venta</span>}
                  {o.id === r.peorPor100?.id && <span className={c.badgeWarn}>La que menos te deja por venta</span>}
                  {o.detalleCostos}
                </span>
              </div>
            ))}
          </div>
          <p className={styles.nota}>
            <Icon name="lightbulb" size={18} />
            <span>
              {r.mejorPor100
                ? `${r.mejorOperacion!.label} te dejan más plata en total porque vendes mucho así, pero ${r.mejorPor100.frase} te deja más por cada venta. Si puedes, empuja más esa forma de vender.`
                : r.peorPor100
                  ? `${r.peorPor100.label} son las que menos te dejan por cada venta${r.peorPor100.detalleCostos ? `: ${r.peorPor100.detalleCostos.charAt(0).toLowerCase()}${r.peorPor100.detalleCostos.slice(1)}` : ''}.`
                  : 'Todas tus formas de vender te dejan parecido: lo que más mueve tu utilidad es vender más y comprar mejor.'}
            </span>
          </p>
        </motion.section>

        {/* 2 · Qué gasto te hace perder más */}
        <motion.section className={styles.section} variants={fadeUp}>
          <SectionHead title="¿Qué gasto te hace perder más?" hint={r.perdidaTotal > 0 ? <>Pierdes <Money value={r.perdidaTotal} /></> : 'Últimos 90 días'} />
          {pierde ? (
            <div className={styles.bannerWarn} role="note">
              <span className={styles.bannerIcon}>
                <Icon name="trending_down" size={22} />
              </span>
              <span style={{ flex: 1 }}>
                <strong className={styles.bannerTitle}>
                  {pierde.label}: perdiste <Money value={pierde.perdida} />
                </strong>
                {pierde.motivoPerdida}.{' '}
                {pierde.id === 'comisiones' ? 'Pide Yape o transferencia en lugar de tarjeta cuando puedas.' : 'Pide factura con tu RUC en cada compra y recuperas esa plata.'}
              </span>
            </div>
          ) : (
            <p className={styles.nota}>
              <Icon name="verified" size={18} />
              <span>No encontré plata que estés perdiendo sin necesidad. Abajo ves cuánto se lleva cada gasto de lo que vendes.</span>
            </p>
          )}
          <div className={c.barras}>
            {r.gastos.map((g) => (
              <div key={g.id} className={c.barra}>
                <div className={c.barraHead}>
                  <span className={`${styles.rowIcon} ${g.perdida > 0 ? styles.toneWarning : styles.toneViolet}`}>
                    <Icon name={g.icon} size={20} />
                  </span>
                  <span className={c.barraLabel}>
                    {g.label}
                    <small>S/ {g.por100 < 0.95 ? g.por100.toFixed(1) : Math.round(g.por100)} de cada S/ 100 que vendes</small>
                  </span>
                  <span className={c.barraValor}>
                    <Money value={g.total} />
                    {g.perdida > 0 && (
                      <small>
                        Pierdes <Money value={g.perdida} />
                      </small>
                    )}
                  </span>
                </div>
                <div className={c.track} aria-hidden>
                  <div className={c.fill} data-tono="atencion" style={{ width: `${Math.max(2, (g.total / maxGasto) * 100)}%` }} />
                </div>
                {g.motivoPerdida && <span className={c.motivo}>{g.motivoPerdida}</span>}
              </div>
            ))}
          </div>
        </motion.section>

        <p className={styles.nota}>
          <Icon name="info" size={18} />
          <span>
            Cómo lo calculo: a cada forma de vender le resto el costo de la mercadería (tu margen bruto de estos 90 días
            {r.margen !== null ? `, ${Math.round(r.margen * 100)}%` : ''}), la comisión del POS y el costo de esperar los cobros al crédito. Cuando conectes tu sistema de ventas con productos, te diré qué producto te deja más.
          </span>
        </p>
      </motion.div>
    </div>
  )
}
