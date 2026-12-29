/**
 * Lo que Zenity responde sobre la ganancia: hoy, en el mes, por canal de venta y contra el mes anterior.
 * Usa las mismas cifras de «Hoy», «Mi mes» y «Dónde gano»: una pregunta no puede dar otro número.
 */
import type { OperacionId, Rentabilidad } from '../domain/rentabilidad.ts'
import type { EstadoResultados, GananciaHoy } from '../domain/resultados.ts'
import type { ChatBlock } from './chatBloques.ts'

export interface GananciaNegocio {
  hoy: GananciaHoy
  /** Del más antiguo al mes en curso */
  meses: EstadoResultados[]
  /** El mes anterior hasta esta misma fecha */
  antes: (EstadoResultados & { hasta: string }) | null
  /** Las ventas por canal de los días que van del mes */
  canales: Rentabilidad
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const nombreMes = (mes: string) => MESES[Number(mes.slice(5, 7)) - 1]

const CANALES: [RegExp, OperacionId][] = [
  [/\b(yape|yapes|plin)\b/, 'yape'],
  [/\b(tarjetas?|pos|visa)\b/, 'tarjeta'],
  [/\b(transferencias?)\b/, 'transferencia'],
  [/\b(efectivo)\b/, 'efectivo'],
  [/\b(credito|fiado)\b/, 'credito'],
]

const GANAR = /\b(gan(o|e|a|amos|aste|ado|ando|ancias?)|perd(i|iendo|ido|emos)|pierd[oa]|utilidad(es)?|margen|quedan?|quedo|quedando)\b/
const VENDER = /\b(vend(o|i|e|imos|emos|iendo|ido)|ventas?)\b/
const GASTAR = /\b(gast\w*|egres\w*|salio|salieron|pague|pagos?)\b/
const COMPARAR = /compar|\b(mejor|peor|mas|menos) que\b|\bfrente al? |\bversus\b|\bvs\b/

/** `q` llega en minúsculas y sin tildes. null: la pregunta no es sobre la ganancia. */
export function respuestaGanancia(q: string, g: GananciaNegocio, negocio: string, m: (n: number) => string): ChatBlock[] | null {
  const mes = g.meses.at(-1)
  if (!mes) return null
  const actual = nombreMes(mes.mes)
  const canal = CANALES.find(([re]) => re.test(q))?.[1]
  const ganar = GANAR.test(q)
  const vender = VENDER.test(q)
  const estado = /\bcomo (esta|va|anda|vamos|voy)\b/.test(q)
  if (GASTAR.test(q) && !ganar) return null

  /* Un canal: «¿cuánto gané por Yape?» */
  if (canal && (ganar || vender)) {
    const o = g.canales.operaciones.find((x) => x.id === canal)
    if (!o) return [{ type: 'p', text: `En ${actual} todavía no hay ventas por ese medio.` }, verCanales]
    return [
      { type: 'p', text: [`En ${actual} vendiste ${m(o.ventas)} sin IGV `, { b: FRASE[canal] }, ' y te dejó ', { pos: m(o.utilidad) }, '.'] },
      { type: 'p', text: `Son S/ ${Math.round(o.por100)} de cada S/ 100, antes de tus gastos e impuestos.` },
      verCanales,
    ]
  }

  /* Todos los canales: «¿qué venta me deja más?» */
  if (/\b(canal|canales|donde gan\w*|donde pierd\w*)\b/.test(q) || (/\b(que|cual)\b.*\b(venta|ventas|operacion)\b/.test(q) && /\b(mas|mejor|deja)\b/.test(q))) {
    const [mejor] = g.canales.operaciones
    if (!mejor) return [{ type: 'p', text: `En ${actual} todavía no hay ventas registradas.` }]
    return [
      { type: 'p', text: [`En ${actual}, lo que más te deja es `, { b: mejor.frase }, ': ', { pos: m(mejor.utilidad) }, '.'] },
      {
        type: 'table',
        head: ['Cómo vendes', 'Te deja'],
        rows: g.canales.operaciones.map((o) => [o.label, m(o.utilidad)]),
        foot: ['Total', m(g.canales.operaciones.reduce((s, o) => s + o.utilidad, 0))],
      },
      { type: 'p', text: ['Eso es antes de tus gastos e impuestos. Al final, en ', actual, mes.utilidadNeta >= 0 ? ' vas ganando ' : ' vas perdiendo ', cifra(mes.utilidadNeta, m), '.'] },
      verCanales,
    ]
  }

  /* Contra el mes anterior, hasta la misma fecha */
  if (COMPARAR.test(q) && (ganar || vender || estado || /\bmes\b/.test(q))) {
    if (!g.antes) return [{ type: 'p', text: 'Todavía no tengo datos del mes anterior para comparar.' }]
    const dia = Number(g.antes.hasta.slice(8, 10))
    const dif = mes.utilidadNeta - g.antes.utilidadNeta
    return [
      {
        type: 'p',
        text: [`Vas ganando `, dif >= 0 ? { pos: `${m(dif)} más` } : { neg: `${m(-dif)} menos` }, ` que al ${dia} de ${nombreMes(g.antes.mes)}.`],
      },
      {
        type: 'table',
        head: [`Del 1 al ${dia}`, capital(nombreMes(g.antes.mes)), capital(actual)],
        rows: [
          ['Ventas', m(g.antes.ventas.total), m(mes.ventas.total)],
          ['Compras', m(g.antes.costoVentas), m(mes.costoVentas)],
          ['Gastos', m(gastosDe(g.antes)), m(gastosDe(mes))],
        ],
        foot: ['Ganas', m(g.antes.utilidadNeta), m(mes.utilidadNeta)],
      },
      verMes,
    ]
  }

  /* Hoy */
  if (/\bhoy\b/.test(q) && !/\bhasta hoy\b/.test(q) && (ganar || vender || estado)) {
    const { vendido, neto, meta, costoDia } = g.hoy
    const delMes: ChatBlock = { type: 'p', text: ['En ', actual, mes.utilidadNeta >= 0 ? ' llevas ganando ' : ' vas perdiendo ', cifra(mes.utilidadNeta, m), '.'] }
    if (neto === null || meta === null) return [{ type: 'p', text: ['Hoy vendiste ', { b: m(vendido) }, '.'] }, delMes, verMes]
    return [
      vendido > 0 && neto >= 0
        ? { type: 'p', text: ['Hoy ya vas ganando ', { pos: m(neto) }, '. Vendiste ', { b: m(vendido) }, ' y cubriste los gastos de tu día.'] }
        : { type: 'p', text: ['Hoy vendiste ', { b: m(vendido) }, '. Vende ', { b: m(Math.ceil(meta - vendido)) }, ' más y empiezas a ganar.'] },
      { type: 'p', text: `Tu día cuesta ${m(costoDia)} entre gastos e impuestos, y lo cubres cuando vendes ${m(meta)}. Es un estimado.` },
      delMes,
      verMes,
    ]
  }

  /* El mes en curso u otro que nombre: «¿cuánto voy ganando?», «¿cuánto gané en octubre?» */
  if (ganar || estado) {
    const nombrado = MESES.find((n) => new RegExp(`\\b${n}\\b`).test(q))
    const e = nombrado ? [...g.meses].reverse().find((x) => nombreMes(x.mes) === nombrado) : /\bmes (pasado|anterior)\b/.test(q) ? g.meses.at(-2) : mes
    if (!e) return [{ type: 'p', text: nombrado ? `No tengo datos de ${nombrado}.` : 'Todavía no tengo datos del mes anterior.' }]
    const gano = e.utilidadNeta >= 0
    return [
      {
        type: 'p',
        text: [`En ${nombreMes(e.mes)}, `, { b: negocio }, e.enCurso ? (gano ? ' va ganando ' : ' va perdiendo ') : gano ? ' ganó ' : ' perdió ', cifra(e.utilidadNeta, m), '.'],
      },
      {
        type: 'table',
        head: ['Concepto', 'Monto'],
        rows: [
          ['Ventas (sin IGV)', m(e.ventas.total)],
          ['Compras de mercadería', m(-e.costoVentas)],
          ['Gastos del negocio', m(-gastosDe(e))],
          ...(e.otrosIngresos > 0 ? [['Otros ingresos', m(e.otrosIngresos)]] : []),
          ['Impuesto', m(-e.impuestoRenta)],
        ],
        foot: [gano ? 'Ganas' : 'Pierdes', m(Math.abs(e.utilidadNeta))],
      },
      ...(e.prorrateo && e.prorrateo.sueldos > 0
        ? [{ type: 'p', text: `Ya desconté ${m(e.prorrateo.sueldos)} de sueldos por los ${e.prorrateo.dia} días que van, aunque los pagues a fin de mes.` } as ChatBlock]
        : []),
      e.enCurso ? verMes : { type: 'actions', items: [{ label: 'Ver ese mes', to: `/resultados?mes=${e.mes}`, icon: 'bar_chart' }] },
    ]
  }
  return null
}

const FRASE: Record<OperacionId, string> = { yape: 'por Yape o Plin', tarjeta: 'con tarjeta', transferencia: 'al contado por transferencia', efectivo: 'en efectivo', credito: 'al crédito' }
const verMes: ChatBlock = { type: 'actions', items: [{ label: 'Ver mi mes', to: '/resultados', icon: 'bar_chart' }] }
const verCanales: ChatBlock = { type: 'actions', items: [{ label: 'Ver dónde gano', to: '/rentabilidad', icon: 'emoji_events' }] }
const cifra = (n: number, m: (n: number) => string) => (n >= 0 ? { pos: m(n) } : { neg: m(-n) })
const gastosDe = (e: EstadoResultados) => e.gastosOperativos.total + e.gastosFinancieros
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
