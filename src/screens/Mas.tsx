import { motion } from 'motion/react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { BusinessButton } from '../components/Business'
import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { Icon } from '../components/Icon'
import { TopBar } from '../components/TopBar'
import { LinkRow, Pill, SectionHead } from '../components/zen'
import styles from '../components/zen/zen.module.css'
import { businessName } from '../data/businesses'
import { resumenMes } from '../domain/engine'
import { HOY } from '../config/demo'
import { FEATURES } from '../lib/features'
import { fadeUp, staggerContainer } from '../lib/motion'
import { resetDemo } from '../lib/resetDemo'
import { useApp } from '../state/context'
import { useProgreso, useZen } from '../state/useZen'

/** «Más»: tus datos (lo que alimenta los avisos), aprender, ayuda y la demo. */
export function Mas() {
  const { business, connections, startTour } = useApp()
  const navigate = useNavigate()
  const { a } = useZen()
  const progreso = useProgreso()
  const [confirmar, setConfirmar] = useState(false)
  const pct = a ? Math.round(resumenMes(a, HOY.slice(0, 7)).conciliado * 100) : null

  return (
    <div className="z-page">
      <TopBar title="Más" subtitle={businessName(business)} hideBack end={<BusinessButton />} />
      <motion.div className={`z-container ${styles.page}`} variants={staggerContainer(0.04)} initial="hidden" animate="show">
        <motion.section className={styles.section} variants={fadeUp}>
          <SectionHead title="Tus datos" hint="Más datos, mejores avisos" />
          <div className={styles.list}>
            {a && a.porRevisar.length > 0 && (
              <LinkRow
                tone="warning"
                to="/revisar"
                icon="fact_check"
                title="Movimientos por revisar"
                sub="Dudas que solo tú puedes responder"
                end={<Pill tone="media">{a.porRevisar.length}</Pill>}
              />
            )}
            <LinkRow
              tone="info"
              to="/conexiones"
              icon="link"
              title="Cuentas y conexiones"
              sub="Bancos, Yape, Plin, POS, APIs y archivos"
              end={<Pill tone="neutral">{connections.length}</Pill>}
            />
            <LinkRow tone="info" to="/conciliacion?subir=1" icon="upload_file" title="Subir extracto del banco" sub="Excel o CSV de tu banca por internet" />
            {FEATURES.cierreCaja && (
              <LinkRow tone="positive" to="/cierre-caja" icon="point_of_sale" title="Cierre de caja" sub="Anota el efectivo que contaste hoy" />
            )}
            <LinkRow tone="violet" to="/bienvenida" icon="verified_user" title="Permisos y planilla" sub="Qué datos lee Zenity y tu régimen laboral" />
          </div>
        </motion.section>

        <motion.section className={styles.section} variants={fadeUp}>
          <SectionHead title="Aprende y gana" />
          <div className={styles.list}>
            <LinkRow
              tone="warning"
              to="/progreso"
              icon="school"
              title="Tu camino"
              sub={`Nivel ${progreso.nivel.numero} · ${progreso.nivel.nombre} · racha de ${progreso.racha} días`}
              end={<Pill tone="media">{progreso.xp} XP</Pill>}
            />
            <LinkRow tone="violet" to="/tienda" icon="storefront" title="Tienda de puntos" sub={`Tienes ${progreso.puntos} XP para canjear`} />
            <LinkRow
              tone="positive"
              to="/recompensas"
              icon="redeem"
              title="Recompensas"
              sub="Logros que te dan XP extra"
              end={progreso.porReclamar ? <Pill tone="alta">{progreso.porReclamar} por reclamar</Pill> : undefined}
            />
          </div>
        </motion.section>

        <motion.section className={styles.section} variants={fadeUp}>
          <SectionHead title="Ayuda" />
          <div className={styles.list}>
            <LinkRow tone="info" to="/chat" icon="forum" title="Pregúntale a Zenity" sub="Responde con tus propios números" />
            <button
              type="button"
              className={styles.row}
              data-ripple=""
              onClick={() => {
                navigate('/inicio')
                window.setTimeout(startTour, 900)
              }}
            >
              <span className={`${styles.rowIcon} ${styles.toneViolet}`}>
                <Icon name="tour" size={20} />
              </span>
              <span className={styles.rowText}>
                <span className={styles.rowTitle}>Ver el recorrido otra vez</span>
                <span className={styles.rowSub}>Te muestro dónde está cada cosa</span>
              </span>
              <Icon name="chevron_right" size={20} />
            </button>
          </div>
        </motion.section>

        {FEATURES.herramientasAvanzadas && (
          <motion.section className={styles.section} variants={fadeUp}>
            <SectionHead title="Más herramientas" />
            <div className={styles.list}>
              <LinkRow tone="info" to="/conciliacion" icon="fact_check" title="Conciliación" sub="Banco + SUNAT + Yape y POS" end={pct !== null ? <Pill tone={pct >= 90 ? 'alta' : 'media'}>{pct}%</Pill> : undefined} />
              <LinkRow tone="warning" to="/regimen" icon="balance" title="Simulador de régimen" sub="NRUS, RER, RMT o General" />
              <LinkRow tone="positive" to="/aprende" icon="school" title="Aprende" sub="Microlecciones con tus números" />
              <LinkRow tone="violet" to="/datos" icon="database" title="Datos de entrenamiento" sub="Lo que Zenity aprende" />
              <LinkRow tone="warning" to="/metricas" icon="insights" title="Métricas del piloto" sub="Las de defensa y las de cada feature" />
              <LinkRow tone="positive" to="/movimientos/ingresos" icon="trending_up" title="Ingresos" />
              <LinkRow tone="negative" to="/movimientos/egresos" icon="trending_down" title="Egresos" />
              <LinkRow tone="info" to="/resumen" icon="bar_chart" title="Balance" />
              <LinkRow tone="positive" to="/revisado" icon="checklist" title="Revisado por Zenity" />
            </div>
          </motion.section>
        )}

        <motion.section className={styles.section} variants={fadeUp}>
          <SectionHead title="Demo" />
          <div className={styles.list}>
            <LinkRow tone="info" to="/ux" icon="account_tree" title="Mapas de UX" sub="Empatía, journey, blueprint, flujo, site map y roadmap" />
            <button type="button" className={styles.row} data-ripple="" onClick={() => setConfirmar(true)}>
              <span className={styles.rowIcon} style={{ color: 'var(--z-negative)' }}>
                <Icon name="restart_alt" size={20} />
              </span>
              <span className={styles.rowText}>
                <span className={styles.rowTitle}>Reiniciar demo</span>
                <span className={styles.rowSub}>Vuelve a los datos de ejemplo del 18/11/2026</span>
              </span>
              <span />
            </button>
          </div>
        </motion.section>
      </motion.div>

      <Dialog
        open={confirmar}
        onClose={() => setConfirmar(false)}
        icon={<Icon name="restart_alt" size={24} />}
        title="¿Reiniciar la demo?"
        actions={
          <>
            <Button variant="text" onClick={() => setConfirmar(false)}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={resetDemo}>
              Reiniciar
            </Button>
          </>
        }
      >
        Se borran las correcciones, reglas, promesas, comentarios y ajustes hechos en este navegador. Los datos vuelven al seed.
      </Dialog>
    </div>
  )
}
