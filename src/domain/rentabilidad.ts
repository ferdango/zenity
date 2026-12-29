/**
 * Las dos preguntas que el banco no responde:
 *  1. ¿Qué operación me deja más utilidad? Las ventas se agrupan por cómo se venden y se cobran
 *     (Yape, efectivo, tarjeta, transferencia o al crédito). A cada una se le resta el costo de la
 *     mercadería (margen bruto real del periodo) y sus costos propios: la comisión del POS y el costo de
 *     esperar el cobro de las facturas a crédito.
 *  2. ¿Qué gasto me hace perder más? La plata que se pierde sin necesidad: compras sin factura (el IGV
 *     que no se descuenta y la renta que no se deduce) y comisiones. Junto a eso, el gasto que más pesa
 *     sobre las ventas.
 * Todavía no hay ventas por producto: cuando el dueño conecte su sistema de ventas, la operación se
 * podrá calcular por producto o servicio. Función pura sobre los últimos 90 días.
 */
import { CATEGORIAS } from '../config/categories.ts'
import { TAX_2026 } from '../config/taxParams2026.ts'
import { COSTO_MENSUAL_ESPERA } from './decision.ts'
import { type Analysis, tipoCambio } from './engine.ts'
import type { EstadoResultados } from './resultados.ts'
import type { BankMovement, CategoriaId, Comprobante } from './types.ts'
import { addDays, diffDays, round2 } from './util.ts'

export type OperacionId = 'yape' | 'efectivo' | 'tarjeta' | 'transferencia' | 'credito'

/** `frase`: cómo se dice dentro de una oración («te conviene vender por Yape o Plin»). */
export const OPERACIONES: Record<OperacionId, { label: string; frase: string; icon: string; detalle: string }> = {
  yape: { label: 'Ventas por Yape o Plin', frase: 'vender por Yape o Plin', icon: 'qr_code_2', detalle: 'Cobradas al instante con QR' },
  efectivo: { label: 'Ventas en efectivo', frase: 'vender en efectivo', icon: 'payments', detalle: 'Cobradas en caja y depositadas' },
  tarjeta: { label: 'Ventas con tarjeta (POS)', frase: 'vender con tarjeta', icon: 'contactless', detalle: 'Pagan comisión al POS' },
  transferencia: { label: 'Ventas al contado por transferencia', frase: 'vender al contado por transferencia', icon: 'swap_horiz', detalle: 'Facturas pagadas al momento' },
  credito: { label: 'Ventas al crédito', frase: 'vender al crédito', icon: 'request_quote', detalle: 'Facturas que te pagan después' },
}

export interface UtilidadOperacion {
  id: OperacionId
  label: string
  frase: string
  icon: string
  /** Ventas sin IGV */
  ventas: number
  /** Parte del total de ventas (0 a 1) */
  participacion: number
  costoMercaderia: number
  /** Comisión del POS o costo de esperar el cobro */
  costosPropios: number
  /** «Comisión del POS 3.4%» · «Esperas 21 días para cobrar» */
  detalleCostos: string | null
  utilidad: number
  /** Lo que queda de cada S/ 100 vendidos */
  por100: number
  operaciones: number
}

export interface GastoAnalizado {
  id: CategoriaId
  label: string
  icon: string
  /** Lo que salió en el periodo (sin el IGV que sí se recupera) */
  total: number
  /** Cuánto se lleva de cada S/ 100 vendidos */
  por100: number
  /** Pagado sin factura cuando debía tenerla */
  sinFactura: number
  /** Plata perdida sin necesidad: IGV y renta de lo pagado sin factura, o la comisión completa */
  perdida: number
  motivoPerdida: string | null
}

export interface Rentabilidad {
  /** Días que mira el análisis (los que van del mes, o 90) */
  dias: number
  desde: string
  hasta: string
  /** Régimen con el que se calculó */
  regimen: Analysis['business']['regimenTributario']
  ventas: number
  /** Margen bruto del periodo con el que se calcula la mercadería */
  margen: number | null
  operaciones: UtilidadOperacion[]
  /** La que más utilidad deja en total */
  mejorOperacion: UtilidadOperacion | null
  /** La que más deja por cada S/ 100 (si es otra) */
  mejorPor100: UtilidadOperacion | null
  /** La que menos deja por cada S/ 100 */
  peorPor100: UtilidadOperacion | null
  /** Gastos del negocio, del que más pesa al que menos (sin mercadería, retiros, préstamos ni impuestos) */
  gastos: GastoAnalizado[]
  /** El gasto con más pérdida evitable (null si no hay pérdida que valga la pena) */
  gastoQueMasPierde: GastoAnalizado | null
  /** El gasto que más pesa sobre las ventas */
  gastoQueMasPesa: GastoAnalizado | null
  /** Pérdida evitable total del periodo */
  perdidaTotal: number
}

