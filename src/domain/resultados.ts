/**
 * Estado de resultados del negocio, mes a mes (devengado simplificado para una mype):
 * - Lo que tiene comprobante cuenta en el mes en que se emitió, sin IGV (base imponible).
 * - Lo que no tiene comprobante cuenta en el mes en que se movió la plata. Una venta sin boleta se
 *   lleva sin IGV (igual se debe a SUNAT); un pago sin factura cuenta completo (su IGV no se recupera).
 * - Un movimiento conciliado con un comprobante no se cuenta dos veces: manda el comprobante.
 * - No son gastos y quedan «fuera del resultado»: los retiros del dueño, las cuotas de préstamo y los
 *   pagos a SUNAT (el IGV no es del negocio; la renta y EsSalud se estiman por periodo).
 */
import type { HojaExcel } from './excel.ts'
import { CATEGORIAS } from '../config/categories.ts'
import { TAX_2026 } from '../config/taxParams2026.ts'
import { impuestosEstimados } from './cashflow.ts'
import { type Analysis, tipoCambio } from './engine.ts'
import type { CategoriaId, Comprobante } from './types.ts'
import { addMonths, lastDayOfMonth, monthOf, round2 } from './util.ts'

export interface LineaResultado {
  id: string
  label: string
  monto: number
}

export interface EstadoResultados {
  /** «2026-10» */
  mes: string
  /** El mes todavía no termina: faltan pagos (planilla, servicios…) */
  enCurso: boolean
  ventas: { total: number; conComprobante: number; sinComprobante: number }
  costoVentas: number
  utilidadBruta: number
  gastosOperativos: { total: number; lineas: LineaResultado[] }
  utilidadOperativa: number
  otrosIngresos: number
  gastosFinancieros: number
  /** Pago a cuenta de renta (o cuota del Nuevo RUS) del periodo */
  impuestoRenta: number
  utilidadNeta: number
  /** Sobre las ventas, de 0 a 1 (null sin ventas) */
  margenBruto: number | null
  margenNeto: number | null
  /** Lo que salió de la cuenta pero no es gasto del negocio */
  fueraDelResultado: { retiros: number; prestamos: number }
}

/** Categorías que van en el costo de lo vendido. */
const COSTO: CategoriaId[] = ['insumos']
/** Categorías que no son ingreso ni gasto del negocio. */
const FUERA: CategoriaId[] = ['retiro_dueno', 'prestamos', 'impuestos']

const enSoles = (c: Comprobante, monto: number) => (c.moneda === 'USD' ? monto * tipoCambio(c.fechaEmision) : monto)

