/** Rangos de fechas de Ingresos y Egresos: hoy, ayer, esta semana, este mes o un rango a elección. */
import { addDays } from './util.ts'

export type PresetRango = 'hoy' | 'ayer' | 'semana' | 'mes' | 'rango'

/** `corto`: etiqueta del control segmentado (los cinco caben en una fila del celular). */
export const PRESETS: { id: PresetRango; label: string; corto: string }[] = [
  { id: 'hoy', label: 'Hoy', corto: 'Hoy' },
  { id: 'ayer', label: 'Ayer', corto: 'Ayer' },
  { id: 'semana', label: 'Esta semana', corto: 'Semana' },
  { id: 'mes', label: 'Este mes', corto: 'Mes' },
  { id: 'rango', label: 'Rango de fechas', corto: 'Rango' },
]

export interface Rango {
  /** Fechas ISO (YYYY-MM-DD), ambas incluidas */
  desde: string
  hasta: string
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

/** Rango de un preset contado desde «hoy». La semana va de lunes a hoy. */
export function rangoDe(preset: Exclude<PresetRango, 'rango'>, hoy: string): Rango {
  const dia = hoy.slice(0, 10)
  if (preset === 'hoy') return { desde: dia, hasta: dia }
  if (preset === 'ayer') {
    const ayer = addDays(dia, -1)
    return { desde: ayer, hasta: ayer }
  }
  if (preset === 'semana') {
    const [y, m, d] = dia.split('-').map(Number)
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay() // 0 domingo
    return { desde: addDays(dia, -((dow + 6) % 7)), hasta: dia }
  }
  return { desde: `${dia.slice(0, 7)}-01`, hasta: dia }
}

const finDeMes = (mes: string) => {
  const [y, m] = mes.split('-').map(Number)
  return `${mes}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`
}

/** Un mes completo ("2026-10"); si es el mes en curso, hasta hoy. */
export function rangoDeMes(mes: string, hoy: string): Rango {
  const fin = finDeMes(mes)
  const dia = hoy.slice(0, 10)
  return { desde: `${mes}-01`, hasta: mes === dia.slice(0, 7) && dia < fin ? dia : fin }
}

/** El mes que cubre un rango ("2026-10"), o null si no es un mes entero (o lo que va del mes en curso). */
export function mesDeRango(r: Rango, hoy: string): string | null {
  const mes = r.desde.slice(0, 7)
  const m = rangoDeMes(mes, hoy)
  return r.desde === m.desde && r.hasta === m.hasta ? mes : null
}

/** Ordena un rango elegido a mano (si «desde» quedó después de «hasta», los invierte). */
export function normalizar(r: Rango): Rango {
  return r.desde <= r.hasta ? r : { desde: r.hasta, hasta: r.desde }
}

export function enRango(fecha: string, r: Rango): boolean {
  const d = fecha.slice(0, 10)
  return d >= r.desde && d <= r.hasta
}

/** Texto corto del rango: «Hoy · 18/11», «Esta semana · 16/11 – 18/11», «Noviembre» (un mes entero va con su nombre). */
export function etiquetaRango(preset: PresetRango, r: Rango): string {
  if (preset === 'hoy') return `Hoy · ${dm(r.desde)}`
  if (preset === 'ayer') return `Ayer · ${dm(r.desde)}`
  if (preset === 'semana') return `Esta semana · ${dm(r.desde)} – ${dm(r.hasta)}`
  if (preset === 'mes' || (r.desde.endsWith('-01') && r.hasta === finDeMes(r.desde.slice(0, 7)))) {
    const mes = MESES[Number(r.desde.slice(5, 7)) - 1]
    return mes[0].toUpperCase() + mes.slice(1)
  }
  return r.desde === r.hasta ? dm(r.desde) : `${dm(r.desde)} – ${dm(r.hasta)}`
}