const DIAS = 90
/** Debajo de esto, la pérdida no amerita un consejo. */
const PERDIDA_MINIMA = 30
const FUERA_DE_GASTOS: CategoriaId[] = ['retiro_dueno', 'prestamos', 'impuestos', 'ventas']

const enSoles = (c: Comprobante, monto: number) => (c.moneda === 'USD' ? monto * tipoCambio(c.fechaEmision) : monto)

function operacionPorCanal(m: BankMovement | undefined): OperacionId {
  switch (m?.canal) {
    case 'YAPE':
      return 'yape'
    case 'POS_LIQUIDACION':
      return 'tarjeta'
    case 'TRANSFERENCIA':
      return 'transferencia'
    default:
      return 'efectivo'
  }
}

/**
 * Dónde gana y dónde pierde en los días que van del mes. Los gastos son los de «Mi mes» (`e`): los sueldos
 * y el alquiler por día, no solo lo que ya se pagó.
 */
export function rentabilidadDelMes(a: Analysis, hoy: string, e: EstadoResultados): Rentabilidad {
  const r = rentabilidad(a, hoy, Number(hoy.slice(8, 10)))
  const por100 = (total: number) => (r.ventas > 0 ? round2((total / r.ventas) * 100) : 0)
  const gastos = e.gastosOperativos.lineas.map((l): GastoAnalizado => {
    const id = l.id as CategoriaId
    const pagado = r.gastos.find((g) => g.id === id)
    return {
      id,
      label: l.label,
      icon: CATEGORIAS[id].icon,
      total: l.monto,
      por100: por100(l.monto),
      sinFactura: pagado?.sinFactura ?? 0,
      perdida: pagado?.perdida ?? 0,
      motivoPerdida: pagado?.motivoPerdida ?? null,
    }
  })
  const comisiones = r.gastos.find((g) => g.id === 'comisiones')
  if (comisiones) gastos.push(comisiones)
  gastos.sort((x, y) => y.total - x.total)
  return { ...r, gastos, gastoQueMasPesa: gastos[0] ?? null }
}

export interface PasoGanancia {
  id: 'ventas' | 'gastos' | 'otros' | 'impuesto' | 'espera' | 'reponer' | 'ganancia'
  label: string
  /** Con su signo: los pasos suman exactamente la ganancia */
  monto: number
}

/**
 * De lo que te dejan tus ventas a lo que ganas en el mes: el puente entre «¿Qué venta te deja más?» y
 * «Mi mes». `r` tiene que mirar los mismos días que `e` (los que van del mes).
 */
export function deVentasAGanancia(r: Rentabilidad, e: EstadoResultados): PasoGanancia[] {
  const suma = round2(r.operaciones.reduce((s, o) => s + o.utilidad, 0))
  const propios = (id: OperacionId) => r.operaciones.find((o) => o.id === id)?.costosPropios ?? 0
  // La comisión del POS ya está restada en las ventas con tarjeta: no se resta otra vez
  const gastos = -round2(e.gastosOperativos.total + e.gastosFinancieros - propios('tarjeta'))
  // Esperar un cobro al crédito cuesta, pero nadie lo paga: se devuelve para llegar a la ganancia del mes
  const espera = round2(propios('credito'))
  const pasos: PasoGanancia[] = [
    { id: 'ventas', label: 'Te dejan tus ventas', monto: suma },
    { id: 'gastos', label: 'Gastos del negocio', monto: gastos },
    { id: 'otros', label: 'Otros ingresos', monto: e.otrosIngresos },
    { id: 'impuesto', label: r.regimen === 'NRUS' ? 'Cuota del Nuevo RUS' : 'Impuesto a la renta', monto: -e.impuestoRenta },
    { id: 'espera', label: 'Esperar cobros al crédito (no lo pagas)', monto: espera },
  ]
  // Si compró más de lo que vendió, esa mercadería de más tampoco cabe en el costo de las ventas
  const resto = round2(e.utilidadNeta - pasos.reduce((s, p) => s + p.monto, 0))
  if (Math.abs(resto) >= 1) pasos.push({ id: 'reponer', label: 'Mercadería que compraste de más', monto: resto })
  else pasos[1].monto = round2(pasos[1].monto + resto)
  return [...pasos.filter((p) => p.id === 'ventas' || p.monto !== 0), { id: 'ganancia', label: e.utilidadNeta >= 0 ? 'Ganas' : 'Pierdes', monto: e.utilidadNeta }]
}

/** Tasa de renta con la que se pierde la deducción de un gasto sin comprobante. */
function tasaRenta(regimen: string): number {
  if (regimen === 'RMT') return TAX_2026.rmt.tasaTramo1
  if (regimen === 'GENERAL') return TAX_2026.general.tasa
  return 0
}

