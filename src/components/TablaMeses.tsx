import type { ReactNode } from 'react'
import { fmtSolesCorto } from '../domain/util'
import { MONTHS_SHORT } from '../lib/format'
import { useApp } from '../state/context'
import { Button } from './Button'
import { Icon } from './Icon'
import styles from './TablaMeses.module.css'

export interface FilaMes {
  /** "2026-10" */
  mes: string
  enCurso?: boolean
  valores: [number, number, number]
}

interface TablaMesesProps {
  columnas: [string, string, string]
  filas: FilaMes[]
  /** Mes que se está viendo: va resaltado */
  elegido?: string | null
  onElegir: (mes: string) => void
  onDescargar: () => void
  sinDatos?: boolean
  boton?: string
  nota?: ReactNode
}

/** Tabla plegada mes a mes (del más reciente al más antiguo) y, al centro, la descarga de lo que se está viendo. */
export function TablaMeses({ columnas, filas, elegido, onElegir, onDescargar, sinDatos, boton = 'Descargar Excel del mes', nota }: TablaMesesProps) {
  const { hideBalances } = useApp()
  const f = (n: number) => (hideBalances ? '••••' : `${Math.round(n) < 0 ? '-' : ''}${fmtSolesCorto(Math.abs(Math.round(n)))}`)
  return (
    <details className={styles.caja}>
      <summary>
        <Icon name="receipt_long" size={20} />
        Ver por mes y descargar
        <Icon name="expand_more" size={20} />
      </summary>
      <table className={styles.tabla}>
        <thead>
          <tr>
            <th scope="col">Mes</th>
            {columnas.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((x) => (
            <tr key={x.mes} data-elegido={x.mes === elegido || undefined} onClick={() => onElegir(x.mes)}>
              <th scope="row">
                <button type="button" aria-pressed={x.mes === elegido}>
                  {MONTHS_SHORT[Number(x.mes.slice(5, 7)) - 1]} {x.mes.slice(2, 4)}
                  {x.enCurso && <small>en curso</small>}
                </button>
              </th>
              {x.valores.map((v, i) => (
                <td key={columnas[i]} data-negativo={(v < 0 && !hideBalances) || undefined}>
                  {f(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className={styles.pie}>
        {nota && <p>{nota}</p>}
        <Button variant="tonal" icon="download" onClick={onDescargar} disabled={sinDatos}>
          {boton}
        </Button>
      </div>
    </details>
  )
}
