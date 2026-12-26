import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { BottomSheet } from '../components/BottomSheet'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { SegmentedTabs } from '../components/SegmentedTabs'
import { TopBar } from '../components/TopBar'
import { CashChart } from '../components/zen/CashChart'
import { LessonCard, Money, NoDemoData, Pill, SectionHead } from '../components/zen'
import styles from '../components/zen/zen.module.css'
import { REGIMEN_LABORAL_LABEL } from '../domain/calendar'
import { semanasDeCaja, tramoBajoColchon } from '../domain/cashflow'
import type { CashEvent, Certeza, FuenteCaja, RegimenLaboral } from '../domain/types'
import { addDays, diffDays, fmtDiaTexto, fmtSolesCorto } from '../domain/util'
import { HOY } from '../config/demo'
import { track } from '../lib/analytics'
import { businessName } from '../data/businesses'
import { MONTHS, MONTHS_SHORT } from '../lib/format'
import { fadeUp, staggerContainer } from '../lib/motion'
import { useApp } from '../state/context'
import { guardarProyeccion, marcarHito, setOverride } from '../state/demoStore'
import { useCaja, useZen } from '../state/useZen'

type Horizonte = 'hoy' | 'semana' | 'mes' | 'dosMeses'
/** Días proyectados por filtro: «Hoy» mira también mañana (lo que viene). */
const DIAS: Record<Horizonte, number> = { hoy: 1, semana: 7, mes: 30, dosMeses: 60 }
const EN_TEXTO: Record<Horizonte, string> = { hoy: 'hoy ni mañana', semana: 'en los próximos 7 días', mes: 'en los próximos 30 días', dosMeses: 'en los próximos 60 días' }
/** El filtro más corto que ya muestra el día en que la caja baja (así el aviso y el gráfico cuentan lo mismo). */
const horizonteDe = (diasAlAviso: number | null): Horizonte =>
  diasAlAviso === null || diasAlAviso > 60 ? 'semana' : diasAlAviso <= 7 ? 'semana' : diasAlAviso <= 30 ? 'mes' : 'dosMeses'

const FUENTE_LABEL: Record<FuenteCaja, string> = {
  POR_COBRAR: 'Por cobrar',
  PROMESA: 'Promesa de pago',
  VENTAS_ESTIMADAS: 'Ventas estimadas',
  COMPRAS_ESTIMADAS: 'Compras de mercadería',
  POR_PAGAR: 'Por pagar',
  RECURRENTE: 'Pago recurrente',
  PLANILLA: 'Planilla',
  IMPUESTOS: 'Impuestos',
  GRATIFICACION: 'Gratificación',
  CTS: 'CTS',
  EFECTIVO: 'Efectivo en caja',
}

const CERTEZA_TONE: Record<Certeza, 'alta' | 'media' | 'baja'> = { ALTA: 'alta', MEDIA: 'media', BAJA: 'baja' }
const CERTEZA_LABEL: Record<Certeza, string> = { ALTA: 'Seguro', MEDIA: 'Probable', BAJA: 'Incierto' }

/** Eventos que se muestran sin abrir «Ver todos»: los de mayor monto. */
const EVENTOS_VISIBLES = 6

