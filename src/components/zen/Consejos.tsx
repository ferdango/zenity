import { motion } from 'motion/react'
import { useState } from 'react'
import { Link } from 'react-router'
import { type Consejo, resumenConsejero } from '../../domain/consejos'
import type { Rentabilidad } from '../../domain/rentabilidad'
import { fmtSolesCorto } from '../../domain/util'
import { FEATURES } from '../../lib/features'
import { fadeUp } from '../../lib/motion'
import { useApp } from '../../state/context'
import { useConsejos, useRentabilidad } from '../../state/useZen'
import { Icon } from '../Icon'
import { DecisionSemana } from './DecisionSemana'
import { Money } from './index'
import styles from './Consejos.module.css'

/** La cifra que resume el aviso, en grande. */
function Cifra({ consejo, grande }: { consejo: Consejo; grande?: boolean }) {
  const { hideBalances } = useApp()
  const c = consejo.cifra
  if (!c) return null
  // Soles redondos: en un aviso importa el orden de magnitud, no los céntimos
  const valor = c.monto === undefined ? c.texto : hideBalances ? 'S/ ••••' : fmtSolesCorto(c.monto)
  return (
    <p className={grande ? styles.cifraGrande : styles.cifra}>
      <strong className={styles.cifraValor}>{valor}</strong>
      <span className={styles.cifraEtiqueta}>{c.etiqueta}</span>
    </p>
  )
}

/**
 * Un aviso de Zenity, corto y simple: cuándo, qué pasa, la cifra y qué hacer en una frase. El porqué
 * queda a un toque («¿Por qué?»). Es informativo: no lleva botones. `destacado` es el de arriba.
 */
export function ConsejoCard({ consejo, destacado = false }: { consejo: Consejo; destacado?: boolean }) {
  const [abierto, setAbierto] = useState(false)
  return (
    <motion.article className={destacado ? styles.destacado : styles.card} data-tono={consejo.tono} variants={fadeUp} aria-label={consejo.titulo}>
      <div className={styles.cabeza}>
        <span className={styles.icon} aria-hidden>
          <Icon name={consejo.icon} size={destacado ? 24 : 20} fill />
        </span>
        <span className={styles.meta}>
          {destacado && <span className={styles.kicker}>Lo más importante</span>}
          <span className={styles.cuando}>{consejo.cuando}</span>
        </span>
      </div>

      <h3 className={styles.titulo}>{consejo.titulo}</h3>
      <Cifra consejo={consejo} grande={destacado} />
      <p className={styles.indicacion}>
        <Icon name="arrow_forward" size={18} />
        <span>{consejo.indicacion}</span>
      </p>
      {abierto && <p className={styles.dato}>{consejo.dato}</p>}
      <button type="button" className={styles.verMas} onClick={() => setAbierto(!abierto)} aria-expanded={abierto}>
        {abierto ? 'Ocultar' : '¿Por qué?'}
        <Icon name={abierto ? 'expand_less' : 'expand_more'} size={18} />
      </button>
    </motion.article>
  )
}

/**
 * «Necesito tu respuesta»: lo que solo el dueño puede contestar (confirmar pagos, revisar dudas,
 * terminar de configurar). Son pasos de un proceso, por eso cada uno lleva directo a responder.
 */
export function TusRespuestas() {
  const lista = useConsejos()
  const tareas = lista?.filter((c) => c.tuRespuesta) ?? []
  if (!tareas.length) return null
  return (
    <motion.section className={styles.tareas} variants={fadeUp} aria-label="Necesito tu respuesta">
      <h2 className={styles.introTitle}>Necesito tu respuesta</h2>
      <div className={styles.tareasLista}>
        {tareas.map((t) => (
          <Link key={t.id} to={t.opciones[0]?.to ?? '/inicio'} className={styles.tarea} data-ripple="">
            <span className={styles.tareaIcon} aria-hidden>
              <Icon name={t.icon} size={22} />
            </span>
            <span className={styles.tareaTexto}>
              <strong>{t.titulo}</strong>
              <span>{t.indicacion}</span>
            </span>
            <Icon name="chevron_right" size={22} />
          </Link>
        ))}
      </div>
    </motion.section>
  )
}

/**
 * Zenity asesor (Hoy): «Lo que va pasando», un aviso por tarjeta, ordenados por importancia. Arriba
 * lo más importante. Lo que necesita la respuesta del dueño va aparte, en «Necesito tu respuesta».
 */
export function Consejero() {
  const todos = useConsejos()
  if (!todos) return null
  const lista = todos.filter((c) => !c.tuRespuesta)
  // Lo más importante: el aviso de mayor prioridad que no es una buena noticia
  const principal = lista.find((c) => c.tono !== 'bien') ?? null
  const resto = lista.filter((c) => c !== principal)

  return (
    <section className={styles.consejero} aria-label="Lo que va pasando" data-tour="consejos">
      {FEATURES.decisionSemana && <DecisionSemana />}

      <motion.div className={styles.intro} variants={fadeUp}>
        <h2 className={styles.introTitle}>Lo que va pasando</h2>
        <p className={styles.introText}>{resumenConsejero(lista)}</p>
      </motion.div>

      {principal && <ConsejoCard consejo={principal} destacado />}
      {resto.map((c) => (
        <ConsejoCard key={c.id} consejo={c} />
      ))}

      {!lista.length && (
        <div className={styles.vacio}>
          <Icon name="verified" size={32} fill />
          Todo en orden. Te aviso apenas vea algo.
        </div>
      )}
    </section>
  )
}

/** Resumen de «¿Dónde ganas y dónde pierdes?» para Mi dinero (o el periodo que se le pase). */
export function DondeGanasResumen({ datos }: { datos?: Rentabilidad | null }) {
  const propio = useRentabilidad()
  const r = datos ?? propio
  if (!r?.mejorOperacion) return null
  const pierde = r.gastoQueMasPierde
  const pesa = r.gastoQueMasPesa
  return (
    <motion.div className={styles.duo} variants={fadeUp}>
      <Link to="/rentabilidad" className={styles.duoItem} data-tono="bien" data-ripple="">
        <span className={styles.duoKicker}>
          <Icon name="emoji_events" size={16} fill />
          Más ganancia te deja
        </span>
        <span className={styles.duoTitulo}>{r.mejorOperacion.label}</span>
        <span className={styles.duoDato}>
          Te dejó <Money value={r.mejorOperacion.utilidad} /> en {r.dias} días
        </span>
      </Link>
      <Link to="/rentabilidad" className={styles.duoItem} data-tono="atencion" data-ripple="">
        <span className={styles.duoKicker}>
          <Icon name="trending_down" size={16} />
          {pierde ? 'Más te hace perder' : 'Tu gasto más grande'}
        </span>
        <span className={styles.duoTitulo}>{(pierde ?? pesa)?.label ?? 'Sin gastos que revisar'}</span>
        <span className={styles.duoDato}>
          {pierde ? (
            <>
              Perdiste <Money value={pierde.perdida} /> en {r.dias} días
            </>
          ) : pesa ? (
            `S/ ${Math.round(pesa.por100)} de cada S/ 100 vendidos`
          ) : null}
        </span>
      </Link>
    </motion.div>
  )
}
