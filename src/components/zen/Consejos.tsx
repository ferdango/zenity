import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Link } from 'react-router'
import { type Consejo, MOMENTO_LABEL, type Momento, porMomento, resumenConsejero } from '../../domain/consejos'
import { fadeUp } from '../../lib/motion'
import { readStorage, writeStorage } from '../../lib/storage'
import { useApp } from '../../state/context'
import { useConsejos, useRentabilidad } from '../../state/useZen'
import { Button } from '../Button'
import { Icon } from '../Icon'
import { DecisionSemana } from './DecisionSemana'
import { Money } from './index'
import styles from './Consejos.module.css'

const ORDEN: Momento[] = ['ahora', 'prevenir', 'oportunidad']
const CLAVE_POSPUESTOS = 'zenity.consejosPospuestos'

/** Consejos que el dueño pospuso («Ahora no»), por negocio. Vuelven al reiniciar la demo. */
function usePospuestos(businessId: string) {
  const [todos, setTodos] = useState<Record<string, string[]>>(() => readStorage(CLAVE_POSPUESTOS, {}))
  const lista = todos[businessId] ?? []
  const posponer = (id: string) => {
    const next = { ...todos, [businessId]: [...lista, id] }
    setTodos(next)
    writeStorage(CLAVE_POSPUESTOS, next)
  }
  return { pospuestos: new Set(lista), posponer }
}

/** Un consejo: lo que pasa, el dato que lo respalda y qué puedes hacer. */
export function ConsejoCard({ consejo, onPosponer }: { consejo: Consejo; onPosponer?: () => void }) {
  const efecto = consejo.opciones.find((o) => o.efecto)?.efecto
  return (
    <motion.article
      layout
      className={styles.card}
      data-tono={consejo.tono}
      variants={fadeUp}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.18 } }}
      aria-label={consejo.titulo}
    >
      <span className={styles.icon} aria-hidden>
        <Icon name={consejo.icon} size={22} fill />
      </span>
      <span className={styles.meta}>
        <span className={styles.cuando}>{consejo.cuando}</span>
        {consejo.tuRespuesta && (
          <span className={styles.respuesta}>
            <Icon name="help" size={14} />
            Necesito tu respuesta
          </span>
        )}
      </span>
      <h3 className={styles.titulo}>{consejo.titulo}</h3>
      <p className={styles.dato}>{consejo.dato}</p>
      <div className={styles.opciones}>
        {efecto && (
          <span className={styles.efecto}>
            <Icon name="trending_up" size={16} />
            {efecto}
          </span>
        )}
        {consejo.opciones.map((o, i) => (
          <Button key={o.to + o.label} size="sm" variant={i === 0 ? 'filled' : 'tonal'} to={o.to}>
            {o.label}
          </Button>
        ))}
        {onPosponer && !consejo.tuRespuesta && consejo.tono !== 'riesgo' && (
          <Button size="sm" variant="text" className={styles.cerrar} onClick={onPosponer}>
            Ahora no
          </Button>
        )}
      </div>
    </motion.article>
  )
}

/**
 * Zenity consejero (Inicio): la decisión de la semana y los consejos agrupados en «Atiende ahora»,
 * «Prevén lo que viene» y «Para ganar más». Cada uno con su dato y qué hacer.
 */
export function Consejero() {
  const { business } = useApp()
  const lista = useConsejos()
  const { pospuestos, posponer } = usePospuestos(business.id)
  if (!lista) return null
  const visibles = lista.filter((c) => !pospuestos.has(c.id))
  const grupos = porMomento(visibles)

  const irA = (m: Momento) => document.getElementById(`consejos-${m}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <section className={styles.consejero} aria-label="Tus consejos" data-tour="consejos">
      <motion.div className={styles.intro} variants={fadeUp}>
        <h2 className={styles.introTitle}>Tus consejos de hoy</h2>
        <p className={styles.introText}>{resumenConsejero(visibles)}</p>
      </motion.div>

      <motion.div className={styles.momentos} variants={fadeUp} role="group" aria-label="Consejos por momento">
        {ORDEN.map((m) => (
          <button key={m} type="button" className={styles.momento} data-m={m} data-ripple="" onClick={() => irA(m)} disabled={!grupos[m].length}>
            <strong>{grupos[m].length}</strong>
            <span>{MOMENTO_LABEL[m].titulo}</span>
          </button>
        ))}
      </motion.div>

      <DecisionSemana />

      {ORDEN.map((m) =>
        grupos[m].length ? (
          <div key={m} id={`consejos-${m}`} className={styles.grupo}>
            <motion.div className={styles.grupoHead} variants={fadeUp}>
              <h2 className={styles.grupoTitle}>{MOMENTO_LABEL[m].titulo}</h2>
              <span className={styles.grupoHint}>{MOMENTO_LABEL[m].detalle}</span>
            </motion.div>
            <AnimatePresence initial={false}>
              {grupos[m].map((c) => (
                <ConsejoCard key={c.id} consejo={c} onPosponer={() => posponer(c.id)} />
              ))}
            </AnimatePresence>
          </div>
        ) : null,
      )}

      {!visibles.length && (
        <div className={styles.vacio}>
          <Icon name="verified" size={32} fill />
          Todo en orden. Te aviso apenas vea algo.
        </div>
      )}
    </section>
  )
}

/** Resumen de «¿Dónde ganas y dónde pierdes?» para Mi negocio. */
export function DondeGanasResumen() {
  const r = useRentabilidad()
  if (!r?.mejorOperacion) return null
  const pierde = r.gastoQueMasPierde
  const pesa = r.gastoQueMasPesa
  return (
    <motion.div className={styles.duo} variants={fadeUp}>
      <Link to="/rentabilidad" className={styles.duoItem} data-tono="bien" data-ripple="">
        <span className={styles.duoKicker}>
          <Icon name="emoji_events" size={16} fill />
          Más utilidad te deja
        </span>
        <span className={styles.duoTitulo}>{r.mejorOperacion.label}</span>
        <span className={styles.duoDato}>
          <Money value={r.mejorOperacion.utilidad} /> de utilidad en 90 días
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
              Perdiste <Money value={pierde.perdida} /> en 90 días
            </>
          ) : pesa ? (
            `S/ ${Math.round(pesa.por100)} de cada S/ 100 vendidos`
          ) : null}
        </span>
      </Link>
    </motion.div>
  )
}
