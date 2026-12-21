import { motion } from 'motion/react'
import { type RefObject, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { BusinessSwitcher } from '../components/Business'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { IconButton } from '../components/IconButton'
import { InsightList, SectionHeader } from '../components/Insights'
import { Spark } from '../components/Spark'
import { Tour } from '../components/Tour'
import { Money } from '../components/zen'
import { Consejero } from '../components/zen/Consejos'
import { OrigenSaldo } from '../components/zen/OrigenSaldo'
import { HOY } from '../config/demo'
import { businessName } from '../data/businesses'
import { movementInsights } from '../data/insights'
import { getPeriod, getTransactions, periodLabel } from '../data/selectors'
import { TOUR_STEPS } from '../data/tour'
import { FEATURES } from '../lib/features'
import { GREETING, getDayPart } from '../lib/greeting'
import { ease, fadeUp, staggerContainer } from '../lib/motion'
import { useMediaQuery } from '../lib/useMediaQuery'
import { track } from '../lib/analytics'
import { formatMoney } from '../lib/format'
import { useApp } from '../state/context'
import { useAvisos } from '../state/useAvisos'
import { saldoReal } from '../state/useConexiones'
import { useZen, useGananciaHoy } from '../state/useZen'
import { fmtFecha } from '../domain/util'
import { ChatPanel } from './Chat'
import styles from './Home.module.css'

/** Desde este ancho el Inicio muestra el chat a la derecha (en móvil no cambia nada). */
const CHAT_PANEL_QUERY = '(min-width: 1180px)'

/** Acciones rápidas del dueño: preguntar, ver dónde gana y darle más datos a Zenity. */
const ACCIONES = [
  { to: '/chat', icon: 'spark', label: 'Pregúntale', tone: 'qMagenta' },
  { to: '/rentabilidad', icon: 'emoji_events', label: 'Dónde gano', tone: 'qViolet' },
  { to: '/conciliacion?subir=1', icon: 'upload_file', label: 'Extracto', tone: 'qBlue' },
  { to: '/conexiones/nueva', icon: 'add_link', label: 'Conectar', tone: 'qGray' },
] as const

function useScrolled() {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return scrolled
}

/**
 * En el celular, mientras la banda violeta sigue detrás del encabezado, este va transparente
 * y en blanco; al salir de la banda pasa al vidrio normal.
 */
function useOnBand(band: RefObject<HTMLElement | null>, enabled: boolean) {
  const [onBand, setOnBand] = useState(true)
  useEffect(() => {
    if (!enabled) return
    const update = () => {
      const rect = band.current?.getBoundingClientRect()
      setOnBand(Boolean(rect && rect.bottom > 72))
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [band, enabled])
  return enabled && onBand
}

/** Inicio / billetera (Figma: Home). */
export function Home() {
  const navigate = useNavigate()
  const {
    hideBalances,
    toggleHideBalances,
    periodKey,
    setDrawerOpen,
    openSheet,
    toast,
    profile,
    tourDone,
    tourActive,
    startTour,
    endTour,
    business,
    connections,
    ledger,
  } = useApp()
  const scrolled = useScrolled()
  // Saldo de la banda violeta: el de la cuenta BCP (demo) o, si no hay, el de las conexiones
  const { a } = useZen()
  const saldoInicio = a ? { saldo: a.saldoActual, fecha: fmtFecha(HOY) } : null
  // En escritorio, el chat «Pregúntale a Zenity» vive a la derecha del Inicio
  const chatPanel = useMediaQuery(CHAT_PANEL_QUERY)
  const bandRef = useRef<HTMLElement>(null)
  const onBand = useOnBand(bandRef, useMediaQuery('(max-width: 1023.98px)'))
  const avisos = useAvisos()
  const period = getPeriod(ledger, periodKey)
  const month = periodLabel(period)
  const greeting = GREETING[getDayPart()]
  const name = businessName(business)
  // Saldo real: solo las cuentas (los canales de venta ya se abonaron en ellas)
  const saldoConexiones = saldoReal(connections)
  // Primera cifra: lo que va ganando hoy; si hoy aún no hay ventas, lo que lleva ganado en el mes
  const ganancia = useGananciaHoy()
  const vendioHoy = !!ganancia && ganancia.ventas > 0 && ganancia.ganancia !== null
  const gananciaMonto = ganancia ? (vendioHoy ? ganancia.ganancia! : ganancia.mes.utilidadBruta) : 0
  const pct = (m: number | null) => (m === null ? '' : ` · margen bruto ${Math.round(m * 100)}%`)
  const gananciaTitulo = vendioHoy
    ? gananciaMonto >= 0 ? 'Hoy estás ganando' : 'Hoy estás perdiendo'
    : gananciaMonto >= 0 ? `En ${month.toLowerCase()} llevas ganando` : `En ${month.toLowerCase()} vas perdiendo`
  const gananciaDetalle = ganancia
    ? vendioHoy
      ? `Vendiste ${formatMoney(ganancia.ventas)} hoy${pct(ganancia.margen)} (estimado)`
      : `Aún no registras ventas hoy · vendiste ${formatMoney(ganancia.mes.ventas)} este mes${pct(ganancia.mes.margen)}`
    : ''
  // Insights del negocio: los del Figma para el negocio base; para el resto, generados de sus datos
  const insights =
    ledger.insights ??
    movementInsights(getTransactions(ledger, periodKey), connections, 'all', month, 'all').map((insight, i) =>
      i === 0 ? { ...insight, title: `${name}: así cerró ${month.toLowerCase()}` } : insight,
    )

  // Primer ingreso: recorrido de bienvenida cuando el inicio ya terminó de animarse
  useEffect(() => {
    if (tourDone || tourActive) return
    const timer = window.setTimeout(startTour, 1200)
    return () => window.clearTimeout(timer)
  }, [tourDone, tourActive, startTour])

  const finishTour = (completed: boolean) => {
    endTour()
    track('tutorial_finalizado', { completado: completed })
    toast(
      completed ? '¡Listo! Ya conoces Zenity' : 'Puedes ver el tutorial cuando quieras desde el menú',
      completed ? 'celebration' : 'tour',
    )
  }

  // El reporte de cada mes ya está hecho: Zenity lo genera al cierre y lo mantiene al día
  const openReport = () => {
    track('reporte_abierto')
    navigate('/resumen')
  }

  return (
    <div className={`z-page ${styles.home}`} data-chat={chatPanel || undefined}>
      <div className={styles.column}>
        <header className={styles.header} data-scrolled={scrolled} data-on-band={onBand}>
          <IconButton
            icon="menu"
            label="Abrir menú"
            className={styles.menuButton}
            onClick={() => setDrawerOpen(true)}
            data-tour="menu"
          />
          <BusinessSwitcher />
          <IconButton
            icon="notifications"
            label="Notificaciones"
            badge={avisos ? avisos.some((n) => n.urgente) : true}
            onClick={() => openSheet('notifications')}
            data-tour="notifications"
          />
        </header>

        <div className={styles.layout} data-simple={!FEATURES.inicioClasico || undefined}>
          <motion.div className={styles.primary} variants={staggerContainer(0.06)} initial="hidden" animate="show">
            {/* Banda violeta: saludo, saldo y fecha (estilo «Digital Wallet») */}
            <motion.section ref={bandRef} className={styles.band} variants={fadeUp} data-tour="saldo">
              <h1 className={styles.bandHello} data-tour="greeting">
                {greeting.text}, {profile.firstName}
              </h1>
              {ganancia ? (
                <>
                  {/* Lo que el banco no te dice: cuánto estás ganando (ventas menos lo que te costó lo vendido) */}
                  <span className={styles.bandLabel}>{gananciaTitulo}</span>
                  <Money animated value={Math.abs(gananciaMonto)} className={styles.bandAmount} />
                  <span className={styles.bandMeta}>{gananciaDetalle}</span>
                </>
              ) : (
                <>
                  <span className={styles.bandLabel}>{saldoInicio ? 'Saldo actual · BCP cuenta corriente' : 'Saldo en tus cuentas'}</span>
                  <Money animated value={saldoInicio?.saldo ?? saldoConexiones} className={styles.bandAmount} />
                </>
              )}
              <div className={styles.bandPills}>
                {ganancia ? (
                  <Link to="/conexiones" className={styles.bandPill} data-ripple="">
                    <Icon name="account_balance" size={16} />
                    {saldoInicio ? 'Saldo BCP' : 'Saldo'} <Money value={saldoInicio?.saldo ?? saldoConexiones} />
                  </Link>
                ) : (
                  saldoInicio && <OrigenSaldo className={styles.bandPill} fuente="BCP cuenta corriente" />
                )}
                <button type="button" className={styles.bandPill} data-ripple="" onClick={toggleHideBalances} aria-pressed={hideBalances}>
                  <Icon name={hideBalances ? 'visibility' : 'visibility_off'} size={16} />
                  {hideBalances ? 'Mostrar saldos' : 'Ocultar saldos'}
                </button>
              </div>
            </motion.section>

            {/* Acciones rápidas: tarjeta que flota sobre la banda */}
            <motion.nav className={styles.quick} variants={fadeUp} aria-label="Acciones rápidas">
              {ACCIONES.map((accion) => (
                <Link
                  key={accion.to}
                  to={accion.to}
                  className={styles.quickItem}
                  data-ripple=""
                  onClick={(event) => {
                    // En escritorio, «Pregúntale» lleva al chat de la derecha sin salir del Inicio
                    if (accion.to === '/chat' && chatPanel) {
                      event.preventDefault()
                      document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Mensaje para Zenity"]')?.focus()
                    }
                  }}
                >
                  <span className={`${styles.quickIcon} ${styles[accion.tone]}`}>
                    {accion.icon === 'spark' ? <Spark size={24} /> : <Icon name={accion.icon} size={24} />}
                  </span>
                  {accion.label}
                </Link>
              ))}
            </motion.nav>

            {/* Sin cuentas conectadas, lo primero es conectar una */}
            {ledger.empty && (
              <motion.div variants={fadeUp} className={styles.emptyWrap} data-tour="accounts">
                <div className={styles.empty}>
                  <span className={styles.emptyIcon}>
                    <Icon name="add_card" size={28} />
                  </span>
                  <h2 className={styles.emptyTitle}>Conecta la primera cuenta de {name}</h2>
                  <p className={styles.emptyText}>Bancos, billeteras, APIs o archivos. Con tus datos te aviso qué atender, qué prevenir y dónde ganar más.</p>
                  <Button size="lg" icon="add" to="/conexiones/nueva" data-tour="add-account">
                    Conectar cuenta
                  </Button>
                </div>
              </motion.div>
            )}

            {/* Zenity consejero: la decisión de la semana y los consejos de hoy */}
            <div className={styles.bloque}>
              <Consejero />
            </div>
          </motion.div>

          {FEATURES.inicioClasico && (
            <div className={styles.secondary}>
              {ledger.empty ? (
                <section className={styles.emptyInsights}>
                  <SectionHeader title="Resumen al día de hoy" tourId="insights" />
                  <p className={styles.emptyText}>Cuando conectes una cuenta, Zenity analizará los movimientos de {name} y te explicará lo más importante.</p>
                </section>
              ) : (
                <InsightList key={business.id} insights={insights} title="Resumen al día de hoy" tourId="insights" />
              )}
              <div className={styles.report} hidden={ledger.empty}>
                <Button variant="tonal" size="lg" fullWidth className={styles.reportButton} icon={<Spark size={22} />} onClick={openReport} data-tour="report">
                  Ver reporte de {month.toLowerCase()}
                </Button>
                <p className={styles.reportNote}>
                  <Icon name="autorenew" size={16} />
                  Zenity lo genera solo cada mes y lo actualiza a diario
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {chatPanel && (
        <motion.aside
          className={styles.chat}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0, transition: { duration: 0.45, ease: ease.decelerate, delay: 0.15 } }}
        >
          <ChatPanel />
        </motion.aside>
      )}

      {tourActive && <Tour steps={TOUR_STEPS} firstName={profile.firstName} onFinish={finishTour} />}
    </div>
  )
}