export function rentabilidad(a: Analysis, hoy: string, dias: number = DIAS): Rentabilidad {
  const desde = addDays(hoy, -dias + 1)
  const enPeriodo = (fecha: string) => fecha.slice(0, 10) >= desde && fecha.slice(0, 10) <= hoy
  const regimen = a.business.regimenTributario
  const conIgv = regimen !== 'NRUS'
  const factorIgv = conIgv ? 1 + TAX_2026.igv : 1

  /* 1 · Ventas del periodo por operación */
  const ventas = new Map<OperacionId, { ventas: number; n: number }>()
  const sumar = (id: OperacionId, monto: number, n = 1) => {
    const v = ventas.get(id) ?? { ventas: 0, n: 0 }
    ventas.set(id, { ventas: v.ventas + monto, n: v.n + n })
  }
  const operacionDe = new Map<string, OperacionId>()
  const diasCobro: number[] = []
  for (const c of a.data.comprobantes) {
    if (c.direccion !== 'VENTA' || (c.tipo !== 'FACTURA' && c.tipo !== 'BOLETA') || !enPeriodo(c.fechaEmision)) continue
    const match = a.matchByComprobante.get(c.id)
    const mov = match ? a.movementsById.get(match.movementIds[0]) : undefined
    const id: OperacionId = c.formaPago === 'CREDITO' ? 'credito' : operacionPorCanal(mov)
    if (id === 'credito' && mov && mov.monto > 0) diasCobro.push(diffDays(c.fechaEmision, mov.fecha.slice(0, 10)))
    operacionDe.set(c.id, id)
    sumar(id, enSoles(c, c.base))
  }
  // Notas de crédito: restan de la operación de la venta que corrigen
  for (const c of a.data.comprobantes) {
    if (c.direccion !== 'VENTA' || c.tipo !== 'NOTA_CREDITO' || !enPeriodo(c.fechaEmision)) continue
    const id = (c.referenciaId && operacionDe.get(c.referenciaId)) || 'efectivo'
    sumar(id, -enSoles(c, c.base), 0)
  }
  // Cobros de venta sin comprobante (ventas sin boleta)
  for (const m of a.movements) {
    if (m.monto <= 0 || !enPeriodo(m.fecha)) continue
    const match = a.matchByMovement.get(m.id)
    if (match && match.comprobanteIds.length > 0) continue
    if (a.classifications.get(m.id)?.categoriaId !== 'ventas') continue
    sumar(operacionPorCanal(m), m.monto / factorIgv)
  }

  /* Margen bruto del periodo: ventas totales contra la mercadería comprada */
  let compras = 0
  for (const c of a.data.comprobantes) {
    if (c.direccion !== 'COMPRA' || (c.tipo !== 'FACTURA' && c.tipo !== 'BOLETA') || !enPeriodo(c.fechaEmision)) continue
    const pago = a.matchByComprobante.get(c.id)?.movementIds[0]
    const cat = (pago && a.classifications.get(pago)?.categoriaId) || 'insumos'
    if (cat === 'insumos') compras += enSoles(c, c.base)
  }
  for (const m of a.movements) {
    if (m.monto >= 0 || !enPeriodo(m.fecha)) continue
    const match = a.matchByMovement.get(m.id)
    if (match && match.comprobanteIds.length > 0) continue
    if (a.classifications.get(m.id)?.categoriaId === 'insumos') compras += Math.abs(m.monto)
  }
  const totalVentas = round2([...ventas.values()].reduce((s, v) => s + v.ventas, 0))
  const margen = totalVentas > 0 ? Math.max(0, Math.min(1, 1 - compras / totalVentas)) : null

  /* Costos propios: comisión real del POS y costo de esperar el cobro */
  const lotes = a.data.posBatches.filter((b) => enPeriodo(b.fechaAbono))
  const bruto = lotes.reduce((s, b) => s + b.bruto, 0)
  const tasaPos = bruto > 0 ? lotes.reduce((s, b) => s + b.comision, 0) / bruto : 0
  const diasEspera = diasCobro.length ? Math.round(diasCobro.reduce((s, d) => s + d, 0) / diasCobro.length) : 30

  const operaciones: UtilidadOperacion[] = [...ventas.entries()]
    .filter(([, v]) => v.ventas > 0)
    .map(([id, v]) => {
      const costoMercaderia = margen === null ? 0 : v.ventas * (1 - margen)
      let costosPropios = 0
      let detalleCostos: string | null = null
      if (id === 'tarjeta' && tasaPos > 0) {
        costosPropios = v.ventas * factorIgv * tasaPos
        detalleCostos = `Comisión del POS de ${(tasaPos * 100).toFixed(1)}%`
      } else if (id === 'credito') {
        costosPropios = v.ventas * factorIgv * COSTO_MENSUAL_ESPERA * (diasEspera / 30)
        detalleCostos = `Esperas ${diasEspera} días para cobrar: es como prestarle plata a tu cliente`
      }
      const utilidad = v.ventas - costoMercaderia - costosPropios
      return {
        id,
        ...OPERACIONES[id],
        ventas: round2(v.ventas),
        participacion: totalVentas > 0 ? v.ventas / totalVentas : 0,
        costoMercaderia: round2(costoMercaderia),
        costosPropios: round2(costosPropios),
        detalleCostos,
        utilidad: round2(utilidad),
        por100: v.ventas > 0 ? round2((utilidad / v.ventas) * 100) : 0,
        operaciones: v.n,
      }
    })
    .sort((x, y) => y.utilidad - x.utilidad)

  const mejorOperacion = operaciones[0] ?? null
  // Solo se comparan por cada S/ 100 las que pesan (al menos 5% de las ventas)
  const relevantes = operaciones.filter((o) => o.participacion >= 0.05)
  const porCien = [...relevantes].sort((x, y) => y.por100 - x.por100)
  const mejorPor100 = porCien[0] && porCien[0].id !== mejorOperacion?.id ? porCien[0] : null
  const peor = porCien.at(-1)
  const peorPor100 = peor && porCien.length > 1 && peor.por100 < porCien[0].por100 - 0.5 ? peor : null

  /* 2 · Gastos del periodo y la plata que se pierde sin necesidad */
  const gastos = new Map<CategoriaId, { total: number; sinFactura: number; perdida: number }>()
  const gasto = (cat: CategoriaId) => {
    const g = gastos.get(cat) ?? { total: 0, sinFactura: 0, perdida: 0 }
    gastos.set(cat, g)
    return g
  }
  const renta = tasaRenta(regimen)
  for (const m of a.movements) {
    if (m.monto >= 0 || !enPeriodo(m.fecha)) continue
    const cat = a.classifications.get(m.id)?.categoriaId ?? 'otros'
    if (FUERA_DE_GASTOS.includes(cat)) continue
    const monto = Math.abs(m.monto)
    const match = a.matchByMovement.get(m.id)
    const comp = match?.comprobanteIds.map((id) => a.comprobantesById.get(id)).find((c) => c?.direccion === 'COMPRA')
    const g = gasto(cat)
    if (comp) {
      // Con factura, el IGV se descuenta: el gasto real es la base
      g.total += conIgv ? monto / factorIgv : monto
    } else {
      g.total += monto
      if (cat === 'comisiones') {
        g.perdida += monto
      } else if (conIgv && CATEGORIAS[cat].necesitaFactura) {
        g.sinFactura += monto
        const base = monto / factorIgv
        g.perdida += monto - base + base * renta
      }
    }
  }
  // La comisión del POS también es plata que se va
  const comisionPos = lotes.reduce((s, b) => s + b.comision, 0)
  if (comisionPos > 0) {
    const g = gasto('comisiones')
    g.total += comisionPos
    g.perdida += comisionPos
  }

  const lista: GastoAnalizado[] = [...gastos.entries()]
    .filter(([, g]) => g.total > 0)
    .map(([id, g]) => ({
      id,
      label: id === 'planilla' ? 'Sueldos de tu equipo' : id === 'insumos' ? 'Compras de mercadería' : CATEGORIAS[id].label,
      icon: CATEGORIAS[id].icon,
      total: round2(g.total),
      por100: totalVentas > 0 ? round2((g.total / totalVentas) * 100) : 0,
      sinFactura: round2(g.sinFactura),
      perdida: round2(g.perdida),
      motivoPerdida:
        g.perdida <= 0
          ? null
          : id === 'comisiones'
            ? 'Comisiones del banco y del POS: plata que no vuelve'
            : `Pagaste ${'S/ ' + Math.round(g.sinFactura).toLocaleString('es-PE')} sin factura: no descuentas el IGV${renta ? ' ni deduces la renta' : ''}`,
    }))
  const gastosOrdenados = lista.filter((g) => g.id !== 'insumos').sort((x, y) => y.total - x.total)
  const pierde = [...lista].sort((x, y) => y.perdida - x.perdida)[0]

  return {
    dias,
    desde,
    hasta: hoy,
    regimen,
    ventas: totalVentas,
    margen,
    operaciones,
    mejorOperacion,
    mejorPor100,
    peorPor100,
    gastos: gastosOrdenados,
    gastoQueMasPierde: pierde && pierde.perdida >= PERDIDA_MINIMA ? pierde : null,
    gastoQueMasPesa: gastosOrdenados[0] ?? null,
    perdidaTotal: round2(lista.reduce((s, g) => s + g.perdida, 0)),
  }
}
