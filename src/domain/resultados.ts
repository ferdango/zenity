/**
 * Estado de resultados del negocio, mes a mes (devengado simplificado para una mype):
 * - Lo que tiene comprobante cuenta en el mes en que se emitió, sin IGV (base imponible).
 * - Lo que no tiene comprobante cuenta en el mes en que se movió el dinero. Una venta sin boleta se
 *   lleva sin IGV (igual se debe a SUNAT); un pago sin factura cuenta completo (su IGV no se recupera).
 * - Un movimiento conciliado con un comprobante no se cuenta dos veces: manda el comprobante.
 * - La ganancia es la utilidad operativa: ventas − compras − gastos del negocio. Por ahora no resta
 *   sueldos, impuestos ni cuotas de préstamo, y tampoco suma otros ingresos: van aparte.
 * - En el mes en curso, los gastos fijos se cuentan por día (18 de 30 días = 60 %).
 */
import type { HojaExcel } from './excel.ts'
import { CATEGORIAS } from '../config/categories.ts'
import { TAX_2026 } from '../config/taxParams2026.ts'
import { type Analysis, tipoCambio } from './engine.ts'
import type { CategoriaId, Comprobante } from './types.ts'
import { addMonths, lastDayOfMonth, monthOf, round2 } from './util.ts'

export interface LineaResultado {
  id: string
  label: string
  monto: number
}

/** Cómo se contó el mes en curso: qué parte del mes va y cuánto se descontó ya de gastos fijos. */
export interface Prorrateo {
  dia: number
  dias: number
  /** Alquiler, servicios y contador de los días que van */
  fijos: number
}

export interface EstadoResultados {
  /** «2026-10» */
  mes: string
  /** El mes todavía no termina: las cifras son hasta hoy */
  enCurso: boolean
  /** Solo en el mes en curso */
  prorrateo: Prorrateo | null
  ventas: { total: number; conComprobante: number; sinComprobante: number }
  costoVentas: number
  utilidadBruta: number
  gastosOperativos: { total: number; lineas: LineaResultado[] }
  /** La ganancia que muestra toda la app: antes de sueldos e impuestos */
  utilidadOperativa: number
  /** Sobre las ventas, de 0 a 1 (null sin ventas) */
  margenBruto: number | null
  margenOperativo: number | null
  /** Lo que se movió en la cuenta y no cuenta en la ganancia */
  fueraDelResultado: { sueldos: number; retiros: number; prestamos: number; otrosIngresos: number }
}

/** Categorías que van en el costo de lo vendido. */
const COSTO: CategoriaId[] = ['insumos']
/** Categorías que no son ingreso ni gasto del negocio. */
const FUERA: CategoriaId[] = ['planilla', 'retiro_dueno', 'prestamos', 'impuestos']

const enSoles = (c: Comprobante, monto: number) => (c.moneda === 'USD' ? monto * tipoCambio(c.fechaEmision) : monto)

/** Lo que se gasta igual todos los meses: en el mes en curso se cuenta por día, se haya pagado o no. */
const FIJOS: CategoriaId[] = ['alquiler', 'servicios', 'asesoria']

