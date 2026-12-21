import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Link } from 'react-router'
import { type Consejo, MOMENTO_LABEL, type Momento, porMomento, resumenConsejero } from '../../domain/consejos'
import { fmtSolesCorto } from '../../domain/util'
import { FEATURES } from '../../lib/features'
import { fadeUp } from '../../lib/motion'
import { readStorage, writeStorage } from '../../lib/storage'
import { useApp } from '../../state/context'
import { useConsejos, useRentabilidad } from '../../state/useZen'
import { Button } from '../Button'
import { Icon } from '../Icon'
import { SegmentedTabs } from '../SegmentedTabs'
import { DecisionSemana } from './DecisionSemana'
import { Money } from './index'
import styles from './Consejos.module.css'

const ORDEN: Momento[] = ['ahora', 'prevenir', 'oportunidad']
const CLAVE_POSPUESTOS = 'zenity.consejosPospuestos'
type Filtro = 'todos' | Momento
const FILTRO_CORTO: Record<Momento, string> = { ahora: 'Hoy', prevenir: 'Prevenir', oportunidad: 'Ganar' }
/** Con más texto que esto, el porqué se muestra en dos líneas con «Ver por qué». */
const DATO_LARGO = 120

/** Consejos que el dueño pospuso («Ahora no»), por negocio. Vuelven con «Mostrar» o al reiniciar la demo. */
function usePospuestos(businessId: string) {
  const [todos, setTodos] = useState<Record<string, string[]>>(() => readStorage(CLAVE_POSPUESTOS, {}))
  const lista = todos[businessId] ?? []
  const guardar = (ids: string[]) => {
    const next = { ...todos, [businessId]: ids }
    setTodos(next)
    writeStorage(CLAVE_POSPUESTOS, next)
  }
  return { pospuestos: new Set(lista), posponer: (id: string) => guardar([...lista, id]), restaurar: () => guardar([]) }
}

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
 * Un consejo: cuándo, lo que pasa, la cifra que lo resume, el porqué y qué puedes hacer. `destacado`
 * es la tarjeta de arriba: lo más importante ahora.
 */
export function ConsejoCard({ consejo, onPosponer, destacado = false }: { consejo: Consejo; onPosponer?: () => void; destacado?: boolean }) {
  const [abierto, setAbierto] = useState(false)
  const efecto = consejo.opciones.find((o) => o.efecto)?.efecto
  const largo = !destacado && consejo.dato.length > DATO_LARGO
  const puedePosponer = onPosponer && !consejo.tuRespuesta && consejo.tono !== 'riesgo'
  return (
    <motion.article
      layout
      className={destacado ? styles.destacado : styles.card}
      data-tono={consejo.tono}
      variants={fadeUp}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.18 } }}
      aria-label={consejo.titulo}
    >
      <div className={styles.cabeza}>
        <span className={styles.icon} aria-hidden>
          <Icon name={consejo.icon} size={destacado ? 24 : 20} fill />
        </span>
        <span className={styles.meta}>
          {destacado && <span className={styles.kicker}>Lo más importante ahora</span>}
          <span className={styles.cuando}>{consejo.cuando}</span>
          {consejo.tuRespuesta && (
            <span className={styles.respuesta}>
              <Icon name="help" size={14} />
              Necesito tu respuesta
            </span>
          )}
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

      {efecto && (
        <span className={styles.efecto}>
          <Icon name="trending_up" size={16} />
          {efecto}
        </span>
      )}
      <div className={styles.opciones}>
        {consejo.opciones.map((o, i) => (
          <Button key={o.to + o.label} size={destacado && i === 0 ? 'md' : 'sm'} variant={i === 0 ? 'filled' : 'tonal'} to={o.to} className={destacado && i === 0 ? styles.principal : undefined}>
            {o.label}
          </Button>
        ))}
        {puedePosponer && (
          <Button size="sm" variant="text" className={styles.cerrar} onClick={onPosponer}>
            Ahora no
          </Button>
        )}
      </div>
    </motion.article>
  )
}

/**
 * Zenity consejero (Inicio): arriba lo más importante ahora; abajo el resto, que se filtra por momento
 * (Ahora · Prevenir · Ganar más). Cada consejo trae su cifra, su porqué y qué hacer.
 */
export function Consejero() {
  const { business } = useApp()
  const lista = useConsejos()
  const { pospuestos, posponer, restaurar } = usePospuestos(business.id)
  const [filtro, setFiltro] = useState<Filtro>('todos')
  if (!lista) return null
  const visibles = lista.filter((c) => !pospuestos.has(c.id))
  // Lo más importante: el consejo de mayor prioridad que no es una buena noticia
  const principal = visibles.find((c) => c.tono !== 'bien') ?? null
  const resto = visibles.filter((c) => c !== principal)
  const grupos = porMomento(resto)
  const tabs = [
    { id: 'todos' as Filtro, label: `Todo ${resto.length}` },
    ...ORDEN.filter((m) => grupos[m].length).map((m) => ({ id: m as Filtro, label: `${FILTRO_CORTO[m]} ${grupos[m].length}` })),
  ]
  const activo: Filtro = filtro !== 'todos' && !grupos[filtro].length ? 'todos' : filtro
  const momentos = activo === 'todos' ? ORDEN : [activo]
  const ocultos = lista.length - visibles.length

  return (
    <section className={styles.consejero} aria-label="Tus consejos" data-tour="consejos">
      {FEATURES.decisionSemana && <DecisionSemana />}

      <motion.div className={styles.intro} variants={fadeUp}>
        <h2 className={styles.introTitle}>Tus consejos de hoy</h2>
        <p className={styles.introText}>{resumenConsejero(visibles)}</p>
      </motion.div>

      <AnimatePresence initial={false}>{principal && <ConsejoCard key={principal.id} consejo={principal} destacado onPosponer={() => posponer(principal.id)} />}</AnimatePresence>

      {resto.length > 0 && (
        <motion.div variants={fadeUp} className={styles.filtros}>
          <SegmentedTabs tabs={tabs} value={activo} onChange={setFiltro} label="Filtrar consejos" stretch tone="primary" />
        </motion.div>
      )}

      {momentos.map((m) =>
        grupos[m].length ? (
          <div key={m} className={styles.grupo}>
            <div className={styles.grupoHead}>
              <h2 className={styles.grupoTitle} data-m={m}>
                {MOMENTO_LABEL[m].titulo}
              </h2>
              <span className={styles.grupoHint}>{MOMENTO_LABEL[m].detalle}</span>
            </div>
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

      {ocultos > 0 && (
        <button type="button" className={styles.pospuestos} onClick={restaurar}>
          <Icon name="visibility" size={18} />
          Pospusiste {ocultos} consejo{ocultos === 1 ? '' : 's'} · Mostrar
        </button>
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
