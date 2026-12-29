/**
 * Las dos preguntas que el banco no responde:
 *  1. ¿Qué canal me deja más utilidad? Un canal es una conexión del negocio (su banco, Yape, Niubiz,
 *     Izipay…): cada venta cuenta en la conexión donde entró el dinero. A cada canal se le resta el costo
 *     de la mercadería (margen bruto real del periodo) y sus costos propios: la comisión del POS y el
 *     costo de esperar el cobro de las facturas a crédito. El efectivo solo se ve cuando se deposita, así
 *     que cuenta en el banco; lo facturado que aún no entra a ninguna conexión va aparte.
 *  2. ¿Qué gasto me hace perder más? El dinero que se pierde sin necesidad: compras sin factura (el IGV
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

export type CanalId = 'banco' | 'yape' | 'plin' | 'niubiz' | 'izipay' | 'culqi' | 'pos' | 'pendiente'

export const CANALES_VENTA: Record<CanalId, { label: string; icon: string }> = {
  banco: { label: 'BCP', icon: 'account_balance' },
  yape: { label: 'Yape', icon: 'qr_code_2' },
  plin: { label: 'Plin', icon: 'qr_code_2' },
  niubiz: { label: 'Niubiz', icon: 'contactless' },
  izipay: { label: 'Izipay', icon: 'contactless' },
  culqi: { label: 'Culqi', icon: 'contactless' },
  pos: { label: 'POS', icon: 'contactless' },
  pendiente: { label: 'Todavía no te pagan', icon: 'request_quote' },
}

const CON_COMISION: CanalId[] = ['niubiz', 'izipay', 'culqi', 'pos']

export interface UtilidadOperacion {
  id: CanalId
  label: string
  icon: string
  /** Ventas sin IGV */
  ventas: number
  /** Las mismas ventas por forma de pago, de más a menos */
  formas: { label: string; ventas: number }[]
  /** Parte del total de ventas (0 a 1) */
  participacion: number
  costoMercaderia: number
  /** Comisión del POS */
  comision: number
  /** Lo que cuesta esperar los cobros al crédito (no se paga) */
  espera: number
  /** Comisión más espera */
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
  /** Dinero perdido sin necesidad: IGV y renta de lo pagado sin factura, o la comisión completa */
  perdida: number
  motivoPerdida: string | null
}

