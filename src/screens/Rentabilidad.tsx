import { motion } from 'motion/react'
import { useState } from 'react'
import { SegmentedTabs } from '../components/SegmentedTabs'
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
  const [dias, setDias] = useState<30 | 90>(90)
  const r = useRentabilidad(dias)
  // Filtro de periodo: el último mes para ver lo reciente; 3 meses para una tendencia que no dependa de una semana rara
  const filtro = (
    <motion.div variants={fadeUp}>
      <SegmentedTabs<'30' | '90'>
        label="Periodo"
        stretch
        value={String(dias) as '30' | '90'}
        onChange={(v) => setDias(Number(v) as 30 | 90)}
        tabs={[
          { id: '30', label: 'Últimos 30 días' },
          { id: '90', label: 'Últimos 3 meses' },
        ]}
      />
    </motion.div>
  )

  if (!r || !r.operaciones.length) {
    return (
      <div className="z-page">
        <TopBar title="Dónde ganas y pierdes" subtitle={businessName(business)} backTo="/negocio" />
        <div className={`z-container ${styles.page}`}>
          {r && filtro}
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
        {filtro}
        <DondeGanasResumen datos={r} />

        {/* 1 · Qué operación te deja más utilidad */}
        <motion.section className={styles.section} variants={fadeUp} aria-labelledby="ops-titulo">
          <SectionHead title="¿Qué venta te deja más?" />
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
                  {o.id === r.mejorOperacion?.id && <span className={c.badge}>Más ganancia en total</span>}
                  {o.id === r.mejorPor100?.id && <span className={c.badge}>Más te deja por cada S/ 100</span>}
                  {o.id === r.peorPor100?.id && <span className={c.badgeWarn}>Menos te deja por cada S/ 100</span>}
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
          <SectionHead title="¿Qué gasto te hace perder más?" />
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
            Cómo lo calculo: tomo tus {r.operaciones.reduce((s, o) => s + o.operaciones, 0)} ventas del {fmtDiaMes(r.desde)} al {fmtDiaMes(r.hasta)} (<Money value={r.ventas} />, de tus comprobantes y tus cuentas). A cada una le resto lo que te costó la mercadería
            {r.margen !== null ? ` (${100 - Math.round(r.margen * 100)} de cada S/ 100, según tus compras del periodo)` : ''}, la comisión del POS y lo que te cuesta esperar los cobros al crédito. Los gastos salen de los pagos de tus cuentas. Cuando conectes tu sistema de ventas con productos, te diré qué producto te deja más.
          </span>
        </p>
      </motion.div>
    </div>
  )
}
