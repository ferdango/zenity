import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { Button } from '../components/Button'
import { HojasFigura } from '../components/Hojas'
import { Icon } from '../components/Icon'
import { TopBar } from '../components/TopBar'
import { LessonCard, Money, NoDemoData, Pill, SectionHead } from '../components/zen'
import styles from '../components/zen/zen.module.css'
import { HOY } from '../config/demo'
import { businessName } from '../data/businesses'
import { SYNC_EVERY_HOURS } from '../data/sync'
import { type Cobranza, type CobroDetectado, cobrosDetectados, diasPromedioCobro, mensajeCobro, tonoDe, totalCobranzas, tramoDe } from '../domain/collections'
import { abonosDe, tipoCambio } from '../domain/engine'
import { docLabel, vencimientoDe } from '../domain/reconciliation'
import { diffDays, fmtFecha, fmtSolesCorto } from '../domain/util'
import { ease, fadeUp, staggerContainer } from '../lib/motion'
import { useApp } from '../state/context'
import { marcarHito, registrarRecordatorio, responderConciliacion } from '../state/demoStore'
import { useCobranzas, useZen } from '../state/useZen'

const VISIBLES = 4
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const facturas = (c: CobroDetectado) => c.comprobantes.map((f) => docLabel(f)).join(', ')
const conQuien = (c: CobroDetectado) => c.comprobantes[0].nombreContraparte

/**
 * F-05 · Cuentas por cobrar. Zenity lee la cuenta conectada y marca sola cada factura cuyo pago
 * reconoce con 90% o más de confianza; si está menos segura, pregunta. Aquí el dueño ve quién ya
 * pagó, confirma lo dudoso y sabe quién todavía le debe.
 */