export interface Rentabilidad {
  /** Días que mira el análisis (los que van del mes, o 90) */
  dias: number
  desde: string
  hasta: string
  ventas: number
  /** Margen bruto del periodo con el que se calcula la mercadería */
  margen: number | null
  operaciones: UtilidadOperacion[]
  /** El canal que más utilidad deja en total */
  mejorOperacion: UtilidadOperacion | null
  /** El que más deja por cada S/ 100 (si es otro) */
  mejorPor100: UtilidadOperacion | null
  /** El que menos deja por cada S/ 100 */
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
const FUERA_DE_GASTOS: CategoriaId[] = ['planilla', 'retiro_dueno', 'prestamos', 'impuestos', 'ventas']

const enSoles = (c: Comprobante, monto: number) => (c.moneda === 'USD' ? monto * tipoCambio(c.fechaEmision) : monto)

/** La conexión donde entró el dinero. Sin movimiento, todavía no entra a ninguna. */
export function canalDeVenta(m: Pick<BankMovement, 'canal' | 'glosa'> | undefined): CanalId {
  if (!m) return 'pendiente'
  if (m.canal === 'YAPE') return 'yape'
  if (m.canal === 'POS_LIQUIDACION') return /IZIPAY/i.test(m.glosa) ? 'izipay' : /CULQI/i.test(m.glosa) ? 'culqi' : /NIUBIZ|VISANET/i.test(m.glosa) ? 'niubiz' : 'pos'
  return /\bPLIN\b/i.test(m.glosa) ? 'plin' : 'banco'
}

/** Cómo pagó el cliente. Un canal puede juntar varias: al banco llegan transferencias, depósitos y facturas al crédito. */
function formaDePago(m: BankMovement | undefined, credito: boolean): string {
  if (credito) return 'Facturas al crédito'
  if (!m) return 'Ventas sin cobro registrado'
  const canal = canalDeVenta(m)
  if (canal === 'yape' || canal === 'plin') return CANALES_VENTA[canal].label
  if (CON_COMISION.includes(canal)) return 'Tarjeta'
  return m.canal === 'DEPOSITO_EFECTIVO' ? 'Depósitos de efectivo' : 'Transferencias'
}

/**
 * Dónde gana y dónde pierde en los días que van del mes. Los gastos son los de «Mi mes» (`e`): el
 * alquiler y los demás gastos fijos por día, no solo lo que ya se pagó.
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
  gastos.sort((x, y) => y.total - x.total)
  return { ...r, gastos, gastoQueMasPesa: gastos[0] ?? null }
}

export interface PasoGanancia {
  id: 'ventas' | 'gastos' | 'espera' | 'reponer' | 'ganancia'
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
  const total = (de: 'comision' | 'espera') => r.operaciones.reduce((s, o) => s + o[de], 0)
  // La comisión del POS ya está restada en las ventas del POS: no se resta otra vez
  const gastos = -round2(e.gastosOperativos.total - total('comision'))
  // Esperar un cobro al crédito cuesta, pero nadie lo paga: se devuelve para llegar a la ganancia del mes
  const espera = round2(total('espera'))
  const pasos: PasoGanancia[] = [
    { id: 'ventas', label: 'Te dejan tus ventas', monto: suma },
    { id: 'gastos', label: 'Gastos del negocio', monto: gastos },
    { id: 'espera', label: 'Esperar cobros al crédito (no lo pagas)', monto: espera },
  ]
  // Si compró más de lo que vendió, esa mercadería de más tampoco cabe en el costo de las ventas
  const resto = round2(e.utilidadOperativa - pasos.reduce((s, p) => s + p.monto, 0))
  if (Math.abs(resto) >= 1) pasos.push({ id: 'reponer', label: 'Mercadería que compraste de más', monto: resto })
  else pasos[1].monto = round2(pasos[1].monto + resto)
  return [...pasos.filter((p) => p.id === 'ventas' || p.monto !== 0), { id: 'ganancia', label: e.utilidadOperativa >= 0 ? 'Ganas' : 'Pierdes', monto: e.utilidadOperativa }]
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

  /* 1 · Ventas del periodo por canal */
  const ventas = new Map<CanalId, { ventas: number; credito: number; n: number; formas: Map<string, number> }>()
  const sumar = (m: BankMovement | undefined, monto: number, n = 1, credito = false) => {
    const id = canalDeVenta(m)
    const v = ventas.get(id) ?? { ventas: 0, credito: 0, n: 0, formas: new Map<string, number>() }
    const forma = formaDePago(m, credito)
    v.formas.set(forma, (v.formas.get(forma) ?? 0) + monto)
    ventas.set(id, { ventas: v.ventas + monto, credito: v.credito + (credito ? monto : 0), n: v.n + n, formas: v.formas })
  }
  const pagoDe = (id: string) => {
    const match = a.matchByComprobante.get(id)
    return match ? a.movementsById.get(match.movementIds[0]) : undefined
  }
  const diasCobro: number[] = []
  for (const c of a.data.comprobantes) {
    if (c.direccion !== 'VENTA' || (c.tipo !== 'FACTURA' && c.tipo !== 'BOLETA') || !enPeriodo(c.fechaEmision)) continue
    const mov = pagoDe(c.id)
    const credito = c.formaPago === 'CREDITO'
    if (credito && mov && mov.monto > 0) diasCobro.push(diffDays(c.fechaEmision, mov.fecha.slice(0, 10)))
    sumar(mov, enSoles(c, c.base), 1, credito)
  }
  // Notas de crédito: restan del canal de la venta que corrigen
  for (const c of a.data.comprobantes) {
    if (c.direccion !== 'VENTA' || c.tipo !== 'NOTA_CREDITO' || !enPeriodo(c.fechaEmision)) continue
    const original = c.referenciaId ? a.comprobantesById.get(c.referenciaId) : undefined
    sumar(original && pagoDe(original.id), -enSoles(c, c.base), 0, original?.formaPago === 'CREDITO')
  }
  // Cobros de venta sin comprobante (ventas sin boleta)
  for (const m of a.movements) {
    if (m.monto <= 0 || !enPeriodo(m.fecha)) continue
    const match = a.matchByMovement.get(m.id)
    if (match && match.comprobanteIds.length > 0) continue
    if (a.classifications.get(m.id)?.categoriaId !== 'ventas') continue
    sumar(m, m.monto / factorIgv)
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
      const comision = CON_COMISION.includes(id) ? v.ventas * factorIgv * tasaPos : 0
      const espera = Math.max(0, v.credito) * factorIgv * COSTO_MENSUAL_ESPERA * (diasEspera / 30)
      const costosPropios = comision + espera
      const detalleCostos =
        comision > 0 ? `Comisión del POS de ${(tasaPos * 100).toFixed(1)}%` : espera > 0 ? `Esperas ${diasEspera} días para cobrar tus facturas al crédito` : null
      const utilidad = v.ventas - costoMercaderia - costosPropios
      return {
        id,
        ...CANALES_VENTA[id],
        ventas: round2(v.ventas),
        formas: [...v.formas].map(([label, x]) => ({ label, ventas: round2(x) })).sort((x, y) => y.ventas - x.ventas),
        participacion: totalVentas > 0 ? v.ventas / totalVentas : 0,
        costoMercaderia: round2(costoMercaderia),
        comision: round2(comision),
        espera: round2(espera),
        costosPropios: round2(costosPropios),
        detalleCostos,
        utilidad: round2(utilidad),
        por100: v.ventas > 0 ? round2((utilidad / v.ventas) * 100) : 0,
        operaciones: v.n,
      }
    })
    .sort((x, y) => Number(x.id === 'pendiente') - Number(y.id === 'pendiente') || y.utilidad - x.utilidad)

  // Lo que todavía no pagan no es un canal: no compite
  const canales = operaciones.filter((o) => o.id !== 'pendiente')
  const mejorOperacion = canales[0] ?? null
  // Solo se comparan por cada S/ 100 los que pesan (al menos 5% de las ventas)
  const relevantes = canales.filter((o) => o.participacion >= 0.05)
  // y solo si la diferencia se nota en soles redondos («S/ 40 contra S/ 40» no dice nada)
  const redondo = (o: UtilidadOperacion) => Math.round(o.por100)
  const porCien = [...relevantes].sort((x, y) => y.por100 - x.por100)
  const mejorPor100 = porCien[0] && mejorOperacion && redondo(porCien[0]) > redondo(mejorOperacion) ? porCien[0] : null
  const peor = porCien.at(-1)
  const peorPor100 = peor && porCien.length > 1 && redondo(peor) < redondo(porCien[0]) ? peor : null

  /* 2 · Gastos del periodo y el dinero que se pierde sin necesidad */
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
  // La comisión del POS también es dinero que se va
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
      label: id === 'insumos' ? 'Compras de mercadería' : CATEGORIAS[id].label,
      icon: CATEGORIAS[id].icon,
      total: round2(g.total),
      por100: totalVentas > 0 ? round2((g.total / totalVentas) * 100) : 0,
      sinFactura: round2(g.sinFactura),
      perdida: round2(g.perdida),
      motivoPerdida:
        g.perdida <= 0
          ? null
          : id === 'comisiones'
            ? 'Comisiones del banco y del POS: dinero que no vuelve'
            : `Pagaste ${'S/ ' + Math.round(g.sinFactura).toLocaleString('es-PE')} sin factura: no descuentas el IGV${renta ? ' ni deduces la renta' : ''}`,
    }))
  const gastosOrdenados = lista.filter((g) => g.id !== 'insumos').sort((x, y) => y.total - x.total)
  const pierde = [...lista].sort((x, y) => y.perdida - x.perdida)[0]

  return {
    dias,
    desde,
    hasta: hoy,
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
