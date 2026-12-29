import { motion } from 'motion/react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { SegmentedTabs } from '../components/SegmentedTabs'
import { TopBar } from '../components/TopBar'
import { Icon } from '../components/Icon'
import { Money, NoDemoData, SectionHead } from '../components/zen'
import c from '../components/zen/Consejos.module.css'
import styles from '../components/zen/zen.module.css'
import { businessName } from '../data/businesses'
import { deVentasAGanancia } from '../domain/rentabilidad'
import { fmtDiaMes } from '../domain/util'
import { fadeUp, staggerContainer } from '../lib/motion'
import { useApp } from '../state/context'
import { tipoDe } from '../state/useConexiones'
import { useRentabilidad, useResultados } from '../state/useZen'

type Periodo = 'mes' | 'trimestre'

/**
 * «¿Dónde ganas y dónde pierdes?»: qué canal (conexión) le deja más utilidad al negocio y qué gasto le hace
 * perder más, en el mes en curso (o en los últimos 3 meses).
 */
export function Rentabilidad() {
  const { business, connections } = useApp()
  const [params] = useSearchParams()
  const [periodo, setPeriodo] = useState<Periodo>(params.get('periodo') === 'trimestre' ? 'trimestre' : 'mes')
  const r = useRentabilidad(periodo)
  const actual = useResultados().at(-1)
  // Filtro de periodo: abre en el mes en curso; 3 meses para una tendencia que no dependa de una semana rara
  const filtro = (
    <motion.div variants={fadeUp}>
      <SegmentedTabs<Periodo>
        label="Periodo"
        stretch
        value={periodo}
        onChange={setPeriodo}
        tabs={[
          { id: 'mes', label: 'Este mes' },
          { id: 'trimestre', label: 'Últimos 3 meses' },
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

  // Canales conectados que todavía no traen ventas en el periodo
  const conVentas = new Set(r.operaciones.map((o) => o.label.toLowerCase()))
  const sinVentas = connections.filter((x) => tipoDe(x) === 'canal' && !conVentas.has(x.name.toLowerCase()))
  const maxUtilidad = Math.max(...r.operaciones.map((o) => o.utilidad), 1)
  const maxGasto = Math.max(...r.gastos.map((g) => g.total), 1)
  const pierde = r.gastoQueMasPierde
  // El mes en curso: de lo que dejan las ventas a la misma ganancia de «Mi mes»
  const pasos = periodo === 'mes' && actual?.enCurso ? deVentasAGanancia(r, actual) : null

  return (
    <div className="z-page">
      <TopBar title="Dónde ganas y pierdes" subtitle={`Del ${fmtDiaMes(r.desde)} al ${fmtDiaMes(r.hasta)}`} backTo="/negocio" />
      <motion.div className={`z-container ${styles.page}`} variants={staggerContainer(0.05)} initial="hidden" animate="show">
        {filtro}

        {/* 1 · Qué canal te deja más utilidad: cada canal es una conexión del negocio */}
        <motion.section className={styles.section} variants={fadeUp} aria-labelledby="ops-titulo">
          <SectionHead title="¿Qué canal te deja más?" />
          <div className={c.barras}>
            {r.operaciones.map((o) => (
              <div key={o.id} className={c.barra}>
                <div className={c.barraHead}>
                  <span className={`${styles.rowIcon} ${o.id === 'pendiente' ? styles.toneInfo : styles.tonePositive}`}>
                    <Icon name={o.icon} size={20} />
                  </span>
                  <span className={c.barraLabel}>
                    {o.label}
                    <small>
                      {o.id === 'pendiente' ? 'Facturaste' : 'Vendiste'} <Money value={o.ventas} />
                    </small>
                    <small>{o.id === 'pendiente' ? 'Aún no entra a ninguna conexión' : `Te quedan S/ ${Math.round(o.por100)} de cada S/ 100`}</small>
                  </span>
                  <span className={c.barraValor}>
                    <Money value={o.utilidad} />
                    <small>{o.id === 'pendiente' ? 'te dejará' : 'te deja'}</small>
                  </span>
                </div>
                <div className={c.track} aria-hidden>
                  <div className={c.fill} data-tono={o.id === r.mejorOperacion?.id ? 'mejor' : undefined} style={{ width: `${Math.max(2, (o.utilidad / maxUtilidad) * 100)}%` }} />
                </div>
                {/* Al banco llegan varias formas de pago: cuánto vendió con cada una */}
                {(o.formas.length > 1 || o.id === 'banco') && (
                  <ul className={c.formas}>
                    {o.formas.map((f) => (
                      <li key={f.label}>
                        <span>{f.label}</span>
                        <Money value={f.ventas} />
                      </li>
                    ))}
                  </ul>
                )}
                {(o.id === r.mejorOperacion?.id || o.id === r.mejorPor100?.id) && (
                  <span className={c.motivo}>
                    {o.id === r.mejorOperacion?.id && <span className={c.badge}>El que más te deja en total</span>}
                    {o.id === r.mejorPor100?.id && <span className={c.badge}>El que más te deja por venta</span>}
                  </span>
                )}
              </div>
            ))}
            {sinVentas.map((x) => (
              <Link key={x.id} to={`/conexion/${x.id}`} className={c.barraHead}>
                <span className={`${styles.rowIcon} ${styles.toneInfo}`}>
                  <Icon name="storefront" size={20} />
                </span>
                <span className={c.barraLabel}>
                  {x.name}
                  <small>Conectado. Aún no veo ventas por aquí</small>
                </span>
              </Link>
            ))}
          </div>
          <p className={styles.nota}>
            <Icon name="lightbulb" size={18} />
            <span>
              {r.mejorPor100
                ? `Si puedes elegir, cobra por ${r.mejorPor100.label}: te deja más por cada venta.`
                : r.peorPor100
                  ? `El que menos te deja por venta es ${r.peorPor100.label}${r.peorPor100.detalleCostos ? ` (${r.peorPor100.detalleCostos.charAt(0).toLowerCase()}${r.peorPor100.detalleCostos.slice(1)})` : ''}.`
                  : 'Todos tus canales te dejan parecido: ganas más si vendes más o compras mejor.'}
            </span>
          </p>
        </motion.section>

        {/* De lo que dejan las ventas a lo que gana: así las dos cifras cuadran a la vista */}
        {pasos ? (
          <motion.section className={styles.section} variants={fadeUp}>
            <SectionHead title="¿Y cuánto te queda al final?" />
            <dl className={c.pasos}>
              {pasos.map((p) => (
                <div key={p.id} className={c.paso} data-total={p.id === 'ganancia' || undefined} data-pierde={(p.id === 'ganancia' && p.monto < 0) || undefined}>
                  <dt>{p.id === 'ganancia' ? `${p.label} este mes` : p.label}</dt>
                  <dd>
                    <Money value={p.id === 'ganancia' ? Math.abs(p.monto) : p.monto} sign={p.id === 'espera' ? 'always' : 'auto'} />
                  </dd>
                </div>
              ))}
            </dl>
          </motion.section>
        ) : (
          <motion.p className={styles.nota} variants={fadeUp}>
            <Icon name="info" size={18} />
            <span>Es lo que te dejan tus ventas antes de pagar alquiler, servicios y otros gastos.</span>
          </motion.p>
        )}

        {/* 2 · Qué gasto te hace perder más */}
        <motion.section className={styles.section} variants={fadeUp}>
          <SectionHead title="¿Qué gasto te hace perder más?" />
          {pierde ? (
            <div className={styles.bannerDanger} role="note">
              <span className={styles.bannerIcon}>
                <Icon name="trending_down" size={22} />
              </span>
              <span style={{ flex: 1 }}>
                <strong className={styles.bannerTitle}>
                  {pierde.label}: perdiste <Money value={pierde.perdida} />
                </strong>
                {pierde.id === 'comisiones' ? 'Pide Yape o transferencia en vez de tarjeta.' : 'Compraste sin factura. Pídela con tu RUC y recuperas ese dinero.'}
              </span>
            </div>
          ) : (
            <p className={styles.nota}>
              <Icon name="verified" size={18} />
              <span>No encontré dinero perdido. Abajo ves cuánto se lleva cada gasto.</span>
            </p>
          )}
          <div className={c.barras}>
            {r.gastos.map((g) => (
              <div key={g.id} className={c.barra}>
                <div className={c.barraHead}>
                  <span className={`${styles.rowIcon} ${g.perdida > 0 ? styles.toneNegative : styles.toneInfo}`}>
                    <Icon name={g.icon} size={20} />
                  </span>
                  <span className={c.barraLabel}>
                    {g.label}
                    <small>
                      {pasos && g.id === 'comisiones' ? 'Ya restada en tus ventas' : `S/ ${g.por100 < 0.95 ? g.por100.toFixed(1) : Math.round(g.por100)} de cada S/ 100`}
                    </small>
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
                  <div className={c.fill} data-tono={g.perdida > 0 ? 'pierde' : 'gasto'} style={{ width: `${Math.max(2, (g.total / maxGasto) * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </motion.section>

        <motion.details className={styles.explica} variants={fadeUp}>
          <summary>
            ¿Cómo lo calculo?
            <Icon name="expand_more" size={18} />
          </summary>
          <p>
            Tomo tus {r.operaciones.reduce((t, o) => t + o.operaciones, 0)} ventas del periodo (<Money value={r.ventas} />). A cada una le resto lo que te costó la mercadería
            {r.margen !== null ? ` (${100 - Math.round(r.margen * 100)} de cada S/ 100, según tus compras)` : ''}, la comisión del POS y lo que te cuesta esperar los cobros al crédito. {pasos ? 'El alquiler y los servicios se cuentan por los días que van del mes.' : 'Los gastos salen de los pagos de tus cuentas.'} Sueldos e impuestos no entran. El efectivo que se queda en tu caja no lo veo: cuenta cuando lo depositas en tu banco.
          </p>
        </motion.details>
      </motion.div>
    </div>
  )
}
