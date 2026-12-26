import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { BottomSheet } from '../components/BottomSheet'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { TopBar } from '../components/TopBar'
import propios from '../components/zen/Caja.module.css'
import { CajaPorMes } from '../components/zen/CajaPorMes'
import { LessonCard, Money, NoDemoData, SectionHead } from '../components/zen'
import styles from '../components/zen/zen.module.css'
import { REGIMEN_LABORAL_LABEL } from '../domain/calendar'
import { diasHastaFinDeMes, type GrupoCaja, mesesDeCaja, resumenProyeccion, seCuenta } from '../domain/cajaMeses'
import { tramoBajoColchon } from '../domain/cashflow'
import type { RegimenLaboral } from '../domain/types'
import { addDays, diffDays, fmtDiaTexto, fmtSolesCorto } from '../domain/util'
import { HOY } from '../config/demo'
import { track } from '../lib/analytics'
import { businessName } from '../data/businesses'
import { MONTHS } from '../lib/format'
import { fadeUp, staggerContainer } from '../lib/motion'
import { useApp } from '../state/context'
import { guardarProyeccion, marcarHito, setOverride } from '../state/demoStore'
import { useCaja, useZen } from '../state/useZen'

/** La proyección llega hasta el final del mes subsiguiente: meses completos, para compararlos con los pasados. */
const DIAS = diasHastaFinDeMes(HOY, 2)

const GRUPO: Record<GrupoCaja, { label: string; detalle: string; icon: string }> = {
  ventas: { label: 'Tus ventas', detalle: 'Según tu historial', icon: 'storefront' },
  cobros: { label: 'Facturas por cobrar', detalle: 'Las que aún no vencen', icon: 'receipt_long' },
  efectivo: { label: 'Efectivo por depositar', detalle: 'De tus cierres de caja', icon: 'payments' },
  mercaderia: { label: 'Mercadería', detalle: 'Compras y proveedores', icon: 'inventory_2' },
  equipo: { label: 'Tu equipo', detalle: 'Sueldos, gratificación y CTS', icon: 'groups' },
  fijos: { label: 'Pagos fijos', detalle: 'Los que se repiten cada mes', icon: 'event_repeat' },
  sunat: { label: 'SUNAT', detalle: 'Impuestos y EsSalud', icon: 'account_balance' },
}

