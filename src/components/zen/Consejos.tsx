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

/** Con más texto que esto, el porqué se muestra en dos líneas con «Ver por qué». */
const DATO_LARGO = 120

/** La cifra que resume el consejo, en grande. */
function Cifra({ consejo, grande }: { consejo: Consejo; grande?: boolean }) {
  const { hideBalances } = useApp()
  const c = consejo.cifra
  if (!c) return null
  // Soles redondos: en un consejo importa el orden de magnitud, no los céntimos
  const valor = c.monto === undefined ? c.texto : hideBalances ? 'S/ ••••' : fmtSolesCorto(c.monto)
  return (
    <p className={grande ? styles.cifraGrande : styles.cifra}>
      <strong className={styles.cifraValor}>{valor}</strong>
      <span className={styles.cifraEtiqueta}>{c.etiqueta}</span>
    </p>
  )
}

/**
 * Un consejo, solo para informar: cuándo, lo que pasa, la cifra que lo resume y el porqué. No lleva
 * botones: el dueño decide qué hacer. `destacado` es la tarjeta de arriba: lo más importante ahora.
 */
export function ConsejoCard({ consejo, destacado = false }: { consejo: Consejo; destacado?: boolean }) {
  const [abierto, setAbierto] = useState(false)
  const largo = !destacado && consejo.dato.length > DATO_LARGO
  return (
    <motion.article className={destacado ? styles.destacado : styles.card} data-tono={consejo.tono} variants={fadeUp} aria-label={consejo.titulo}>
      <div className={styles.cabeza}>
        <span className={styles.icon} aria-hidden>
          <Icon name={consejo.icon} size={destacado ? 24 : 20} fill />
        </span>
        <span className={styles.meta}>
          {destacado && <span className={styles.kicker}>Lo más importante ahora</span>}
          <span className={styles.cuando}>{consejo.cuando}</span>
        </span>
      </div>

      <h3 className={styles.titulo}>{consejo.titulo}</h3>
      <Cifra consejo={consejo} grande={destacado} />
      <p className={styles.dato} data-recortado={(largo && !abierto) || undefined}>
        {consejo.dato}
      </p>
      {largo && (
        <button type="button" className={styles.verMas} onClick={() => setAbierto(!abierto)} aria-expanded={abierto}>
          {abierto ? 'Ver menos' : 'Ver por qué'}
          <Icon name={abierto ? 'expand_less' : 'expand_more'} size={18} />
        </button>
      )}
    </motion.article>
  )
}

/**
 * Zenity consejero (Inicio): arriba lo más importante ahora y debajo el resto, en una sola lista
 * ordenada por importancia. Son informativos: cada uno trae su cifra y su porqué.
 */
export function Consejero() {
  const lista = useConsejos()
  if (!lista) return null
  // Lo más importante: el consejo de mayor prioridad que no es una buena noticia
  const principal = lista.find((c) => c.tono !== 'bien') ?? null
  const resto = lista.filter((c) => c !== principal)

  return (
    <section className={styles.consejero} aria-label="Tus consejos" data-tour="consejos">
      {FEATURES.decisionSemana && <DecisionSemana />}

      <motion.div className={styles.intro} variants={fadeUp}>
        <h2 className={styles.introTitle}>Tus consejos de hoy</h2>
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

/** Resumen de «¿Dónde ganas y dónde pierdes?» para Mi negocio (o el periodo que se le pase). */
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