/** `hasta`: cuenta solo lo emitido y movido hasta esa fecha (cómo iba el mes ese día). */
export function estadoResultados(a: Analysis, mes: string, hoy: string, hasta?: string): EstadoResultados {
  const despues = (fecha: string) => !!hasta && fecha.slice(0, 10) > hasta
  const b = a.business
  const factorIgv = b.regimenTributario === 'NRUS' ? 1 : 1 + TAX_2026.igv
  const gastos = new Map<CategoriaId, number>()
  const sumar = (cat: CategoriaId, monto: number) => gastos.set(cat, round2((gastos.get(cat) ?? 0) + monto))
  let ventasCon = 0
  let ventasSin = 0
  let otrosIngresos = 0
  let retiros = 0
  let prestamos = 0

  /* Comprobantes del mes, sin IGV */
  for (const c of a.data.comprobantes) {
    if (monthOf(c.fechaEmision) !== mes || despues(c.fechaEmision)) continue
    const base = enSoles(c, c.base)
    if (c.direccion === 'VENTA') {
      if (c.tipo === 'FACTURA' || c.tipo === 'BOLETA') ventasCon += base
      else if (c.tipo === 'NOTA_CREDITO') ventasCon -= base
    } else if (c.tipo === 'FACTURA' || c.tipo === 'BOLETA') {
      // La categoría sale del pago con el que se concilió; si aún no se paga, es mercadería
      const pago = a.matchByComprobante.get(c.id)?.movementIds[0]
      const cat = (pago && a.classifications.get(pago)?.categoriaId) || 'insumos'
      if (cat === 'retiro_dueno') retiros += base
      else if (!FUERA.includes(cat)) sumar(cat, base)
    }
  }

  /* Movimientos del mes que no tienen comprobante */
  for (const m of a.movements) {
    if (monthOf(m.fecha) !== mes || despues(m.fecha)) continue
    const match = a.matchByMovement.get(m.id)
    if (match && match.comprobanteIds.length > 0) continue
    const cat = a.classifications.get(m.id)?.categoriaId ?? 'otros'
    const monto = Math.abs(m.monto)
    if (m.monto > 0) {
      if (cat === 'ventas') ventasSin += monto / factorIgv
      else if (!FUERA.includes(cat)) otrosIngresos += monto
    } else if (cat === 'retiro_dueno') retiros += monto
    else if (cat === 'prestamos') prestamos += monto
    else if (cat !== 'impuestos') sumar(cat, monto)
  }

  /* Renta y EsSalud del periodo (los pagos a SUNAT no se cuentan: incluyen el IGV, que no es del negocio) */
  const imp = impuestosEstimados(b, a.data.comprobantes, mes, monthOf(hoy))
  if (imp.essalud > 0) sumar('planilla', imp.essalud)

  const ventas = round2(ventasCon + ventasSin)
  const costoVentas = round2(COSTO.reduce((s, c) => s + (gastos.get(c) ?? 0), 0))
  const comisiones = gastos.get('comisiones') ?? 0
  const lineas: LineaResultado[] = [...gastos.entries()]
    .filter(([cat]) => !COSTO.includes(cat) && cat !== 'comisiones')
    .map(([cat, monto]) => ({ id: cat, label: cat === 'planilla' ? 'Sueldos y EsSalud' : CATEGORIAS[cat].label, monto: round2(monto) }))
    .sort((x, y) => y.monto - x.monto)
  const totalOperativos = round2(lineas.reduce((s, l) => s + l.monto, 0))
  const utilidadBruta = round2(ventas - costoVentas)
  const utilidadOperativa = round2(utilidadBruta - totalOperativos)
  const utilidadNeta = round2(utilidadOperativa + otrosIngresos - comisiones - imp.renta)

  return {
    mes,
    enCurso: mes >= monthOf(hoy) || (!!hasta && hasta < lastDayOfMonth(mes)),
    ventas: { total: ventas, conComprobante: round2(ventasCon), sinComprobante: round2(ventasSin) },
    costoVentas,
    utilidadBruta,
    gastosOperativos: { total: totalOperativos, lineas },
    utilidadOperativa,
    otrosIngresos: round2(otrosIngresos),
    gastosFinancieros: round2(comisiones),
    impuestoRenta: round2(imp.renta),
    utilidadNeta,
    margenBruto: ventas > 0 ? utilidadBruta / ventas : null,
    margenNeto: ventas > 0 ? utilidadNeta / ventas : null,
    fueraDelResultado: { retiros: round2(retiros), prestamos: round2(prestamos) },
  }
}

/** Meses con datos (movimientos o comprobantes) hasta el de `hoy`, del más antiguo al más reciente. */
export function mesesConDatos(a: Analysis, hoy: string): string[] {
  const tope = monthOf(hoy)
  const meses = new Set<string>()
  for (const m of a.movements) meses.add(monthOf(m.fecha))
  for (const c of a.data.comprobantes) meses.add(monthOf(c.fechaEmision))
  return [...meses].filter((m) => m <= tope).sort()
}

/** El histórico: un estado de resultados por mes. */
export function historicoResultados(a: Analysis, hoy: string): EstadoResultados[] {
  return mesesConDatos(a, hoy).map((mes) => estadoResultados(a, mes, hoy))
}

/** El estado de resultados de un mes, listo para Excel: un concepto por fila, de las ventas a lo que ganaste. */
export function hojaResultados(e: EstadoResultados): HojaExcel {
  const filas: [string, number, 'fuerte'?][] = [
    ['Ventas (sin IGV)', e.ventas.total, 'fuerte'],
    ['   Con comprobante', e.ventas.conComprobante],
    ['   Sin comprobante', e.ventas.sinComprobante],
    ['Compras (mercadería e insumos)', -e.costoVentas],
    ['Utilidad bruta', e.utilidadBruta, 'fuerte'],
    ['Gastos del negocio', -e.gastosOperativos.total],
    ...e.gastosOperativos.lineas.map((l): [string, number] => [`   ${l.label}`, -l.monto]),
    ['Utilidad operativa', e.utilidadOperativa, 'fuerte'],
    ['Otros ingresos', e.otrosIngresos],
    ['Comisiones bancarias', -e.gastosFinancieros],
    ['Impuesto a la renta', -e.impuestoRenta],
    [e.utilidadNeta >= 0 ? 'Lo que ganaste (utilidad neta)' : 'Lo que perdiste (utilidad neta)', e.utilidadNeta, 'fuerte'],
    ['No son gastos: lo que sacaste para ti', e.fueraDelResultado.retiros],
    ['No son gastos: cuotas de préstamo', e.fueraDelResultado.prestamos],
  ]
  return {
    nombre: `Mi mes ${e.mes}`,
    anchos: [42, 16],
    encabezado: [`${e.mes}${e.enCurso ? ' (en curso)' : ''}`, 'Soles'],
    filas: filas.map(([label, monto]) => [label, monto || 0]),
    destacadas: filas.flatMap((x, i) => (x[2] ? [i] : [])),
  }
}

