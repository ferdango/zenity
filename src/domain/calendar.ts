/** Obligaciones peruanas: vencimientos SUNAT y planilla mensual. */
import { CRONOGRAMA_MOCK } from '../config/taxParams2026.ts'
import type { DemoBusiness } from './types.ts'
import { addMonths, diffDays, round2 } from './util.ts'

/** Vencimiento de la declaración de un periodo ("2026-10") según el último dígito del RUC. */
export function vencimientoSunat(periodo: string, ruc: string): string {
  const dia = CRONOGRAMA_MOCK[Number(ruc.at(-1))] ?? 20
  return `${addMonths(periodo, 1)}-${String(dia).padStart(2, '0')}`
}

/** Próximo vencimiento desde hoy (el del mes en curso si todavía no pasó). */
export function proximoVencimiento(ruc: string, hoy: string): { periodo: string; fecha: string; dias: number } {
  const mesPasado = addMonths(hoy.slice(0, 7), -1)
  let fecha = vencimientoSunat(mesPasado, ruc)
  let periodo = mesPasado
  if (fecha < hoy) {
    periodo = hoy.slice(0, 7)
    fecha = vencimientoSunat(periodo, ruc)
  }
  return { periodo, fecha, dias: diffDays(hoy, fecha) }
}

export function planillaMensual(b: Pick<DemoBusiness, 'trabajadores' | 'sueldoPromedio'>): number {
  return round2(b.trabajadores * b.sueldoPromedio)
}
