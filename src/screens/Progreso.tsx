import { AnimatePresence, motion } from 'motion/react'
import { FEATURES } from '../lib/features'
import { type CSSProperties, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { BottomSheet } from '../components/BottomSheet'
import { BrandPattern } from '../components/BrandPattern'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { TopBar } from '../components/TopBar'
import { NoDemoData, ProgressBar } from '../components/zen'
import { LESSONS } from '../config/lessons'
import { preguntaDe } from '../config/quiz'
import { businessName } from '../data/businesses'
import type { Indicador, UnidadId } from '../domain/indicadores'
import type { Paso, Unidad } from '../domain/progreso'
import { celebrateFrom } from '../lib/celebrate'
import { haptic } from '../lib/haptics'
import { ease, fadeUp, spring, staggerContainer } from '../lib/motion'
import { SIMBOLO_MASK } from '../lib/marcaPath'
import { useApp } from '../state/context'
import { registrarLeccion } from '../state/demoStore'
import { useIndicadores, useLecciones, useProgreso, useTuSemana } from '../state/useZen'
import styles from './Progreso.module.css'

const ICONO_TAREA: Record<string, string> = {
  conectar: 'link',
  permisos: 'verified_user',
  revisar: 'fact_check',
  sueldo: 'savings',
  recordar: 'chat',
  promesa: 'event',
  negocio: 'storefront',
  caja: 'monitoring',
  sunat: 'account_balance',
  resultados: 'receipt_long',
}

/** Abre un paso del camino: la microlección en una hoja o la pantalla donde se hace la tarea. */
function useAbrirPaso(onLeccion: (p: Paso) => void) {
  const navigate = useNavigate()
  return (paso: Paso) => {
    haptic('tap')
    if (paso.tipo === 'leccion') onLeccion(paso)
    else if (paso.to) navigate(paso.to)
  }
}

/**
 * «Tu camino financiero»: el avance del dueño como un curso. Cada unidad junta tareas reales de la
 * app con una microlección y su pregunta de práctica. Las unidades se desbloquean en orden.
 */
export function Progreso() {
  const { business } = useApp()
  const p = useProgreso()
  const ind = useIndicadores()
  const [leccion, setLeccion] = useState<Paso | null>(null)
  const abrirPaso = useAbrirPaso(setLeccion)
  const siguiente = p.siguiente?.paso

  return (
    <div className="z-page" style={{ '--simbolo': SIMBOLO_MASK } as CSSProperties}>
      <BrandPattern />
      <TopBar title="Aprende" subtitle={`Tu camino · ${businessName(business)}`} hideBack />
      <motion.div className={`z-container ${styles.page}`} variants={staggerContainer(0.06)} initial="hidden" animate="show">
        <motion.section className={styles.resumen} variants={fadeUp}>
          <div className={styles.nivelFila}>
            <span className={styles.nivelBadge}>
              <Icon name="workspace_premium" size={26} fill />
            </span>
            <span className={styles.nivelTexto}>
              <span className={styles.nivelKicker}>Nivel {p.nivel.numero}</span>
              <strong>{p.nivel.nombre}</strong>
            </span>
            <span className={styles.xpTotal}>{p.xp} XP</span>
          </div>
          <ProgressBar value={p.nivel.pct} label="Avance al siguiente nivel" />
          <span className={styles.nivelFalta}>
            {p.nivel.hasta === null ? 'Llegaste al nivel más alto' : `Te faltan ${p.nivel.faltan} XP para el nivel ${p.nivel.numero + 1}`}
          </span>
          <div className={styles.stats}>
            <span className={styles.stat} data-activa={p.rachaHoy || undefined}>
              <Icon name="local_fire_department" size={22} fill />
              <span>
                <strong>{p.racha} días</strong>
                <small>{p.rachaHoy ? 'de racha' : 'Haz una tarea hoy'}</small>
              </span>
            </span>
            <span className={styles.stat} data-activa={p.metaCumplida || undefined}>
              <Icon name="bolt" size={22} fill />
              <span>
                <strong>
                  {Math.min(p.xpHoy, p.meta)}/{p.meta} XP
                </strong>
                <small>{p.metaCumplida ? 'Meta cumplida' : 'Meta de hoy'}</small>
              </span>
            </span>
          </div>
          {/* Una sola fila: lo que ya puede reclamar resalta; si no hay nada, las dos van discretas */}
          <div className={styles.accesos}>
            <Link
              to="/recompensas"
              className={styles.acceso}
              data-principal={p.porReclamar > 0 || undefined}
              data-ripple=""
              aria-label={p.porReclamar ? `Reclamar ${p.porReclamar} recompensa${p.porReclamar === 1 ? '' : 's'}` : 'Recompensas'}
            >
              <Icon name="redeem" size={20} />
              {p.porReclamar > 1 ? `${p.porReclamar} recompensas` : p.porReclamar === 1 ? '1 recompensa' : 'Recompensas'}
            </Link>
            <Link to="/tienda" className={styles.acceso} data-ripple="" aria-label={`Tienda de puntos: tienes ${p.puntos} XP para canjear`}>
              <Icon name="storefront" size={20} />
              Tienda
            </Link>
          </div>
        </motion.section>

        <TuSemana xpHoy={p.xpHoy} />

        {!p.unidades.length ? (
          <NoDemoData feature="El camino de aprendizaje" />
        ) : (
          p.unidades.map((u, i) => (
            <UnidadCamino
              key={u.id}
              unidad={u}
              numero={i + 1}
              anterior={p.unidades[i - 1]}
              siguienteId={siguiente?.id}
              indicador={ind?.[u.id as UnidadId]}
              onAbrir={abrirPaso}
            />
          ))
        )}

        {p.unidades.length > 0 && !siguiente && (
          <motion.p className={styles.meta} variants={fadeUp}>
            <Icon name="emoji_events" size={22} fill />
            Completaste todo tu camino. Sigue sumando XP con tus tareas de cada día.
          </motion.p>
        )}
      </motion.div>

      {/* El siguiente paso siempre a un toque, aunque esté más abajo en el camino */}
      {siguiente && (
        <div className={`z-action-bar ${styles.seguir}`}>
          <Button
            size="lg"
            fullWidth
            icon={siguiente.tipo === 'leccion' ? 'school' : (ICONO_TAREA[siguiente.id] ?? 'task_alt')}
            trailingIcon="arrow_forward"
            className={styles.seguirBtn}
            onClick={() => abrirPaso(siguiente)}
          >
            {siguiente.tipo === 'leccion' ? `Lección: ${siguiente.titulo}` : siguiente.titulo}
          </Button>
          <span className={styles.seguirXp}>
            Tu siguiente paso · <Icon name="bolt" size={16} fill />+{siguiente.xp} XP{siguiente.avance ? ' por cada uno' : ''}
          </span>
        </div>
      )}

      <HojaLeccion paso={leccion} onClose={() => setLeccion(null)} />
    </div>
  )
}

function UnidadCamino({
  unidad: u,
  numero,
  anterior,
  siguienteId,
  indicador,
  onAbrir,
}: {
  unidad: Unidad
  numero: number
  anterior?: Unidad
  siguienteId?: string
  /** El número real del negocio que mueve esta unidad */
  indicador?: Indicador
  onAbrir: (p: Paso) => void
}) {
  const { toast } = useApp()
  const bloqueada = u.estado === 'bloqueada'

  const abrir = (paso: Paso) => {
    if (bloqueada && !paso.hecho) {
      haptic('warning')
      toast(`Termina «${anterior?.titulo}» para desbloquear esta unidad`, 'lock')
      return
    }
    onAbrir(paso)
  }

  return (
    <motion.section className={styles.unidad} data-estado={u.estado} variants={fadeUp} aria-label={`Unidad ${numero}: ${u.titulo}`}>
      <header className={styles.unidadHead}>
        <span className={styles.unidadIcon}>
          <Icon name={u.estado === 'completa' ? 'emoji_events' : bloqueada ? 'lock' : u.icon} size={24} fill={u.estado === 'completa'} />
        </span>
        <span className={styles.unidadTexto}>
          <span className={styles.unidadKicker}>
            Unidad {numero} · {u.estado === 'completa' ? 'Completa' : `${u.hechos} de ${u.pasos.length}`}
          </span>
          <strong>{u.titulo}</strong>
          <span className={styles.unidadMeta}>{u.meta}</span>
          {indicador && <DatoNegocio indicador={indicador} />}
          {bloqueada && anterior && (
            <span className={styles.unidadCandado}>
              <Icon name="lock" size={14} />
              Termina la unidad {numero - 1} para abrirla
            </span>
          )}
        </span>
      </header>

      <ol className={styles.pasos}>
        {u.pasos.map((paso) => {
          const actual = paso.id === siguienteId
          const cerrado = bloqueada && !paso.hecho
          return (
            <li key={paso.id} className={styles.paso} data-hecho={paso.hecho || undefined} data-actual={actual || undefined} data-bloqueado={cerrado || undefined}>
              <button
                type="button"
                className={styles.pasoBoton}
                onClick={() => abrir(paso)}
                aria-label={`${paso.titulo}${paso.hecho ? ' (hecho)' : cerrado ? ' (bloqueado)' : `${actual ? ' (siguiente paso)' : ''}, +${paso.xp} XP${paso.avance ? ` por cada uno, ${paso.avance.hechos} de ${paso.avance.total}` : ''}`}`}
                aria-current={actual ? 'step' : undefined}
                data-ripple=""
              >
                <span className={styles.nodo}>
                  <Icon
                    name={paso.hecho ? 'check' : cerrado ? 'lock' : paso.tipo === 'leccion' ? 'school' : (ICONO_TAREA[paso.id] ?? 'task_alt')}
                    size={24}
                    weight={paso.hecho ? 700 : 500}
                  />
                </span>
                <span className={styles.pasoTexto}>
                  {actual && <span className={styles.pasoAhora}>Sigue aquí</span>}
                  <strong>{paso.titulo}</strong>
                  {(paso.hecho || paso.avance || paso.tipo === 'leccion') && (
                    <span className={styles.pasoNota}>{paso.hecho ? 'Hecho' : paso.avance ? `${paso.avance.hechos} de ${paso.avance.total} listos` : 'Lección corta'}</span>
                  )}
                </span>
                {!paso.hecho && !cerrado && (
                  <span className={styles.pasoXp}>
                    +{paso.xp} XP{paso.avance && <small>cada uno</small>}
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ol>
    </motion.section>
  )
}

/** «Tu semana»: lo que aprendiste y lo que mejoró en tus números (cierra el ciclo de la fórmula). */
function TuSemana({ xpHoy }: { xpHoy: number }) {
  const t = useTuSemana()
  // Sin lecciones ni cambios no hay nada que contar todavía
  if (!t || (!t.lecciones && !t.cambios.length)) return null
  return (
    <motion.section className={styles.semana} variants={fadeUp} aria-label="Tu semana">
      <header className={styles.semanaHead}>
        <strong>Tu semana</strong>
        <span>Lo que aprendiste y lo que mejoró</span>
      </header>
      <div className={styles.semanaStats}>
        <span>
          <strong>{t.lecciones}</strong> {t.lecciones === 1 ? 'lección' : 'lecciones'}
        </span>
        {FEATURES.decisionSemana && (
          <span>
            <strong>{t.decisiones}</strong> {t.decisiones === 1 ? 'decisión' : 'decisiones'}
          </span>
        )}
        <span>
          <strong>+{xpHoy}</strong> XP
        </span>
      </div>
      {t.cambios.length ? (
        <ul className={styles.semanaCambios}>
          {t.cambios.map((c) => (
            <li key={c.etiqueta} data-mejoro={c.mejoro || undefined}>
              <Icon name={c.mejoro ? 'trending_up' : 'trending_down'} size={18} />
              <span className={styles.semanaEtiqueta}>{c.etiqueta}</span>
              <span className={styles.semanaValores}>
                {c.antes} → <strong>{c.ahora}</strong>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.semanaVacia}>
          Todavía no cambian tus números. Empieza por <Link to="/inicio">lo que va pasando hoy</Link>.
        </p>
      )}
    </motion.section>
  )
}

/** «Tu negocio: 62% conciliado · meta 90%» con su barra: lo que esta unidad mejora en tus números. */
function DatoNegocio({ indicador: i }: { indicador: Indicador }) {
  return (
    <span className={styles.dato} data-logrado={i.logrado || undefined}>
      <span className={styles.datoTexto}>
        <Icon name={i.logrado ? 'check_circle' : 'insights'} size={16} fill={i.logrado} />
        <span>
          Tu negocio: <strong>{i.texto}</strong> · {i.meta}
        </span>
      </span>
      {i.progreso !== null && (
        <span className={styles.datoBarra} role="progressbar" aria-label="Avance hacia la meta" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(i.progreso * 100)}>
          <span style={{ width: `${Math.round(i.progreso * 100)}%` }} />
        </span>
      )}
    </span>
  )
}

/** Microlección + pregunta de práctica: acertar registra la lección como leída y da su XP. */
function HojaLeccion({ paso, onClose }: { paso: Paso | null; onClose: () => void }) {
  const { business } = useApp()
  const lecciones = useLecciones()
  const [elegida, setElegida] = useState<number | null>(null)
  const navigate = useNavigate()
  const id = paso?.lessonId
  // La pregunta usa los números del negocio (responder la lección no cambia esos números)
  const quiz = id ? preguntaDe(id, lecciones?.context ?? null) : undefined
  const contenido = id && lecciones ? LESSONS[id](lecciones.context) : null
  const acerto = elegida !== null && quiz ? elegida === quiz.correcta : null

  const cerrar = () => {
    setElegida(null)
    onClose()
  }

  const responder = (i: number, el: HTMLElement) => {
    if (!quiz || !id || acerto) return
    setElegida(i)
    if (i === quiz.correcta) {
      haptic('success')
      if (!paso?.hecho) {
        registrarLeccion(business.id, id, 'LEIDA')
        celebrateFrom(el, 26)
      }
    } else haptic('error')
  }

  return (
    <BottomSheet open={!!paso} onClose={cerrar} title={paso?.titulo ?? ''} label="Lección">
      {paso && (
        <div className={styles.leccion}>
          {contenido ? (
            <>
              <p className={styles.leccionCuerpo}>{contenido.cuerpo}</p>
              <p className={styles.leccionAfecta}>
                <Icon name="lightbulb" size={18} />
                <span>{contenido.comoTeAfecta}</span>
              </p>
            </>
          ) : (
            <p className={styles.leccionCuerpo}>{paso.detalle}</p>
          )}

          {quiz && (
            <div className={styles.quiz} role="group" aria-label="Pregunta de práctica">
              <span className={styles.quizKicker}>
                <Icon name="quiz" size={18} /> Practica
              </span>
              <strong className={styles.quizPregunta}>{quiz.pregunta}</strong>
              {quiz.opciones.map((op, i) => (
                <motion.button
                  key={op}
                  type="button"
                  className={styles.opcion}
                  data-estado={elegida === i ? (i === quiz.correcta ? 'bien' : 'mal') : acerto && i === quiz.correcta ? 'bien' : undefined}
                  disabled={!!acerto}
                  onClick={(e) => responder(i, e.currentTarget)}
                  animate={elegida === i && i !== quiz.correcta ? { x: [0, -8, 8, -5, 5, 0] } : { x: 0 }}
                  transition={{ duration: 0.4 }}
                  whileTap={{ scale: 0.98 }}
                >
                  {op}
                </motion.button>
              ))}

              <AnimatePresence mode="wait">
                {acerto !== null && (
                  <motion.div
                    key={acerto ? 'bien' : 'mal'}
                    className={styles.feedback}
                    data-bien={acerto || undefined}
                    initial={{ y: 12, opacity: 0 }}
                    animate={{ y: 0, opacity: 1, transition: { ...spring.snappy } }}
                    exit={{ opacity: 0, transition: { duration: 0.15, ease: ease.accelerate } }}
                  >
                    <strong>
                      <Icon name={acerto ? 'check_circle' : 'cancel'} size={20} fill />
                      {acerto ? (paso.hecho ? 'Correcto. Ya tenías esta lección' : `Correcto. +${paso.xp} XP`) : 'Casi. Mira por qué:'}
                    </strong>
                    <span>{quiz.explicacion}</span>
                    {acerto ? (
                      <>
                        <Button size="lg" fullWidth onClick={cerrar}>
                          Continuar
                        </Button>
                        {/* Del aprendizaje a la acción: aplicarlo en sus propios números */}
                        {contenido?.accion && (
                          <Button
                            size="lg"
                            variant="text"
                            fullWidth
                            trailingIcon="arrow_forward"
                            onClick={() => {
                              cerrar()
                              navigate(contenido.accion.to)
                            }}
                          >
                            Aplícalo: {contenido.accion.label.charAt(0).toLowerCase() + contenido.accion.label.slice(1)}
                          </Button>
                        )}
                      </>
                    ) : (
                      <Button size="lg" variant="tonal" fullWidth onClick={() => setElegida(null)}>
                        Intentar de nuevo
                      </Button>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      )}
    </BottomSheet>
  )
}