/** Ventas, gastos por categoría y lo que queda fuera, de un mes hasta el día `hasta` (incluido). */
function movimientoDelMes(a: Analysis, mes: string, hasta: string) {
  const factorIgv = a.business.regimenTributario === 'NRUS' ? 1 : 1 + TAX_2026.igv
  const gastos = new Map<CategoriaId, number>()
  const sumar = (cat: CategoriaId, monto: number) => gastos.set(cat, round2((gastos.get(cat) ?? 0) + monto))
  const enPeriodo = (fecha: string) => monthOf(fecha) === mes && fecha.slice(0, 10) <= hasta
  let ventasCon = 0
  let ventasSin = 0
  let otrosIngresos = 0
  let retiros = 0
  let prestamos = 0
  let sueldos = 0

  /* Comprobantes del mes, sin IGV */
  for (const c of a.data.comprobantes) {
    if (!enPeriodo(c.fechaEmision)) continue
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

  for (const m of a.movements) {
    if (!enPeriodo(m.fecha)) continue
    const match = a.matchByMovement.get(m.id)
    if (match && match.comprobanteIds.length > 0) {
      // La venta con tarjeta ya se contó completa con su boleta: la comisión del POS es un gasto aparte
      const ventaPos = match.posSaleIds?.[0]
      const loteId = ventaPos && a.data.posSales.find((s) => s.id === ventaPos)?.loteId
      const lote = loteId && a.data.posBatches.find((b) => b.loteId === loteId)
      if (lote) sumar('comisiones', lote.comision)
      continue
    }
    /* Movimientos del mes que no tienen comprobante */
    const cat = a.classifications.get(m.id)?.categoriaId ?? 'otros'
    const monto = Math.abs(m.monto)
    if (m.monto > 0) {
      if (cat === 'ventas') ventasSin += monto / factorIgv
      else if (!FUERA.includes(cat)) otrosIngresos += monto
    } else if (cat === 'retiro_dueno') retiros += monto
    else if (cat === 'prestamos') prestamos += monto
    else if (cat === 'planilla') sueldos += monto
    else if (cat !== 'impuestos') sumar(cat, monto)
  }
  return { gastos, ventasCon, ventasSin, otrosIngresos, retiros, prestamos, sueldos }
}

/**
 * El estado de resultados de un mes. Si `hoy` cae en ese mes, es lo que va hasta ese día: el alquiler y
 * los demás gastos fijos se cuentan por día aunque se paguen a fin de mes. Así la ganancia a mitad de
 * mes no sale inflada ni se desploma el día de pago.
 */
export function estadoResultados(a: Analysis, mes: string, hoy: string): EstadoResultados {
  const enCurso = mes >= monthOf(hoy)
  const { gastos, ventasCon, ventasSin, otrosIngresos, retiros, prestamos, sueldos } = movimientoDelMes(a, mes, enCurso ? hoy.slice(0, 10) : `${mes}-31`)
  let prorrateo: Prorrateo | null = null

  if (enCurso) {
    const dia = Number(hoy.slice(8, 10))
    const dias = Number(lastDayOfMonth(mes).slice(8, 10))
    // Lo pagado este mes o, si aún no llega el recibo, lo del mes anterior
    const anterior = movimientoDelMes(a, addMonths(mes, -1), `${addMonths(mes, -1)}-31`).gastos
    let fijos = 0
    for (const cat of FIJOS) {
      const mensual = Math.max(gastos.get(cat) ?? 0, anterior.get(cat) ?? 0)
      if (mensual <= 0) continue
      const monto = round2((mensual * dia) / dias)
      gastos.set(cat, monto)
      fijos += monto
    }
    prorrateo = { dia, dias, fijos: round2(fijos) }
  }

  const ventas = round2(ventasCon + ventasSin)
  const costoVentas = round2(COSTO.reduce((s, c) => s + (gastos.get(c) ?? 0), 0))
  const lineas: LineaResultado[] = [...gastos.entries()]
    .filter(([cat, monto]) => !COSTO.includes(cat) && monto > 0)
    .map(([cat, monto]) => ({ id: cat, label: cat === 'comisiones' ? 'Comisiones del banco y POS' : CATEGORIAS[cat].label, monto: round2(monto) }))
    .sort((x, y) => y.monto - x.monto)
  const totalOperativos = round2(lineas.reduce((s, l) => s + l.monto, 0))
  const utilidadBruta = round2(ventas - costoVentas)
  const utilidadOperativa = round2(utilidadBruta - totalOperativos)

  return {
    mes,
    enCurso,
    prorrateo,
    ventas: { total: ventas, conComprobante: round2(ventasCon), sinComprobante: round2(ventasSin) },
    costoVentas,
    utilidadBruta,
    gastosOperativos: { total: totalOperativos, lineas },
    utilidadOperativa,
    margenBruto: ventas > 0 ? utilidadBruta / ventas : null,
    margenOperativo: ventas > 0 ? utilidadOperativa / ventas : null,
    fueraDelResultado: { sueldos: round2(sueldos), retiros: round2(retiros), prestamos: round2(prestamos), otrosIngresos: round2(otrosIngresos) },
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
    [e.utilidadOperativa >= 0 ? 'Lo que ganaste (utilidad operativa)' : 'Lo que perdiste (utilidad operativa)', e.utilidadOperativa, 'fuerte'],
    ['Aparte: sueldos que pagaste', e.fueraDelResultado.sueldos],
    ['Aparte: lo que sacaste para ti', e.fueraDelResultado.retiros],
    ['Aparte: cuotas de préstamo', e.fueraDelResultado.prestamos],
    ['Aparte: otros ingresos', e.fueraDelResultado.otrosIngresos],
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
  // Un mes ya cerrado completo es el estado del mes; si no, se mira como si ese día fuera hoy
  const completo = fecha === lastDayOfMonth(mes) && mes < monthOf(hoy)
  return { ...estadoResultados(a, mes, completo ? hoy : fecha), fecha }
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
  return { actual, anterior, diferencia: round2(actual.utilidadOperativa - anterior.utilidadOperativa) }
}

/* ── El día: cuánto vendió y desde cuándo gana (la primera cifra del Inicio) ── */

export interface GananciaHoy {
  /** En el Nuevo RUS las ventas no llevan IGV */
  conIgv: boolean
  /** Lo que cobró por sus ventas de hoy, con IGV: el monto que el dueño reconoce */
  vendido: number
  /** Lo que cuesta un día del negocio: alquiler, servicios y contador del mes, por día */
  costoDia: number
  /** De cada S/ 100 que cobra, lo que le queda después del IGV y la mercadería */
  quedaPor100: number | null
  /** Cuánto tiene que vender (con IGV) para cubrir el día; null si no hay margen con qué calcularlo */
  meta: number | null
  /** Lo que gana hoy de verdad: lo que dejan sus ventas menos el costo del día (negativo si aún no lo cubre) */
  neto: number | null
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
  /** Lo que va del mes en curso (real, del estado de resultados): ventas y utilidad bruta y neta */
  mes: { ventas: number; utilidadBruta: number; utilidadOperativa: number; margen: number | null }
}

/**
 * Lo que el banco no te dice: desde cuándo empiezas a ganar hoy. Abrir cuesta aunque no se venda, así que
 * lo que dejan las ventas primero cubre el día y recién después es ganancia. Todavía no hay costo por
 * venta: lo que dejan se estima con el margen bruto real del último mes cerrado.
 */
export function gananciaDeHoy(a: Analysis, hoy: string): GananciaHoy {
  const factorIgv = a.business.regimenTributario === 'NRUS' ? 1 : 1 + TAX_2026.igv
  const conIgv = factorIgv > 1
  const dia = hoy.slice(0, 10)
  let ventas = 0
  let vendido = 0
  for (const c of a.data.comprobantes) {
    if (c.fechaEmision.slice(0, 10) !== dia || c.direccion !== 'VENTA') continue
    const signo = c.tipo === 'FACTURA' || c.tipo === 'BOLETA' ? 1 : c.tipo === 'NOTA_CREDITO' ? -1 : 0
    ventas += signo * enSoles(c, c.base)
    vendido += signo * enSoles(c, c.total)
  }
  for (const m of a.movements) {
    if (m.fecha.slice(0, 10) !== dia || m.monto <= 0) continue
    const match = a.matchByMovement.get(m.id)
    if (match && match.comprobanteIds.length > 0) continue
    if (a.classifications.get(m.id)?.categoriaId !== 'ventas') continue
    ventas += m.monto / factorIgv
    vendido += m.monto
  }
  ventas = round2(ventas)
  vendido = round2(vendido)

  const mesActual = monthOf(hoy)
  const enCurso = estadoResultados(a, mesActual, hoy)
  const mes = { ventas: enCurso.ventas.total, utilidadBruta: enCurso.utilidadBruta, utilidadOperativa: enCurso.utilidadOperativa, margen: enCurso.margenBruto }
  const p = enCurso.prorrateo
  const costoDia = p ? round2(p.fijos / p.dia) : 0
  const cerrado = historicoResultados(a, hoy).filter((e) => e.mes < mesActual && e.ventas.total > 0 && e.margenBruto !== null).at(-1)
  if (!cerrado || cerrado.margenBruto === null) return { conIgv, vendido, costoDia, quedaPor100: null, meta: null, neto: null, ventas, margen: null, mesMargen: null, ganancia: null, promedioDia: null, mes }
  const diasMes = Number(lastDayOfMonth(cerrado.mes).slice(8, 10))
  const ganancia = round2(ventas * cerrado.margenBruto)
  const conMargen = cerrado.margenBruto > 0
  return {
    conIgv,
    vendido,
    costoDia,
    quedaPor100: conMargen ? round2((cerrado.margenBruto / factorIgv) * 100) : null,
    meta: conMargen ? Math.ceil((costoDia / cerrado.margenBruto) * factorIgv) : null,
    neto: conMargen ? round2(ganancia - costoDia) : null,
    ventas,
    margen: cerrado.margenBruto,
    mesMargen: cerrado.mes,
    ganancia,
    promedioDia: round2(cerrado.utilidadBruta / diasMes),
    mes,
  }
}
