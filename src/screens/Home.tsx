import { motion } from 'motion/react'
import { type ReactNode, type RefObject, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { BusinessSwitcher } from '../components/Business'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { IconButton } from '../components/IconButton'
import { InsightList, SectionHeader } from '../components/Insights'
import { Simbolo } from '../components/Simbolo'
import { Tour } from '../components/Tour'
import { Money, ProgressBar } from '../components/zen'
import { Consejero, TusRespuestas } from '../components/zen/Consejos'
import { OrigenSaldo } from '../components/zen/OrigenSaldo'
import { HOY } from '../config/demo'
import { businessName } from '../data/businesses'
import { movementInsights } from '../data/insights'
import { getPeriod, getTransactions, periodLabel } from '../data/selectors'
import { TOUR_STEPS } from '../data/tour'
import type { GananciaHoy } from '../domain/resultados'
import { FEATURES } from '../lib/features'
import { MONTHS } from '../lib/format'
import { GREETING, getDayPart } from '../lib/greeting'
import { ease, fadeUp, staggerContainer } from '../lib/motion'
import { useMediaQuery } from '../lib/useMediaQuery'
import { track } from '../lib/analytics'
import { useApp } from '../state/context'
import { useAvisos } from '../state/useAvisos'
import { saldoReal } from '../state/useConexiones'
import { totalCobranzas } from '../domain/collections'
import { useCobranzas, useGananciaHoy, useProgreso, useZen } from '../state/useZen'
import { fmtFecha, fmtSolesCorto } from '../domain/util'
import { ChatPanel } from './Chat'
import styles from './Home.module.css'

/** Desde este ancho el Inicio muestra el chat a la derecha (en móvil no cambia nada). */
const CHAT_PANEL_QUERY = '(min-width: 1180px)'

/** Atajos del dueño: preguntar, ver su mes, dónde gana y cobrar. */
const ACCIONES = [
  { to: '/chat', icon: 'spark', label: 'Pregúntale', tone: 'qViolet' },
  { to: '/resultados', icon: 'receipt_long', label: 'Mi mes', tone: 'qNoche' },
  { to: '/rentabilidad', icon: 'emoji_events', label: 'Dónde gano', tone: 'qVerde' },
  { to: '/cobrar', icon: 'payments', label: 'Cobrar', tone: 'qChampan' },
] as const

const HOY_MES = MONTHS[Number(HOY.slice(5, 7)) - 1].toLowerCase()

/**
 * El día en una mirada: cuánto vendió y cuánto le falta para cubrir lo que cuesta abrir. Cuando lo cubre,
 * la cifra pasa a ser lo que gana de verdad. Así nunca dice «estás ganando» antes de tiempo.
 */
function DiaDeHoy({ g, ojo }: { g: GananciaHoy; ojo: ReactNode }) {
  const [abierto, setAbierto] = useState(false)
  const { hideBalances } = useApp()
  // Lo estimado va en soles redondos; lo que ya se cobró, exacto
  const aprox = (n: number) => (hideBalances ? 'S/ ••••' : fmtSolesCorto(Math.round(n)))
  const gana = g.neto !== null && g.neto >= 0 && g.vendido > 0
  const falta = g.meta === null ? 0 : Math.max(0, Math.ceil(g.meta - g.vendido))
  return (
    <>
      <span className={styles.bandLabel}>
        {gana ? 'Hoy ya estás ganando' : 'Hoy vendiste'}
        {ojo}
      </span>
      <Money animated value={gana ? g.neto! : g.vendido} className={styles.bandAmount} />
      {g.meta !== null && g.quedaPor100 !== null && (gana || g.meta > 0) && (
        <div className={styles.dia}>
          {!gana && <ProgressBar value={g.vendido / g.meta} label="Cuánto cubriste de los gastos de hoy" />}
          <p className={styles.diaFrase}>
            {gana ? (
              <>
                Vendiste <Money value={g.vendido} />
                {g.costoDia > 0 ? ' y ya cubriste los gastos de tu día.' : '.'}
              </>
            ) : (
              <>
                Vende <strong>{aprox(falta)}</strong> más y empiezas a ganar hoy.
              </>
            )}
          </p>
          <button type="button" className={styles.diaBoton} onClick={() => setAbierto(!abierto)} aria-expanded={abierto}>
            {abierto ? 'Ocultar' : '¿Cómo lo sé?'}
            <Icon name={abierto ? 'expand_less' : 'expand_more'} size={18} />
          </button>
          {abierto && (
            <p className={styles.diaDetalle}>
              De cada S/ 100 que cobras te quedan S/&nbsp;{Math.round(g.quedaPor100)}, {g.conIgv ? 'ya sin IGV ni mercadería' : 'ya sin la mercadería'}.
              {g.costoDia > 0 && ` Tu día cuesta ${aprox(g.costoDia)} en alquiler, servicios y contador: empiezas a ganar cuando vendes ${aprox(g.meta)}.`} No cuenta sueldos ni impuestos. Es un estimado con tus datos de{' '}
              {MONTHS[Number(g.mesMargen!.slice(5, 7)) - 1].toLowerCase()}.
            </p>
          )}
        </div>
      )}
    </>
  )
}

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
 * En el celular, mientras la banda principal sigue detrás del encabezado, este va transparente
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
  // Saldo de la banda principal: el de la cuenta BCP (demo) o, si no hay, el de las conexiones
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
  // El día (cuánto vendió y desde cuándo gana) y lo que lleva ganado en el mes
  const ganancia = useGananciaHoy()
  // Las tres cifras del dueño: cuánto tiene en caja, cuánto gana y cuánto le deben (si le deben)
  const porCobrar = totalCobranzas(useCobranzas())
  const camino = useProgreso()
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
      completed ? 'Listo. Ya conoces Zenity' : 'Puedes ver el tutorial cuando quieras desde el menú',
      completed ? 'celebration' : 'tour',
    )
  }

  // Ocultar o mostrar los montos, al lado de la cifra principal
  const ojo = (
    <button type="button" className={styles.bandHide} onClick={toggleHideBalances} aria-pressed={hideBalances} aria-label={hideBalances ? 'Mostrar saldos' : 'Ocultar saldos'}>
      <Icon name={hideBalances ? 'visibility' : 'visibility_off'} size={20} />
    </button>
  )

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
            {/* Banda principal: saludo, saldo y fecha  */}
            <motion.section ref={bandRef} className={styles.band} variants={fadeUp} data-tour="saldo">
              <h1 className={styles.bandHello} data-tour="greeting">
                {greeting.text}, {profile.firstName}
              </h1>
              {ganancia ? (
                <DiaDeHoy g={ganancia} ojo={ojo} />
              ) : (
                <>
                  <span className={styles.bandLabel}>
                    {saldoInicio ? 'Saldo actual · BCP cuenta corriente' : 'Saldo en tus cuentas'}
                    {ojo}
                  </span>
                  <Money animated value={saldoInicio?.saldo ?? saldoConexiones} className={styles.bandAmount} />
                </>
              )}
              {ganancia ? (
                <div className={styles.cifras}>
                  <Link to="/resultados" className={`${styles.cifra} ${styles.cifraMes}`} data-ripple="">
                    <span className={styles.cifraLabel}>
                      En {HOY_MES} {ganancia.mes.utilidadOperativa >= 0 ? 'llevas ganando' : 'vas perdiendo'}
                    </span>
                    <span className={styles.cifraFin}>
                      <Money value={Math.abs(ganancia.mes.utilidadOperativa)} className={styles.cifraValor} />
                      <Icon name="chevron_right" size={18} />
                    </span>
                  </Link>
                  <Link to="/caja" className={styles.cifra} data-ripple="">
                    <span className={styles.cifraLabel}>
                      <Icon name="account_balance_wallet" size={16} />
                      En caja
                    </span>
                    <Money value={saldoInicio?.saldo ?? saldoConexiones} className={styles.cifraValor} />
                  </Link>
                  {porCobrar > 0 && (
                    <Link to="/cobrar" className={styles.cifra} data-ripple="">
                      <span className={styles.cifraLabel}>
                        <Icon name="request_quote" size={16} />
                        Por cobrar
                      </span>
                      <Money value={porCobrar} className={styles.cifraValor} />
                    </Link>
                  )}
                </div>
              ) : (
                saldoInicio && (
                  <div className={styles.bandPills}>
                    <OrigenSaldo className={styles.bandPill} fuente="BCP cuenta corriente" />
                  </div>
                )
              )}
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
                    {accion.icon === 'spark' ? <Simbolo size={22} /> : <Icon name={accion.icon} size={24} />}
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

            {/* Lo que solo el dueño puede responder: va primero, son pasos cortos */}
            <div className={styles.bloque}>
              <TusRespuestas />
            </div>

            {/* Zenity asesor: lo que va pasando, en avisos cortos */}
            <div className={styles.bloque}>
              <Consejero />
            </div>

            {/* Tu camino: educación financiera con niveles, racha y recompensas */}
            {!ledger.empty && (
              <motion.div variants={fadeUp} className={styles.bloque}>
                <Link to="/progreso" className={styles.camino} data-ripple="">
                  <span className={styles.caminoIcon} aria-hidden>
                    <Icon name="school" size={24} fill />
                  </span>
                  <span className={styles.caminoText}>
                    <span className={styles.caminoKicker}>
                      Tu camino · Nivel {camino.nivel.numero}
                      {camino.racha > 0 && (
                        <>
                          {' · '}
                          <Icon name="local_fire_department" size={14} fill /> {camino.racha} días
                        </>
                      )}
                    </span>
                    <span className={styles.caminoTitle}>{camino.siguiente ? camino.siguiente.paso.titulo : camino.nivel.nombre}</span>
                    <ProgressBar value={camino.nivel.pct} label={`Avance del nivel ${camino.nivel.numero}`} />
                    <span className={styles.caminoMeta}>
                      {camino.porReclamar > 0
                        ? `Tienes ${camino.porReclamar} recompensa${camino.porReclamar === 1 ? '' : 's'} por reclamar`
                        : camino.nivel.hasta
                          ? `Te faltan ${camino.nivel.faltan} XP para subir de nivel`
                          : 'Llegaste al nivel más alto'}
                    </span>
                  </span>
                  <Icon name="chevron_right" size={22} />
                </Link>
              </motion.div>
            )}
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
                <Button variant="tonal" size="lg" fullWidth className={styles.reportButton} icon={<Simbolo size={22} />} onClick={openReport} data-tour="report">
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
