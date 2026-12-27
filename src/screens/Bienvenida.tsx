import { motion } from 'motion/react'
import { useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { BottomSheet } from '../components/BottomSheet'
import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { Icon } from '../components/Icon'
import { TopBar } from '../components/TopBar'
import { NoDemoData, Pill, SectionHead } from '../components/zen'
import styles from '../components/zen/zen.module.css'
import { CONSENTIMIENTO_DATOS, FUENTES_DATOS, type FuenteDatos } from '../config/legal'
import { businessName } from '../data/businesses'
import { REGIMEN_NOMBRE, REGIMENES_SUNAT } from '../domain/taxSimulator'
import type { RegimenTributario } from '../domain/types'
import { fmtFecha } from '../domain/util'
import { fadeUp, staggerContainer } from '../lib/motion'
import { useApp } from '../state/context'
import {
  confirmarNegocio,
  inicioCompleto,
  omitirInicio,
  otorgarPermisosDatos,
  permisoActivo,
  restaurarPermisoDato,
  setMejorarZenity,
  setPermisoDato,
} from '../state/demoStore'
import { useZen } from '../state/useZen'

/** El texto completo de la autorización (borrador para revisión legal). */
function TextoLegal() {
  const [abierto, setAbierto] = useState(false)
  return (
    <div className={styles.card}>
      <button type="button" className={styles.toggleRow} onClick={() => setAbierto(!abierto)} aria-expanded={abierto} style={{ padding: 0 }}>
        <span className="t-title-s">Leer la autorización completa</span>
        <Icon name={abierto ? 'expand_less' : 'expand_more'} size={20} />
      </button>
      {abierto && (
        <div style={{ display: 'grid', gap: 8 }}>
          <Pill tone="media" icon="gavel">
            Borrador para revisión legal · {CONSENTIMIENTO_DATOS.version}
          </Pill>
          <span className="t-title-s">{CONSENTIMIENTO_DATOS.titulo}</span>
          {CONSENTIMIENTO_DATOS.parrafos.map((p) => (
            <p key={p} className={styles.small}>
              {p}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}

function FuenteRow({ id, activo, onChange }: { id: FuenteDatos; activo: boolean; onChange: (v: boolean) => void }) {
  const f = FUENTES_DATOS.find((x) => x.id === id)!
  return (
    <label className={`${styles.row} ${styles.rowWrap}`} style={{ cursor: 'pointer' }}>
      <span className={`${styles.rowIcon} ${activo ? styles.tonePositive : ''}`}>
        <Icon name={f.icono} size={20} />
      </span>
      <span className={styles.rowText}>
        <span className={styles.rowTitle}>
          {f.nombre} {f.obligatoria ? '' : <span className={styles.muted}>· opcional</span>}
        </span>
        <span className={styles.rowSub}>{f.detalle}</span>
      </span>
      <input type="checkbox" className={styles.switch} checked={activo} onChange={(e) => onChange(e.target.checked)} aria-label={f.nombre} />
    </label>
  )
}

/**
 * Configuración inicial de un negocio (dos pasos): los permisos para leer sus datos y la
 * confirmación de los datos del negocio (los de SUNAT y cuántas personas trabajan en él).
 */
export function Bienvenida() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { business } = useApp()
  const { a, demo, businessId } = useZen()
  const inicio = demo.inicio[businessId]
  const [paso, setPaso] = useState<'permisos' | 'negocio'>(params.get('paso') === 'negocio' || inicio?.permisos ? 'negocio' : 'permisos')
  const [fuentes, setFuentes] = useState<Record<FuenteDatos, boolean>>({ BCP: true, SIRE: true, DIGITAL: true })
  const [mejorar, setMejorar] = useState(false)
  const [regimen, setRegimen] = useState<RegimenTributario>(a?.business.regimenTributario ?? 'RMT')
  const [eligiendo, setEligiendo] = useState(false)
  const [trabajadores, setTrabajadores] = useState(a?.business.trabajadores ?? 0)

  // Un negocio sin datos de la demo, o ya configurado (sin pedir un paso): directo al inicio
  if (!a || (inicioCompleto(demo, businessId) && !params.get('paso'))) return <Navigate to="/inicio" replace />

  const faltaObligatoria = FUENTES_DATOS.some((f) => f.obligatoria && !fuentes[f.id])
  const volver = params.get('paso') === 'negocio'

  const aceptar = () => {
    otorgarPermisosDatos(businessId, FUENTES_DATOS.filter((f) => fuentes[f.id]).map((f) => f.id), mejorar)
    setPaso('negocio')
    window.scrollTo({ top: 0 })
  }
  const guardarNegocio = () => {
    confirmarNegocio(businessId, { regimenTributario: regimen, trabajadores }, regimen !== a.business.regimenTributario || trabajadores !== a.business.trabajadores)
    if (volver) navigate(-1)
    else navigate('/inicio', { replace: true })
  }
  const ahoraNo = () => {
    omitirInicio(businessId)
    navigate('/inicio', { replace: true })
  }

  return (
    <div className="z-page">
      <TopBar title={paso === 'permisos' ? 'Antes de empezar' : 'Tu negocio'} subtitle={businessName(business)} hideBack={!volver} />
      <motion.div className={`z-container ${styles.page}`} variants={staggerContainer(0.05)} initial="hidden" animate="show" key={paso}>
        {!volver && (
          <motion.div variants={fadeUp} className={styles.actions}>
            <Pill tone={paso === 'permisos' ? 'info' : 'alta'} icon={paso === 'permisos' ? 'lock' : 'check'}>
              1 · Tus datos
            </Pill>
            <Pill tone={paso === 'negocio' ? 'info' : 'neutral'} icon="storefront">
              2 · Tu negocio
            </Pill>
          </motion.div>
        )}

        {paso === 'permisos' ? (
          <>
            <motion.section className={styles.hero} variants={fadeUp}>
              <span className={styles.heroLabel}>Paso 1 de 2</span>
              <span className="t-title-l">Zenity lee tus datos solo con tu permiso</span>
              <span className={styles.heroMeta}>Solo lectura: no movemos tu dinero ni declaramos por ti. Puedes revocar cada permiso cuando quieras.</span>
            </motion.section>
            <motion.div className={styles.list} variants={fadeUp}>
              {FUENTES_DATOS.map((f) => (
                <FuenteRow key={f.id} id={f.id} activo={fuentes[f.id]} onChange={(v) => setFuentes({ ...fuentes, [f.id]: v })} />
              ))}
              <label className={`${styles.row} ${styles.rowWrap}`} style={{ cursor: 'pointer' }}>
                <span className={`${styles.rowIcon} ${mejorar ? styles.toneViolet : ''}`}>
                  <Icon name="database" size={20} />
                </span>
                <span className={styles.rowText}>
                  <span className={styles.rowTitle}>
                    Ayudar a mejorar Zenity <span className={styles.muted}>· opcional</span>
                  </span>
                  <span className={styles.rowSub}>Usamos tus correcciones de categoría, sin tu nombre, RUC ni montos, para categorizar mejor a tu rubro.</span>
                </span>
                <input type="checkbox" className={styles.switch} checked={mejorar} onChange={(e) => setMejorar(e.target.checked)} aria-label="Ayudar a mejorar Zenity" />
              </label>
            </motion.div>
            <motion.div variants={fadeUp}>
              <TextoLegal />
            </motion.div>
            {faltaObligatoria && (
              <motion.p className={styles.bannerWarn} variants={fadeUp}>
                <Icon name="info" size={20} />
                <span>Sin tu cuenta BCP y SUNAT, Zenity no puede conciliar ni proyectar tu caja.</span>
              </motion.p>
            )}
            <motion.div variants={fadeUp} style={{ display: 'grid', gap: 8 }}>
              <Button size="lg" icon="check" disabled={faltaObligatoria} onClick={aceptar}>
                Acepto y continúo
              </Button>
              <Button size="lg" variant="text" onClick={ahoraNo}>
                Ahora no
              </Button>
            </motion.div>
          </>
        ) : (
          <>
            <motion.section className={styles.hero} variants={fadeUp}>
              <span className={styles.heroLabel}>{volver ? 'Ajustes' : 'Paso 2 de 2'}</span>
              <span className="t-title-l">¿Son los datos de tu negocio?</span>
              <span className={styles.heroMeta}>Con ellos calculo tus impuestos y ordeno tus gastos.</span>
            </motion.section>
            <motion.div className={styles.card} variants={fadeUp}>
              <dl className={styles.datosNegocio}>
                {[
                  ['Razón social', a.business.razonSocial],
                  ['RUC', a.business.ruc],
                  ['Rubro', a.business.rubro],
                ].map(([dato, valor]) => (
                  <div key={dato}>
                    <dt>{dato}</dt>
                    <dd>{valor}</dd>
                  </div>
                ))}
                <div>
                  <dt>Régimen</dt>
                  <dd>
                    <button type="button" className={styles.elegir} aria-haspopup="dialog" aria-label={`Régimen: ${REGIMEN_NOMBRE[regimen]}. Cambiar`} onClick={() => setEligiendo(true)}>
                      {REGIMEN_NOMBRE[regimen]}
                      <Icon name="expand_more" size={20} />
                    </button>
                  </dd>
                </div>
                <div>
                  <dt>Trabajadores</dt>
                  <dd className={styles.stepper}>
                    <Button size="sm" variant="tonal" icon="remove" aria-label="Un trabajador menos" disabled={trabajadores === 0} onClick={() => setTrabajadores(trabajadores - 1)} />
                    <span aria-live="polite">{trabajadores}</span>
                    <Button size="sm" variant="tonal" icon="add" aria-label="Un trabajador más" onClick={() => setTrabajadores(trabajadores + 1)} />
                  </dd>
                </div>
              </dl>
            </motion.div>
            {regimen === 'NRUS' && a.business.ruc.startsWith('20') && (
              <p className={styles.bannerWarn} role="status">
                <Icon name="info" size={20} />
                <span>El Nuevo RUS es solo para personas naturales y tu RUC empieza con 20. Confírmalo con tu contador.</span>
              </p>
            )}
            <motion.p className={styles.small} variants={fadeUp} style={{ textAlign: 'center' }}>
              ¿Otro dato no coincide? Corrígelo en SUNAT.
            </motion.p>
            <BottomSheet open={eligiendo} onClose={() => setEligiendo(false)} title="¿Cuál es tu régimen?">
              <div className={styles.list} role="radiogroup" aria-label="Régimen tributario" style={{ paddingBottom: 16 }}>
                {REGIMENES_SUNAT.map((x) => (
                  <button
                    key={x.id}
                    type="button"
                    role="radio"
                    aria-checked={regimen === x.id}
                    className={`${styles.row} ${styles.rowWrap} ${styles.opcionRegimen}`}
                    onClick={() => {
                      setRegimen(x.id)
                      setEligiendo(false)
                    }}
                  >
                    <Icon name={regimen === x.id ? 'check_circle' : 'radio_button_unchecked'} size={24} fill={regimen === x.id} />
                    <span className={styles.rowText}>
                      <span className={styles.rowTitle}>{REGIMEN_NOMBRE[x.id]}</span>
                      <span className={styles.rowSub}>{x.resumen}</span>
                    </span>
                  </button>
                ))}
              </div>
            </BottomSheet>
            <motion.div variants={fadeUp} style={{ display: 'grid', gap: 8 }}>
              <Button size="lg" icon="check" onClick={guardarNegocio}>
                {volver ? 'Guardar' : 'Sí, ver mi negocio'}
              </Button>
              {!volver && (
                <Button size="lg" variant="text" onClick={ahoraNo}>
                  Ahora no
                </Button>
              )}
            </motion.div>
          </>
        )}
      </motion.div>
    </div>
  )
}

type Fuente = (typeof FUENTES_DATOS)[number]

/** «Tu cuenta BCP» → «tu cuenta BCP» para usarlo dentro de una frase. */
const enFrase = (nombre: string) => (nombre.startsWith('Tu ') ? `tu ${nombre.slice(3)}` : nombre)

/** Más → Permisos de datos: qué lee Zenity de cada fuente, con revocación por fuente. */
export function PermisosDatos() {
  const { business, toast } = useApp()
  const { a, demo, businessId } = useZen()
  const [revocar, setRevocar] = useState<Fuente | null>(null)
  const d = demo.datos[businessId]
  if (!a) {
    return (
      <div className="z-page">
        <TopBar title="Permisos de datos" subtitle={businessName(business)} />
        <div className="z-container z-gutter">
          <NoDemoData feature="Los permisos de datos" />
        </div>
      </div>
    )
  }
  const permiso = (id: FuenteDatos) => d?.fuentes[id]
  /** Activa o revoca; revocar se puede deshacer y deja el permiso exactamente como estaba. */
  const aplicar = (f: Fuente, activo: boolean) => {
    const previo = d?.fuentes[f.id]
    setPermisoDato(businessId, f.id, activo)
    if (activo) toast(`Zenity vuelve a leer ${enFrase(f.nombre)}`, 'lock')
    else
      toast(`Zenity dejó de leer ${enFrase(f.nombre)}`, 'lock_open', {
        label: 'Deshacer',
        onClick: () => restaurarPermisoDato(businessId, f.id, previo),
      })
  }
  return (
    <div className="z-page">
      <TopBar title="Permisos de datos" subtitle={businessName(business)} />
      <motion.div className={`z-container ${styles.page}`} variants={staggerContainer(0.05)} initial="hidden" animate="show">
        {!d && (
          <motion.p className={styles.bannerWarn} variants={fadeUp}>
            <Icon name="lock_open" size={20} />
            <span>
              Todavía no aceptas la autorización de datos. <Button size="sm" variant="text" to="/bienvenida">Revisar ahora</Button>
            </span>
          </motion.p>
        )}
        <motion.section className={styles.section} variants={fadeUp}>
          <SectionHead title="Qué lee Zenity" hint="Solo lectura" />
          <div className={styles.list}>
            {FUENTES_DATOS.map((f) => {
              const p = permiso(f.id)
              const activo = permisoActivo(d, f.id)
              return (
                <div key={f.id} className={`${styles.row} ${styles.rowWrap}`}>
                  <span className={`${styles.rowIcon} ${activo ? styles.tonePositive : styles.toneWarning}`}>
                    <Icon name={f.icono} size={20} />
                  </span>
                  <span className={styles.rowText}>
                    <span className={styles.rowTitle}>{f.nombre}</span>
                    <span className={styles.rowSub}>
                      {activo ? `Autorizado el ${fmtFecha(p!.otorgado)}` : p?.revocado ? `Revocado el ${fmtFecha(p.revocado)}: Zenity dejó de leer esta fuente` : 'Sin autorizar'}
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    className={styles.switch}
                    checked={activo}
                    aria-label={f.nombre}
                    onChange={(e) => {
                      // Revocar una fuente obligatoria cambia lo que ves: primero se explica y se confirma
                      if (!e.target.checked && f.obligatoria) setRevocar(f)
                      else aplicar(f, e.target.checked)
                    }}
                  />
                </div>
              )
            })}
            <div className={`${styles.row} ${styles.rowWrap}`}>
              <span className={`${styles.rowIcon} ${d?.mejorarZenity ? styles.toneViolet : ''}`}>
                <Icon name="database" size={20} />
              </span>
              <span className={styles.rowText}>
                <span className={styles.rowTitle}>Ayudar a mejorar Zenity</span>
                <span className={styles.rowSub}>Tus correcciones, sin nombre, RUC ni montos, entrenan la categorización de tu rubro.</span>
              </span>
              <input
                type="checkbox"
                className={styles.switch}
                checked={!!d?.mejorarZenity}
                aria-label="Ayudar a mejorar Zenity"
                onChange={(e) => setMejorarZenity(businessId, e.target.checked)}
              />
            </div>
          </div>
          {FUENTES_DATOS.some((f) => f.obligatoria && d?.fuentes[f.id]?.revocado) && (
            <p className={styles.bannerWarn}>
              <Icon name="info" size={20} />
              <span>Con un permiso revocado, lo que ves es la última lectura: la conciliación y la caja no se actualizan con esa fuente.</span>
            </p>
          )}
        </motion.section>

        <motion.div variants={fadeUp}>
          <TextoLegal />
        </motion.div>
      </motion.div>

      <Dialog
        open={!!revocar}
        onClose={() => setRevocar(null)}
        icon={<Icon name="lock_open" size={24} />}
        title={revocar ? `¿Dejar de leer ${enFrase(revocar.nombre)}?` : ''}
        actions={
          <>
            <Button variant="text" onClick={() => setRevocar(null)}>
              Mantener
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (revocar) aplicar(revocar, false)
                setRevocar(null)
              }}
            >
              Dejar de leer
            </Button>
          </>
        }
      >
        Zenity deja de leer esta fuente desde ahora. Lo que ya ves queda como la última lectura: la conciliación y tu caja no se actualizan con ella. Puedes volver a activarla cuando quieras.
      </Dialog>
    </div>
  )
}