/** F-06 · Caja: lo que tienes hoy, lo que entró cada mes y toda la proyección en pocas cifras. */
export function Caja() {
  const { business, hideBalances } = useApp()
  const { a } = useZen()
  const caja = useCaja(DIAS)
  const [ajustes, setAjustes] = useState(false)
  const [colchon, setColchon] = useState('')
  const businessId = a?.business.id

  // Camino de aprendizaje: «Mira tu caja de los próximos meses»
  useEffect(() => {
    if (businessId) marcarHito(businessId, 'caja')
  }, [businessId])
  const alerta = caja?.alerta
  // Métricas: la vista de caja (sin montos) y la proyección a 7 días para medir su error después
  useEffect(() => {
    if (!businessId || !caja) return
    track('caja_vista', { horizonte: DIAS, alerta: !!alerta, dias_a_alerta: alerta ? diffDays(HOY, alerta.fecha) : -1 })
    const punto = caja.serie.find((p) => p.fecha === addDays(HOY, 7))
    if (punto) guardarProyeccion(businessId, punto.base)
  }, [businessId]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!a || !caja) {
    return (
      <div className="z-page">
        <TopBar title="Caja" subtitle={businessName(business)} backTo="/negocio" />
        <div className="z-container z-gutter">
          <NoDemoData feature="La proyección de caja" />
        </div>
      </div>
    )
  }

  const f = (v: number) => (hideBalances ? 'S/\u00A0••••' : fmtSolesCorto(Math.round(v)))
  const meses = mesesDeCaja(a, caja, HOY)
  const r = resumenProyeccion(caja)
  const mover = caja.acciones.find((ac) => ac.id === 'mover' && !ac.disabled)
  const fin = caja.serie[caja.serie.length - 1].fecha
  const hasta = `${Number(fin.slice(8, 10))} de ${MONTHS[Number(fin.slice(5, 7)) - 1].toLowerCase()}`
  // Hoy: lo que ya entró y salió de tus cuentas
  const deHoy = a.movements.filter((m) => m.fecha.startsWith(HOY))
  const entroHoy = deHoy.filter((m) => m.monto > 0).reduce((t, m) => t + m.monto, 0)
  const salioHoy = deHoy.filter((m) => m.monto < 0).reduce((t, m) => t - m.monto, 0)
  // Sin plata: el primer día en negativo; justa: el primer día bajo una semana de gastos
  const sinPlata = alerta?.cruza === 'CERO'
  const desde = alerta && ((sinPlata ? caja.serie.find((p) => p.base < 0)?.fecha : tramoBajoColchon(caja.serie, caja.colchon)?.desde) ?? alerta.fecha)
  const pesimista = Math.min(...caja.serie.map((p) => p.pesimista))
  // Fechas seguras de cobros y pagos (las estimaciones por semana ya están en los totales)
  const fechas = caja.eventos.filter((e) => seCuenta(e) && e.fuente !== 'VENTAS_ESTIMADAS' && e.fuente !== 'COMPRAS_ESTIMADAS')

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
        <motion.section className={styles.hero} variants={fadeUp} aria-label="Tu caja hoy">
          <p className={styles.heroLabel}>Hoy tienes en caja</p>
          <p className={styles.heroAmount}>
            <Money value={a.saldoActual} animated />
          </p>
          <p className={styles.heroMeta}>
            {deHoy.length ? `Hoy entró ${f(entroHoy)} y salió ${f(salioHoy)}.` : 'Hoy todavía no hay movimientos.'}
          </p>
          <div className={propios.aviso} data-estado={alerta ? (sinPlata ? 'falta' : 'justo') : 'bien'} role={alerta ? 'alert' : undefined}>
            <Icon name={alerta ? 'warning' : 'verified'} size={22} />
            {alerta && desde ? (
              <>
                <strong>
                  {sinPlata ? 'Te quedarías sin plata' : 'Queda justa'} desde el {fmtDiaTexto(desde)}
                </strong>
                <span>
                  El {fmtDiaTexto(alerta.fecha)} bajaría a {f(alerta.saldo)}
                  {alerta.motivos.length ? ` por ${alerta.motivos.join(' y ')}` : ''}.
                  {/* Si más adelante baja todavía más, también se dice */}
                  {caja.minimo.base < alerta.saldo - 1 && ` Lo más bajo: ${f(caja.minimo.base)} el ${fmtDiaTexto(caja.minimo.fecha)}.`}
                </span>
              </>
            ) : (
              <>
                <strong>Te alcanza hasta el {hasta}</strong>
                <span>Siempre te queda más de una semana de gastos ({f(caja.colchon)}).</span>
              </>
            )}
          </div>
        </motion.section>

        <motion.section className={styles.section} variants={fadeUp}>
          <SectionHead title="Lo que entra cada mes" />
          <div className={styles.card}>
            <CajaPorMes meses={meses} />
          </div>
        </motion.section>

        <motion.section className={styles.section} variants={fadeUp}>
          <SectionHead title="Lo que viene" hint={`Hasta el ${hasta}`} />
          <div className={styles.card}>
            <div className={propios.resumen}>
              {([['entra', 'Entraría', r.entra], ['sale', 'Saldría', r.sale]] as const).map(([tipo, titulo, lineas]) => (
                <div key={tipo} className={propios.grupo} data-tipo={tipo}>
                  <h3 className={propios.grupoTitulo}>
                    {titulo}
                    <strong>{f(lineas.reduce((t, l) => t + l.monto, 0))}</strong>
                  </h3>
                  {lineas.map((l) => (
                    <div key={l.id} className={propios.linea}>
                      <span className={propios.lineaIcono}>
                        <Icon name={GRUPO[l.id].icon} size={20} />
                      </span>
                      <span className={propios.lineaTexto}>
                        {GRUPO[l.id].label}
                        <small>{GRUPO[l.id].detalle}</small>
                      </span>
                      <span className={propios.lineaMonto}>{f(l.monto)}</span>
                    </div>
                  ))}
                </div>
              ))}
              <p className={`${propios.grupo} ${propios.grupoTitulo} ${propios.final}`}>
                Terminarías con
                <strong>{f(caja.serie[caja.serie.length - 1].base)}</strong>
              </p>
            </div>
          </div>
          {r.vencido > 0 && (
            <Link to="/cobrar" className={`${styles.row} ${styles.rowWrap}`} data-ripple="">
              <span className={`${styles.rowIcon} ${styles.toneWarning}`}>
                <Icon name="payments" size={20} />
              </span>
              <span className={styles.rowText}>
                <span className={styles.rowTitle}>Te deben {f(r.vencido)} ya vencidos</span>
                <span className={styles.rowSub}>No los cuento hasta que te paguen.</span>
              </span>
              <Icon name="chevron_right" size={20} />
            </Link>
          )}
          {mover && (
            <div className={`${styles.row} ${styles.rowWrap}`}>
              <span className={`${styles.rowIcon} ${styles.toneViolet}`}>
                <Icon name="event_repeat" size={20} />
              </span>
              <span className={styles.rowText}>
                <span className={styles.rowTitle}>{mover.texto}</span>
                <span className={styles.rowSub}>Así tu caja respira. Coordínalo con tu proveedor.</span>
              </span>
            </div>
          )}
          <div>
            {fechas.length > 0 && (
              <details className={styles.explica}>
                <summary>
                  Ver fechas de cobros y pagos
                  <Icon name="expand_more" size={18} />
                </summary>
                <ul className={propios.fechas}>
                  {fechas.map((e, i) => (
                    <li key={`${e.fecha}-${i}`}>
                      <time dateTime={e.fecha}>{fmtDiaTexto(e.fecha)}</time>
                      <span>{e.concepto}</span>
                      <strong className={e.monto > 0 ? styles.amountPos : undefined}>
                        {e.monto > 0 ? '+' : '−'}
                        {f(Math.abs(e.monto))}
                      </strong>
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <details className={styles.explica}>
              <summary>
                ¿Cómo lo calculo?
                <Icon name="expand_more" size={18} />
              </summary>
              <p>
                Parto de lo que tienes hoy. Sumo lo que vendes en un día normal (promedio de tus últimas 8 semanas) y las facturas que aún no vencen. Resto tus compras, pagos fijos, sueldos e impuestos.
              </p>
              <p>
                {pesimista < 0
                  ? `Si te tocan semanas flojas de ventas, te faltarían ${f(-pesimista)} para cubrir tus pagos.`
                  : `Si te tocan semanas flojas de ventas, podría bajar hasta ${f(pesimista)}.`}
              </p>
            </details>
          </div>
        </motion.section>

        <LessonCard id="L08" />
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