export function Cobrar() {
  const { business, toast } = useApp()
  const { a, demo } = useZen()
  const pendientes = useCobranzas()
  const [verTodos, setVerTodos] = useState(false)

  useEffect(() => {
    if (a) marcarHito(a.business.id, 'cobrar')
  }, [a])

  const detectados = useMemo(() => (a ? cobrosDetectados(a, HOY, demo.confirmados) : null), [a, demo.confirmados])

  if (!a || !detectados) {
    return (
      <div className="z-page">
        <TopBar title="Cobros" subtitle={businessName(business)} backTo="/negocio" />
        <div className="z-container z-gutter">
          <NoDemoData feature="La cobranza" />
        </div>
      </div>
    )
  }

  // Si el dueño dijo «no es este pago», esas facturas vuelven a quedar por cobrar
  const rechazados: Cobranza[] = a.matches
    .filter((m) => demo.confirmados[m.id] === 'CONSULTA')
    .flatMap((m) => m.comprobanteIds.map((id) => a.comprobantesById.get(id)))
    .filter((c): c is NonNullable<typeof c> => !!c && c.direccion === 'VENTA' && c.formaPago === 'CREDITO')
    .map((c) => {
      const vencimiento = vencimientoDe(c)
      const dias = diffDays(vencimiento, HOY)
      // En soles: una factura en dólares se convierte al tipo de cambio de hoy
      const monto = c.moneda === 'USD' ? Math.round(c.total * tipoCambio(HOY) * 100) / 100 : c.total
      return { comprobante: c, monto, vencimiento, diasVencidos: dias, tramo: tramoDe(dias) }
    })
  const lista = [...pendientes, ...rechazados].sort((x, y) => y.diasVencidos - x.diasVencidos)
  const total = totalCobranzas(lista)
  const vencidas = lista.filter((c) => c.diasVencidos > 0)

  const mes = HOY.slice(0, 7)
  const delMes = detectados.automaticos.filter((c) => c.movimiento.fecha.startsWith(mes))
  const cobradoMes = delMes.reduce((s, c) => s + c.monto, 0)
  const diasPromedio = diasPromedioCobro(a, mes)
  const visibles = verTodos ? detectados.automaticos : detectados.automaticos.slice(0, VISIBLES)

  // Recordar un cobro: abre WhatsApp con el mensaje listo (el dueño elige el contacto y lo puede editar)
  const recordar = (c: Cobranza) => {
    window.open(`https://wa.me/?text=${encodeURIComponent(mensajeCobro(c, a.business))}`, '_blank', 'noopener')
    registrarRecordatorio(c.comprobante.id, { tono: tonoDe(c.diasVencidos), tramo: c.tramo, canal: 'whatsapp' })
    toast(`Mensaje listo para ${c.comprobante.nombreContraparte}`, 'send')
  }

  const responder = (c: CobroDetectado, respuesta: 'OK' | 'CONSULTA') => {
    responderConciliacion({ businessId: a.business.id, matchId: c.matchId, movementId: c.movimiento.id, regla: c.regla, motivo: c.motivo, respuesta })
    const n = c.comprobantes.length
    toast(
      respuesta === 'OK'
        ? `Listo: ${n === 1 ? 'la factura queda cobrada' : `las ${n} facturas quedan cobradas`}`
        : `Entendido: ${n === 1 ? 'la factura sigue' : 'las facturas siguen'} por cobrar`,
      respuesta === 'OK' ? 'task_alt' : 'undo',
    )
  }

  return (
    <div className="z-page">
      <TopBar title="Cobros" subtitle={businessName(business)} backTo="/negocio" />
      <motion.div className={`z-container ${styles.page}`} variants={staggerContainer(0.05)} initial="hidden" animate="show">
        <motion.section className={styles.hero} data-color="champan" data-hoja="" variants={fadeUp} aria-live="polite">
          <span className={styles.heroLabel}>Te deben</span>
          <Money animated value={total} className={styles.heroAmount} />
          <span className={styles.heroMeta}>
            {lista.length} factura{lista.length === 1 ? '' : 's'} por cobrar
            {vencidas.length > 0 && ` · ${vencidas.length} vencida${vencidas.length === 1 ? '' : 's'} por ${fmtSolesCorto(totalCobranzas(vencidas))}`}
          </span>
        </motion.section>

        {detectados.porConfirmar.length > 0 && (
          <motion.section className={styles.section} variants={fadeUp}>
            <SectionHead title="¿Es este pago?" />
            <div className={styles.list}>
              <AnimatePresence initial={false}>
                {detectados.porConfirmar.map((c) => (
                  <motion.article
                    key={c.matchId}
                    layout
                    exit={{ opacity: 0, height: 0, marginTop: 0, paddingTop: 0, paddingBottom: 0, transition: { duration: 0.3, ease: ease.emphasized } }}
                    style={{ overflow: 'hidden' }}
                    className={`${styles.card} ${styles.soon}`}
                  >
                    <div className={styles.rowPlain}>
                      <span className={`${styles.rowIcon} ${styles.toneWarning}`}>
                        <Icon name="help" size={20} />
                      </span>
                      <span className={styles.rowText}>
                        <span className={styles.rowTitle}>{conQuien(c)}</span>
                        <span className={styles.rowSub}>Llegó el {fmtFecha(c.movimiento.fecha)}</span>
                      </span>
                      <span className={styles.rowEnd}>
                        <Money value={c.monto} sign="always" className={`t-title-m ${styles.amountPos}`} />
                      </span>
                    </div>
                    <p className={styles.small}>{c.motivo}</p>
                    <div className={styles.actions}>
                      <Button size="sm" icon="check" onClick={() => responder(c, 'OK')}>
                        Sí, es este pago
                      </Button>
                      <Button size="sm" variant="text" icon="close" onClick={() => responder(c, 'CONSULTA')}>
                        No es
                      </Button>
                    </div>
                  </motion.article>
                ))}
              </AnimatePresence>
            </div>
          </motion.section>
        )}

        <motion.section className={styles.section} variants={fadeUp}>
          <SectionHead title="Aún no te pagan" hint={vencidas.length ? 'Primero lo más atrasado' : undefined} />
          {lista.length === 0 ? (
            <div className={styles.empty}>
              <HojasFigura size={72} />
              <p className="t-title-m">Nadie te debe</p>
              <p className={styles.muted}>Todas tus facturas están cobradas.</p>
            </div>
          ) : (
            <div className={styles.list}>
              {lista.map((c) => {
                const abonos = abonosDe(a, c.comprobante)
                const rechazado = rechazados.includes(c)
                return (
                  <article key={c.comprobante.id} className={`${styles.card} ${c.diasVencidos > 30 ? styles.urgent : c.diasVencidos > 0 ? styles.soon : styles.calm}`}>
                    <div className={styles.rowPlain}>
                      <span className={`${styles.rowIcon} ${c.diasVencidos > 30 ? styles.toneNegative : c.diasVencidos > 0 ? styles.toneWarning : styles.toneInfo}`}>
                        <Icon name="request_quote" size={20} />
                      </span>
                      <span className={styles.rowText}>
                        <span className={styles.rowTitle}>{c.comprobante.nombreContraparte}</span>
                        <span className={styles.rowSub}>
                          {c.diasVencidos > 0 ? `${c.diasVencidos} días de atraso` : c.diasVencidos === 0 ? 'Vence hoy' : `Vence en ${-c.diasVencidos} días`}
                        </span>
                        <span className={styles.rowSub}>Factura {docLabel(c.comprobante)}</span>
                      </span>
                      <span className={styles.rowEnd}>
                        <Money value={c.monto} className="t-title-m" />
                      </span>
                    </div>
                    {rechazado && <p className={styles.muted}>Dijiste que el pago que encontré no era de esta factura.</p>}
                    {abonos && (
                      <p className={styles.small}>
                        <Pill tone="info" icon="splitscreen">
                          Pago en partes
                        </Pill>{' '}
                        Ya abonó {fmtSolesCorto(abonos.pagado)} de {fmtSolesCorto(abonos.pagado + c.monto)}: faltan <strong>{fmtSolesCorto(c.monto)}</strong>.
                      </p>
                    )}
                    {/* Lo vencido y lo que vence esta semana se recuerda en un toque, con el mensaje ya escrito */}
                    {c.diasVencidos >= -7 && (
                      <div className={styles.actions}>
                        <Button size="sm" variant={c.diasVencidos > 0 ? 'filled' : 'tonal'} icon="send" onClick={() => recordar(c)}>
                          {demo.recordatorios[c.comprobante.id] ? 'Recordarle otra vez' : 'Recordarle por WhatsApp'}
                        </Button>
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          )}
        </motion.section>

        {detectados.automaticos.length > 0 && (
          <motion.section className={styles.section} variants={fadeUp}>
            <SectionHead
              title="Ya te pagaron"
              hint={delMes.length ? `${fmtSolesCorto(cobradoMes)} en ${MESES[Number(mes.slice(5, 7)) - 1]}` : 'Últimos 45 días'}
            />
            {diasPromedio !== null && <p className={styles.muted}>En promedio te pagan a los {diasPromedio} días.</p>}
            <div className={styles.list}>
              {visibles.map((c) => (
                <div key={c.matchId} className={styles.row}>
                  <span className={`${styles.rowIcon} ${styles.tonePositive}`}>
                    <Icon name="task_alt" size={20} />
                  </span>
                  <span className={styles.rowText}>
                    <span className={styles.rowTitle}>{conQuien(c)}</span>
                    <span className={styles.rowSub}>
                      {facturas(c)} · llegó el {fmtFecha(c.movimiento.fecha).slice(0, 5)}
                    </span>
                  </span>
                  <span className={styles.rowEnd}>
                    <Money value={c.monto} sign="always" className={styles.amountPos} />
                  </span>
                </div>
              ))}
            </div>
            {detectados.automaticos.length > VISIBLES && (
              <Button variant="text" icon={verTodos ? 'expand_less' : 'expand_more'} onClick={() => setVerTodos(!verTodos)}>
                {verTodos ? 'Ver menos' : `Ver los ${detectados.automaticos.length}`}
              </Button>
            )}
          </motion.section>
        )}

        <p className={styles.muted}>Reviso tu cuenta BCP cada {SYNC_EVERY_HOURS} horas y marco sola las facturas que ya te pagaron. Si dudo, te pregunto.</p>

        <LessonCard id="L07" />
      </motion.div>
    </div>
  )
}