/* ── Cómo iba el mes un día cualquiera ────────────────────────────────────── */

/** Lo que se llevaba ganado del 1 al `dia` de un mes. El día se ajusta al fin de mes y a hoy. */
export function resultadoAlDia(a: Analysis, mes: string, dia: number, hoy: string): EstadoResultados & { fecha: string } {
  const pedida = `${mes}-${String(Math.max(1, dia)).padStart(2, '0')}`
  const fecha = [pedida, lastDayOfMonth(mes), hoy.slice(0, 10)].sort()[0]
  return { ...estadoResultados(a, mes, hoy, fecha), fecha }
}

export interface MismaFecha {
  actual: EstadoResultados & { fecha: string }
  anterior: EstadoResultados & { fecha: string }
  /** Cuánto más (o menos) lleva ganado que a la misma fecha del mes anterior */
  diferencia: number
}

/**
 * «¿Voy mejor que el mes pasado?»: los mismos días de los dos meses, porque medio mes contra uno
 * completo siempre sale perdiendo. null si el mes anterior no tiene datos.
 */
export function compararMismaFecha(a: Analysis, mes: string, dia: number, hoy: string): MismaFecha | null {
  const previo = addMonths(mes, -1)
  if (!mesesConDatos(a, hoy).includes(previo)) return null
  const actual = resultadoAlDia(a, mes, dia, hoy)
  // El último día de un mes corto se compara con el mes anterior completo
  const completo = actual.fecha === lastDayOfMonth(mes)
  const anterior = resultadoAlDia(a, previo, completo ? 31 : Number(actual.fecha.slice(8, 10)), hoy)
  return { actual, anterior, diferencia: round2(actual.utilidadNeta - anterior.utilidadNeta) }
}

/* ── Ganancia de hoy (la primera cifra del Inicio) ────────────────────────── */

export interface GananciaHoy {
  /** Ventas de hoy sin IGV (comprobantes del día + cobros de venta sin comprobante) */
  ventas: number
  /** Margen bruto con el que se estima: el del último mes cerrado con ventas */
  margen: number | null
  /** Mes del que sale el margen ("2026-10") */
  mesMargen: string | null
  /** Ganancia bruta estimada de hoy: ventas × margen bruto */
  ganancia: number | null
  /** Ganancia bruta de un día promedio de ese mes, para comparar */
  promedioDia: number | null
  /** Lo que va del mes en curso (real, del estado de resultados): ventas y utilidad bruta */
  mes: { ventas: number; utilidadBruta: number; margen: number | null }
}

/**
 * Lo que el banco no te dice: cuánto estás ganando hoy. Todavía no hay costo por venta, así que la
 * ganancia bruta se estima con el margen bruto real del último mes cerrado.
 */
export function gananciaDeHoy(a: Analysis, hoy: string): GananciaHoy {
  const factorIgv = a.business.regimenTributario === 'NRUS' ? 1 : 1 + TAX_2026.igv
  const dia = hoy.slice(0, 10)
  let ventas = 0
  for (const c of a.data.comprobantes) {
    if (c.fechaEmision.slice(0, 10) !== dia || c.direccion !== 'VENTA') continue
    const base = c.moneda === 'USD' ? c.base * tipoCambio(c.fechaEmision) : c.base
    if (c.tipo === 'FACTURA' || c.tipo === 'BOLETA') ventas += base
    else if (c.tipo === 'NOTA_CREDITO') ventas -= base
  }
  for (const m of a.movements) {
    if (m.fecha.slice(0, 10) !== dia || m.monto <= 0) continue
    const match = a.matchByMovement.get(m.id)
    if (match && match.comprobanteIds.length > 0) continue
    if (a.classifications.get(m.id)?.categoriaId === 'ventas') ventas += m.monto / factorIgv
  }
  ventas = round2(ventas)

  const mesActual = monthOf(hoy)
  const enCurso = estadoResultados(a, mesActual, hoy)
  const mes = { ventas: enCurso.ventas.total, utilidadBruta: enCurso.utilidadBruta, margen: enCurso.margenBruto }
  const cerrado = historicoResultados(a, hoy).filter((e) => e.mes < mesActual && e.ventas.total > 0 && e.margenBruto !== null).at(-1)
  if (!cerrado || cerrado.margenBruto === null) return { ventas, margen: null, mesMargen: null, ganancia: null, promedioDia: null, mes }
  const diasMes = Number(lastDay(cerrado.mes).slice(8, 10))
  return {
    ventas,
    margen: cerrado.margenBruto,
    mesMargen: cerrado.mes,
    ganancia: round2(ventas * cerrado.margenBruto),
    promedioDia: round2(cerrado.utilidadBruta / diasMes),
    mes,
  }
}

function lastDay(mes: string): string {
  const [y, m] = mes.split('-').map(Number)
  return `${mes}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`
}
