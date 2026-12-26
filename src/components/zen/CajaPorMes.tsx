import { useState } from 'react'
import { useApp } from '../../state/context'
import type { MesCaja } from '../../domain/cajaMeses'
import { fmtSolesCorto } from '../../domain/util'
import { MONTHS, MONTHS_SHORT } from '../../lib/format'
import styles from './Caja.module.css'

const indice = (mes: string) => Number(mes.slice(5, 7)) - 1

/** «48 mil»: la cifra como se dice, para que quepa sobre cada barra. */
function enMiles(v: number): string {
  if (v >= 9_950) return `${Math.round(v / 1000)} mil`
  if (v >= 1_000) return `${(v / 1000).toFixed(1).replace(/\.0$/, '')} mil`
  return String(Math.round(v))
}

/**
 * Un solo gráfico para toda la caja: una barra por mes con lo que entra. Sólido lo que ya entró y
 * punteado lo que se estima. Al tocar un mes se ve, debajo, cuánto entra, cuánto sale y con cuánto termina.
 */
export function CajaPorMes({ meses }: { meses: MesCaja[] }) {
  const { hideBalances } = useApp()
  const [elegido, setElegido] = useState(() => meses.find((m) => m.tipo === 'curso')?.mes ?? meses[0].mes)
  const max = Math.max(1, ...meses.map((m) => m.entro + m.entraria))
  const alto = (v: number) => `${(v / max) * 100}%`
  const f = (v: number) => (hideBalances ? 'S/\u00A0••••' : fmtSolesCorto(Math.round(v)))
  const sel = meses.find((m) => m.mes === elegido) ?? meses[0]
  const estimado = sel.tipo === 'futuro'
  const filas = [
    { id: 'entra', label: estimado ? 'Entraría' : sel.tipo === 'curso' ? 'Entraría en total' : 'Entró', valor: sel.entro + sel.entraria, ya: `ya entró ${f(sel.entro)}` },
    { id: 'sale', label: estimado ? 'Saldría' : sel.tipo === 'curso' ? 'Saldría en total' : 'Salió', valor: sel.salio + sel.saldria, ya: `ya salió ${f(sel.salio)}` },
  ]

  return (
    <div className={styles.meses}>
      <p className={styles.leyenda} aria-hidden>
        <span data-tipo="real">Ya entró</span>
        <span data-tipo="estimado">Estimado</span>
      </p>
      <div className={styles.columnas} role="group" aria-label="Lo que entra a tu caja, mes a mes">
        {meses.map((m) => (
          <button
            key={m.mes}
            type="button"
            className={styles.columna}
            aria-pressed={m.mes === sel.mes}
            aria-label={`${MONTHS[indice(m.mes)]}: ${m.tipo === 'pasado' ? 'entró' : 'entraría'} ${f(m.entro + m.entraria)}`}
            onClick={() => setElegido(m.mes)}
          >
            <span className={styles.pista}>
              <span className={styles.valor}>{hideBalances ? '•••' : enMiles(m.entro + m.entraria)}</span>
              {m.entraria > 0 && <span className={styles.barraEstimada} style={{ height: alto(m.entraria) }} data-sola={m.entro === 0 || undefined} />}
              {m.entro > 0 && <span className={styles.barraReal} style={{ height: alto(m.entro) }} data-sola={m.entraria === 0 || undefined} />}
            </span>
            <span className={styles.mes}>{MONTHS_SHORT[indice(m.mes)]}</span>
          </button>
        ))}
      </div>

      <div className={styles.detalle} aria-live="polite">
        <p className={styles.detalleTitulo}>
          {MONTHS[indice(sel.mes)]} {sel.mes.slice(0, 4)}
          {estimado && <span>Estimado</span>}
        </p>
        <dl>
          {filas.map((x) => (
            <div key={x.id}>
              <dt>
                {x.label}
                {sel.tipo === 'curso' && <small>{x.ya}</small>}
              </dt>
              <dd>{f(x.valor)}</dd>
            </div>
          ))}
          <div data-total="">
            <dt>{sel.tipo === 'pasado' ? 'Terminaste con' : 'Terminarías con'}</dt>
            <dd>{f(sel.cierre)}</dd>
          </div>
        </dl>
      </div>
    </div>
  )
}
