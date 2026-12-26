/**
 * La caja en pocas cifras: un mes por elemento (lo que ya entró y salió, y lo que se estima que falta)
 * y la proyección completa sumada en grupos que el dueño reconoce.
 */
import type { CashflowResult } from './cashflow.ts'
import type { Analysis } from './engine.ts'
import type { CashEvent } from './types.ts'
import { addMonths, diffDays, lastDayOfMonth, monthOf, round2 } from './util.ts'

export interface MesCaja {
  mes: string
  /** pasado: todo ocurrió · curso: una parte ocurrió y otra se estima · futuro: todo se estima */
  tipo: 'pasado' | 'curso' | 'futuro'
  /** Lo que ya entró y salió de las cuentas */
  entro: number
  salio: number
  /** Lo que se estima que falta por entrar y salir */
  entraria: number
  saldria: number
  /** Saldo al terminar el mes (real o estimado) */
  cierre: number
}

export type GrupoCaja = 'ventas' | 'cobros' | 'efectivo' | 'mercaderia' | 'equipo' | 'fijos' | 'sunat'

export interface LineaCaja {
  id: GrupoCaja
  monto: number
}

/** Días que faltan para terminar el mes que está `meses` más adelante. */
export function diasHastaFinDeMes(hoy: string, meses: number): number {
  return diffDays(hoy, lastDayOfMonth(addMonths(monthOf(hoy), meses)))
}

/** Un elemento por mes, del primero con movimientos al último proyectado. */
export function mesesDeCaja(a: Analysis, caja: CashflowResult, hoy: string): MesCaja[] {
  const actual = monthOf(hoy)
  const fin = monthOf(caja.serie[caja.serie.length - 1].fecha)
  const conDatos = a.movements.map((m) => monthOf(m.fecha))
  const inicio = conDatos.reduce((min, m) => (m < min ? m : min), actual)
  const meses: MesCaja[] = []
  for (let mes = inicio; mes <= fin; mes = addMonths(mes, 1)) {
    const suyos = a.movements.filter((m) => monthOf(m.fecha) === mes)
    const flujo = caja.flujo.filter((f) => monthOf(f.fecha) === mes)
    // Hacia atrás desde el saldo de hoy: así el cierre de cada mes siempre cuadra con lo que tienes
    const despues = a.movements.filter((m) => monthOf(m.fecha) > mes).reduce((t, m) => t + m.monto, 0)
    const ultimo = [...caja.serie].reverse().find((p) => monthOf(p.fecha) === mes)
    meses.push({
      mes,
      tipo: mes < actual ? 'pasado' : mes === actual ? 'curso' : 'futuro',
      entro: round2(suyos.filter((m) => m.monto > 0).reduce((t, m) => t + m.monto, 0)),
      salio: round2(suyos.filter((m) => m.monto < 0).reduce((t, m) => t - m.monto, 0)),
      entraria: round2(flujo.reduce((t, f) => t + f.entra, 0)),
      saldria: round2(flujo.reduce((t, f) => t + f.sale, 0)),
      cierre: mes < actual ? round2(caja.saldoInicial - despues) : (ultimo?.base ?? caja.saldoInicial),
    })
  }
  return meses
}

/** Las facturas vencidas (certeza BAJA) no se cuentan: nadie sabe cuándo las pagarán. */
export const seCuenta = (e: CashEvent) => e.monto < 0 || e.certeza !== 'BAJA'

function grupoDe(e: CashEvent): GrupoCaja {
  switch (e.fuente) {
    case 'VENTAS_ESTIMADAS':
      return 'ventas'
    case 'POR_COBRAR':
    case 'PROMESA':
      return 'cobros'
    case 'EFECTIVO':
      return 'efectivo'
    case 'COMPRAS_ESTIMADAS':
    case 'POR_PAGAR':
      return 'mercaderia'
    case 'PLANILLA':
    case 'GRATIFICACION':
    case 'CTS':
      return 'equipo'
    case 'IMPUESTOS':
      return 'sunat'
    case 'RECURRENTE':
      return e.categoria === 'insumos' ? 'mercaderia' : 'fijos'
  }
}

/** Toda la proyección en pocas líneas: de dónde entra y en qué se va, de mayor a menor. */
export function resumenProyeccion(caja: CashflowResult): { entra: LineaCaja[]; sale: LineaCaja[]; vencido: number } {
  const suma = (eventos: CashEvent[]) => {
    const grupos = new Map<GrupoCaja, number>()
    for (const e of eventos) grupos.set(grupoDe(e), (grupos.get(grupoDe(e)) ?? 0) + Math.abs(e.monto))
    return [...grupos.entries()].map(([id, monto]) => ({ id, monto: round2(monto) })).filter((l) => l.monto > 0).sort((x, y) => y.monto - x.monto)
  }
  return {
    entra: suma(caja.eventos.filter((e) => e.monto > 0 && seCuenta(e))),
    sale: suma(caja.eventos.filter((e) => e.monto < 0)),
    vencido: round2(caja.eventos.filter((e) => !seCuenta(e)).reduce((t, e) => t + e.monto, 0)),
  }
}