/** F-06 · Caja: hoy, la próxima semana y el próximo mes. */
export function Caja() {
  const { business } = useApp()
  const { a } = useZen()
  // El aviso mira siempre 60 días (el mismo del Inicio); el filtro arranca en el periodo que lo muestra
  const aviso = useCaja(60)
  const [elegido, setHorizonte] = useState<Horizonte | null>(null)
  const horizonte = elegido ?? horizonteDe(aviso?.alerta ? diffDays(HOY, aviso.alerta.fecha) : null)
  const dias = DIAS[horizonte]
  const [ajustes, setAjustes] = useState(false)
  const [colchon, setColchon] = useState('')
  const [verTodo, setVerTodo] = useState(false)
  const caja = useCaja(dias)
  const businessId = a?.business.id

  // Camino de aprendizaje: «Mira tu caja de los próximos meses»
  useEffect(() => {
    if (businessId) marcarHito(businessId, 'caja')
  }, [businessId])
  const alerta = aviso?.alerta
  // Métricas: la vista de caja (sin montos) y la proyección a 7 días para medir su error después
  useEffect(() => {
    if (!businessId || !caja) return
    track('caja_vista', { horizonte: dias, alerta: !!alerta, dias_a_alerta: alerta ? diffDays(HOY, alerta.fecha) : -1 })
    const punto = caja.serie.find((p) => p.fecha === addDays(HOY, 7))
    if (punto) guardarProyeccion(businessId, punto.base)
  }, [businessId, dias]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!a || !caja || !aviso) {
    return (
      <div className="z-page">
        <TopBar title="Caja" subtitle={businessName(business)} backTo="/negocio" />
        <div className="z-container z-gutter">
          <NoDemoData feature="La proyección de caja" />
        </div>
      </div>
    )
  }

  const eventos = caja.eventos
  // Por defecto solo los más grandes (lo que mueve la caja); el resto con «Ver todos»
  const grandes = new Set([...eventos].sort((x, y) => Math.abs(y.monto) - Math.abs(x.monto)).slice(0, EVENTOS_VISIBLES))
  const visibles = verTodo ? eventos : eventos.filter((e) => grandes.has(e))
  // Eventos agrupados por mes: «Noviembre 2026», «Diciembre 2026»…
  const grupos = new Map<string, CashEvent[]>()
  for (const e of visibles) {
    const mes = `${MONTHS[Number(e.fecha.slice(5, 7)) - 1]} ${e.fecha.slice(0, 4)}`
    grupos.set(mes, [...(grupos.get(mes) ?? []), e])
  }
  const meses = [...grupos.entries()]
  // Hoy: lo que ya entró y salió de tus cuentas
  const deHoy = a.movements.filter((m) => m.fecha.startsWith(HOY))
  const entroHoy = deHoy.filter((m) => m.monto > 0).reduce((t, m) => t + m.monto, 0)
  const salioHoy = deHoy.filter((m) => m.monto < 0).reduce((t, m) => t - m.monto, 0)

  return (
    <div className="z-page">
      <TopBar
        title="Caja"
        subtitle={businessName(business)}
        backTo="/negocio"
        end={
          <Button
            size="sm"
            variant="text"
            className={styles.topAction}
            aria-label="Ajustes de caja"
            onClick={() => {
              setColchon(String(Math.round(caja.colchon)))
              setAjustes(true)
            }}
          >
            Ajustes
          </Button>
        }
      />
      <motion.div className={`z-container ${styles.page}`} variants={staggerContainer(0.05)} initial="hidden" animate="show">
        <motion.div variants={fadeUp}>
          <SegmentedTabs<Horizonte>
            label="Periodo"
            stretch
            value={horizonte}
            onChange={(h) => {
              setHorizonte(h)
              setVerTodo(false)
            }}
            tabs={[
              { id: 'hoy', label: 'Hoy' },
              { id: 'semana', label: '7 días' },
              { id: 'mes', label: '30 días' },
              { id: 'dosMeses', label: '60 días' },
            ]}
          />
        </motion.div>

        {aviso.alerta ? (
          <motion.div className={aviso.alerta.cruza === 'CERO' ? styles.bannerDanger : styles.bannerWarn} variants={fadeUp} role="alert">
            <Icon name="warning" size={22} />
            <span style={{ display: 'grid', gap: 4 }}>
              {(() => {
                const al = aviso.alerta
                const tramo = tramoBajoColchon(aviso.serie, aviso.colchon)
                // Sin plata: el primer día en negativo; justa: el primer día bajo una semana de gastos
                const empieza = (al.cruza === 'CERO' ? aviso.serie.find((p) => p.base < 0)?.fecha : tramo?.desde) ?? al.fecha
                const motivos = al.motivos.length ? ` por ${al.motivos.join(' y ')}` : ''
                return (
                  <>
                    <strong className={styles.bannerTitle}>
                      {al.cruza === 'CERO' ? 'Te quedarías sin plata' : 'Tu caja queda justa'} desde el {fmtDiaTexto(empieza)}
                    </strong>
                    <span>
                      Lo más bajo: {fmtSolesCorto(Math.round(al.saldo))} el {fmtDiaTexto(al.fecha)}{motivos}.
                    </span>
                  </>
                )
              })()}
            </span>
          </motion.div>
        ) : (
          <motion.p className={styles.banner} variants={fadeUp}>
            <Icon name="verified" size={20} />
            <span>
              <strong className={styles.bannerTitle}>Te alcanza para los próximos 60 días</strong>
              Siempre te queda más de una semana de gastos ({fmtSolesCorto(Math.round(caja.colchon))}).
            </span>
          </motion.p>
        )}

        {aviso.alerta && (
          <motion.section className={styles.section} variants={fadeUp}>
            <SectionHead title="Qué puedes hacer" />
            <div className={styles.list}>
              {aviso.acciones.filter((ac) => !ac.disabled).map((ac) =>
                ac.to ? (
                  <Link key={ac.id} to={ac.to} className={`${styles.row} ${styles.rowWrap}`} data-ripple="">
                    <span className={`${styles.rowIcon} ${styles.toneViolet}`}>
                      <Icon name="payments" size={20} />
                    </span>
                    <span className={styles.rowText}>
                      <span className={styles.rowTitle}>{ac.texto}</span>
                    </span>
                    <Icon name="chevron_right" size={20} />
                  </Link>
                ) : (
                  <div key={ac.id} className={`${styles.row} ${styles.rowWrap}`} aria-disabled={ac.disabled}>
                    <span className={`${styles.rowIcon} ${styles.toneViolet}`}>
                      <Icon name={ac.id === 'mover' ? 'event_repeat' : 'account_balance'} size={20} />
                    </span>
                    <span className={styles.rowText}>
                      <span className={styles.rowTitle} style={ac.disabled ? { color: 'var(--z-on-surface-low)' } : undefined}>
                        {ac.texto}
                      </span>
                      {ac.id === 'mover' && <span className={styles.rowSub}>Coordínalo con tu proveedor.</span>}
                    </span>
                    {ac.disabled && <Pill tone="neutral">Próximamente</Pill>}
                  </div>
                ),
              )}
            </div>
          </motion.section>
        )}

        {horizonte === 'hoy' ? (
          <motion.div className={`${styles.card} ${styles.chartHero}`} variants={fadeUp}>
            <p className={styles.chartVeredicto}>
              <Icon name="account_balance_wallet" size={22} />
              <span>
                Hoy tienes <strong>{fmtSolesCorto(Math.round(a.saldoActual))}</strong> en tu cuenta.
              </span>
            </p>
            <dl className={styles.hoyCaja}>
              <div>
                <dt>Empezaste el día con</dt>
                <dd>
                  <Money value={a.saldoActual - entroHoy + salioHoy} />
                </dd>
              </div>
              <div>
                <dt>Entró hoy</dt>
                <dd>
                  <Money value={entroHoy} sign="always" />
                </dd>
              </div>
              <div>
                <dt>Salió hoy</dt>
                <dd>
                  <Money value={-salioHoy} sign="always" />
                </dd>
              </div>
            </dl>
            <p className={styles.chartNota}>
              {deHoy.length === 0 ? 'Todavía no hay movimientos hoy.' : `${deHoy.length} movimiento${deHoy.length === 1 ? '' : 's'} hoy.`} Abajo, lo que viene mañana.
            </p>
          </motion.div>
        ) : (
        /* El gráfico se lee en 5 segundos: primero la respuesta en una frase, luego la línea */
        <motion.div className={`${styles.card} ${styles.chartHero}`} variants={fadeUp}>
          {(() => {
            // El veredicto cuenta lo mismo que el semáforo: cuántas semanas quedan justas y cuál es la primera
            const semanas = semanasDeCaja(caja.serie)
            const justas = semanas.filter((s) => s.minimo.base < caja.colchon)
            const sinPlata = semanas.some((s) => s.minimo.base < 0)
            const pesimista = Math.min(...caja.serie.map((p) => p.pesimista))
            return (
              <>
                {/* Si el aviso de arriba ya lo dijo, aquí no se repite */}
                {!(aviso.alerta && justas.length) && (
                <p className={styles.chartVeredicto} data-riesgo={justas.length ? '' : undefined}>
                  <Icon name={justas.length ? 'warning' : 'check_circle'} size={22} fill />
                  <span>
                    {justas.length ? (
                      <>
                        {justas.length === semanas.length ? 'En todas tus semanas' : `En ${justas.length} de ${semanas.length} semanas`} {sinPlata ? 'te falta plata o quedas' : 'quedas'} ajustado
                        {justas.length < semanas.length && (
                          <>
                            ; la primera es la del <strong>{Number(justas[0].desde.slice(8, 10))} {MONTHS_SHORT[Number(justas[0].desde.slice(5, 7)) - 1].toLowerCase()}</strong>
                          </>
                        )}
                        .
                      </>
                    ) : (
                      <>Tu caja se mantiene sobre tu colchón {EN_TEXTO[horizonte]}.</>
                    )}
                  </span>
                </p>
                )}
                <CashChart serie={caja.serie} colchon={caja.colchon} />
                <p className={styles.chartNota}>
                  {pesimista < 0 ? (
                    <>
                      Si te tocan semanas flojas de ventas, te faltarían <strong>{fmtSolesCorto(Math.round(-pesimista))}</strong> para cubrir tus pagos.
                    </>
                  ) : (
                    <>
                      Si te tocan semanas flojas de ventas, podría bajar hasta <strong>{fmtSolesCorto(Math.round(pesimista))}</strong>.
                    </>
                  )}
                </p>
                <details className={styles.explica}>
                  <summary>
                    ¿Cómo lo calculo?
                    <Icon name="expand_more" size={18} />
                  </summary>
                  <p>
                    Parto de tu saldo de hoy ({fmtSolesCorto(Math.round(caja.saldoInicial))}). Sumo lo que te deben y lo que vendes en un día normal (promedio de tus últimas 8 semanas). Resto tus pagos fijos, planilla e impuestos.
                  </p>
                </details>
              </>
            )
          })()}
        </motion.div>
        )}

        <LessonCard id="L08" />

        <motion.section className={styles.section} variants={fadeUp}>
          <SectionHead
            title={horizonte === 'hoy' ? 'Lo que viene mañana' : 'Lo que viene'}
            action={
              eventos.length > EVENTOS_VISIBLES ? (
                <Button size="sm" variant="text" onClick={() => setVerTodo(!verTodo)}>
                  {verTodo ? 'Ver menos' : `Ver los ${eventos.length}`}
                </Button>
              ) : undefined
            }
          />
          <p className={styles.muted}>«Probable» e «Incierto»: lo estimo con tu historial.</p>
          {meses.map(([mes, lista]) => (
            <div key={mes} className={styles.list}>
              <p className={styles.monthHead}>{mes}</p>
              {lista.map((e, i) => (
                <div key={`${e.fecha}-${i}`} className={`${styles.row} ${styles.rowWrap}`}>
                  <span className={styles.eventDate}>
                    <span className={styles.eventDay}>{e.fecha.slice(8, 10)}</span>
                    <span className={styles.eventMonth}>{MONTHS_SHORT[Number(e.fecha.slice(5, 7)) - 1]}</span>
                  </span>
                  <span className={styles.rowText}>
                    <span className={styles.rowTitle}>{e.concepto}</span>
                    {e.fuente !== 'VENTAS_ESTIMADAS' && <span className={styles.rowSub}>{FUENTE_LABEL[e.fuente]}</span>}
                  </span>
                  <span className={styles.rowEnd}>
                    <Money value={e.monto} sign="always" className={e.monto > 0 ? styles.amountPos : undefined} />
                    {e.certeza !== 'ALTA' && <Pill tone={CERTEZA_TONE[e.certeza]}>{CERTEZA_LABEL[e.certeza]}</Pill>}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </motion.section>
      </motion.div>

      <BottomSheet open={ajustes} onClose={() => setAjustes(false)} title="Ajustes de caja">
        <div style={{ display: 'grid', gap: 14, padding: '0 0 16px' }}>
          <label className={styles.field}>
            Régimen laboral (cambia la gratificación y la CTS)
            <select
              className={styles.select}
              style={{ height: 44 }}
              value={a.business.regimenLaboral}
              onChange={(e) => setOverride(a.business.id, { regimenLaboral: e.target.value as RegimenLaboral })}
            >
              {(Object.keys(REGIMEN_LABORAL_LABEL) as RegimenLaboral[]).map((r) => (
                <option key={r} value={r}>
                  {REGIMEN_LABORAL_LABEL[r]}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            Colchón mínimo de caja (S/)
            <input className={styles.input} inputMode="decimal" value={colchon} onChange={(e) => setColchon(e.target.value)} />
          </label>
          <p className={styles.muted}>Por defecto es una semana de tus egresos promedio.</p>
          <Button
            size="lg"
            icon="check"
            onClick={() => {
              const v = Number(colchon.replace(/[^\d.]/g, ''))
              if (v > 0) setOverride(a.business.id, { colchonCaja: v })
              setAjustes(false)
            }}
          >
            Guardar
          </Button>
          <Button size="lg" variant="text" onClick={() => { setOverride(a.business.id, { colchonCaja: undefined, regimenLaboral: undefined }); setAjustes(false) }}>
            Volver a los valores de ejemplo
          </Button>
        </div>
      </BottomSheet>
    </div>
  )
}
