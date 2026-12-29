/**
 * Las preguntas del dueño sobre su ganancia, respondidas con las mismas cifras de «Mi mes», el Inicio y
 * «Dónde ganas»: hoy, ayer, la semana, el mes, un día cualquiera, por canal o contra el mes pasado.
 * Función pura: el chat solo pinta lo que sale de aquí.
 */
import type { Analysis } from './engine.ts'
import { OPERACIONES, type OperacionId, rentabilidad } from './rentabilidad.ts'
import { compararMismaFecha, estadoResultados, gananciaDeHoy, mesesConDatos, resultadoAlDia } from './resultados.ts'
import { rangoDe } from './rangos.ts'
import { addDays, addMonths, diffDays, fmtSoles, fmtSolesCorto, lastDayOfMonth, monthOf, round2 } from './util.ts'

export type Trozo = string | { b: string } | { pos: string } | { neg: string }

export interface RespuestaGanancia {
  frase: Trozo[]
  tabla?: { head: string[]; rows: string[][]; foot?: string[] }
  nota?: Trozo[]
  accion: { label: string; to: string; icon: string }
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const nombre = (mes: string) => MESES[Number(mes.slice(5, 7)) - 1]
const monto = (n: number): Trozo => (n >= 0 ? { pos: fmtSoles(n) } : { neg: fmtSoles(-n) })
/** Sin céntimos: las tablas de tres columnas entran completas en el celular */
const entero = (n: number) => fmtSolesCorto(Math.round(n))
const MI_MES = { label: 'Ver Mi mes', to: '/resultados', icon: 'receipt_long' }
const DONDE = { label: 'Ver dónde gano', to: '/rentabilidad', icon: 'emoji_events' }
const ANTES = 'Es tu ganancia antes de sueldos e impuestos.'

const CANALES: [RegExp, OperacionId][] = [
  [/\b(yape|plin)\b/, 'yape'],
  [/\b(tarjetas?|pos)\b/, 'tarjeta'],
  [/\befectivo\b/, 'efectivo'],
  [/\btransferencias?\b/, 'transferencia'],
  [/\b(al|a) credito\b|\bcreditos?\b/, 'credito'],
]
const GANAR = /\b(gan(o|e|as|a|ando|ado|amos|aste|ancias?)|utilidad(es)?|margen|perd(i|iendo|ido|imos)|pierdo|deja|dejo|dejan|le queda|me queda)\b/
const COMPARAR = /\b(compar\w*|mejor|peor|versus|vs)\b|\b(mas|menos|igual) que\b/
const MES_PASADO = /\bmes (pasado|anterior)\b/

/** `q`: la pregunta en minúsculas y sin tildes. null si no pregunta por la ganancia. */
export function respuestaGanancia(q: string, a: Analysis, hoy: string): RespuestaGanancia | null {
  if (/\b(gast\w*|egres\w*|cuentas?|sald\w*)\b/.test(q)) return null
  const canal = CANALES.find(([re]) => re.test(q))?.[1] ?? null
  const canales =
    /\b(canal(es)?|medios? de pago|tipos? de venta|donde (gano|pierdo|estoy ganando))\b/.test(q) || /\b(que|cual)\b.*\b(ventas?|operacion)\b.*\b(deja|dejan|conviene|mas|mejor)\b/.test(q)
  const vende = /\b(vend\w+|ventas?)\b/.test(q)
  const contraMes = COMPARAR.test(q) && (MES_PASADO.test(q) || /\bcomo (voy|vamos|va)\b|\bvoy (mejor|peor)\b/.test(q))
  if (!GANAR.test(q) && !contraMes && !canales && !(canal && vende)) return null

  const mesHoy = monthOf(hoy)
  const diaHoy = Number(hoy.slice(8, 10))

  /* ── Qué fechas pregunta ── */
  const porNombre = MESES.findIndex((m) => new RegExp(`\\b${m === 'septiembre' ? 'sep?tiembre' : m}\\b`).test(q))
  let mes = mesHoy
  if (porNombre >= 0) {
    // El más reciente con ese nombre
    const anio = Number(hoy.slice(0, 4)) - (porNombre + 1 > Number(hoy.slice(5, 7)) ? 1 : 0)
    mes = `${anio}-${String(porNombre + 1).padStart(2, '0')}`
  } else if (MES_PASADO.test(q) && !contraMes) mes = addMonths(mesHoy, -1)
  if (!mesesConDatos(a, hoy).includes(mes)) {
    return { frase: ['Todavía no tengo datos de ', { b: nombre(mes) }, '. Pregúntame por un mes que ya veas en Mi mes.'], accion: MI_MES }
  }
  const pedido = q.match(/\b(?:dia|al|el) (\d{1,2})\b/) ?? q.match(/\b(\d{1,2}) de [a-z]+/)
  const dia = pedido && Number(pedido[1]) >= 1 && Number(pedido[1]) <= 31 ? Number(pedido[1]) : null
  if (dia !== null && mes === mesHoy && dia > diaHoy) {
    return { frase: ['El ', { b: `${dia} de ${nombre(mes)}` }, ' todavía no llega. Puedo decirte cuánto llevas hasta hoy.'], accion: MI_MES }
  }
  const corto = /\bhoy\b/.test(q) && !/\bhasta hoy\b/.test(q) ? 'hoy' : /\bayer\b/.test(q) ? 'ayer' : /\besta semana\b/.test(q) ? 'semana' : null

  if (contraMes) return comparar(a, mes, dia ?? (mes === mesHoy ? diaHoy : 31), hoy)
  if (corto) return pocosDias(a, corto, canal, hoy)

  const cierre = mes === mesHoy ? hoy : lastDayOfMonth(mes)
  const fecha = dia === null ? cierre : [`${mes}-${String(dia).padStart(2, '0')}`, cierre].sort()[0]
  const cuando = dia !== null ? `Del 1 al ${Number(fecha.slice(8, 10))} de ${nombre(mes)}` : mes === mesHoy ? `En lo que va de ${nombre(mes)}` : `En ${nombre(mes)}`
  if (canal || canales) return porCanal(a, canal, fecha, cuando, hoy)

  const e = dia === null ? estadoResultados(a, mes, hoy) : resultadoAlDia(a, mes, dia, hoy)
  return {
    frase: [`${cuando}, ${e.utilidadOperativa >= 0 ? (!e.enCurso ? 'ganaste' : dia === null ? 'llevas ganado' : 'llevabas ganado') : !e.enCurso ? 'perdiste' : dia === null ? 'vas perdiendo' : 'ibas perdiendo'} `, monto(e.utilidadOperativa), '.'],
    tabla: {
      head: ['Concepto', 'Monto'],
      rows: [
        ['Vendiste (sin IGV)', fmtSoles(e.ventas.total)],
        ['Mercadería', fmtSoles(-e.costoVentas)],
        ['Gastos del negocio', fmtSoles(-e.gastosOperativos.total)],
      ],
      foot: [e.utilidadOperativa >= 0 ? 'Ganancia' : 'Pérdida', fmtSoles(e.utilidadOperativa)],
    },
    nota: [ANTES],
    accion: MI_MES,
  }
}

function comparar(a: Analysis, mes: string, dia: number, hoy: string): RespuestaGanancia {
  const c = compararMismaFecha(a, mes, dia, hoy)
  if (!c) return { frase: ['Todavía no tengo datos del mes anterior a ', { b: nombre(mes) }, ' para comparar.'], accion: MI_MES }
  const { actual, anterior, diferencia } = c
  const d = (f: string) => Number(f.slice(8, 10))
  const fila = (label: string, de: (e: typeof actual) => number) => [label, entero(de(actual)), entero(de(anterior))]
  return {
    frase:
      Math.abs(diferencia) < 1
        ? ['Vas ', { b: 'igual' }, ` que en ${nombre(anterior.mes)} a la misma fecha.`]
        : [
            diferencia > 0 ? 'Sí, vas mejor: llevas ' : 'Vas por debajo: llevas ',
            monto(diferencia),
            ` ${diferencia > 0 ? 'más' : 'menos'} de ganancia que en ${nombre(anterior.mes)} a la misma fecha.`,
          ],
    tabla: {
      head: ['Concepto', `1 al ${d(actual.fecha)} ${nombre(actual.mes).slice(0, 3)}`, `1 al ${d(anterior.fecha)} ${nombre(anterior.mes).slice(0, 3)}`],
      rows: [
        fila('Ventas', (e) => e.ventas.total),
        fila('Mercadería', (e) => -e.costoVentas),
        fila('Gastos', (e) => -e.gastosOperativos.total),
      ],
      foot: fila('Ganancia', (e) => e.utilidadOperativa),
    },
    nota: ['Comparo los mismos días de cada mes, no medio mes contra uno completo.'],
    accion: MI_MES,
  }
}

/** Hoy, ayer o la semana: lo vendido y si ya cubre lo que cuestan esos días (como el Inicio). */
function pocosDias(a: Analysis, preset: 'hoy' | 'ayer' | 'semana', canal: OperacionId | null, hoy: string): RespuestaGanancia {
  const { desde, hasta } = rangoDe(preset, hoy)
  const largo = diffDays(desde, hasta) + 1
  const cuando = preset === 'hoy' ? 'Hoy' : preset === 'ayer' ? 'Ayer' : 'Esta semana'
  const dias = Array.from({ length: largo }, (_, i) => gananciaDeHoy(a, addDays(desde, i)))
  const margen = dias[0].margen
  const op = canal ? rentabilidad(a, hasta, largo).operaciones.find((o) => o.id === canal) : null
  const ventas = canal ? (op?.ventas ?? 0) : round2(dias.reduce((s, g) => s + g.ventas, 0))
  const donde = canal ? ` en ${OPERACIONES[canal].label.toLowerCase()}`.replace('yape o plin', 'Yape o Plin').replace('(pos)', '(POS)') : ''
  const accion = canal ? DONDE : { label: 'Ver ingresos', to: '/movimientos/ingresos', icon: 'trending_up' }
  if (ventas <= 0) return { frase: [`${cuando} no hay ventas registradas${donde}.`], accion }
  if (margen === null) return { frase: [`${cuando} vendiste `, { b: fmtSoles(ventas) }, `${donde}. Aún no tengo un mes cerrado para estimar tu ganancia.`], accion }
  if (!canal) {
    const vendido = round2(dias.reduce((s, g) => s + g.vendido, 0))
    const neto = round2(dias.reduce((s, g) => s + (g.neto ?? 0), 0))
    const costo = round2(dias.reduce((s, g) => s + g.costoDia, 0))
    const falta = Math.max(0, Math.ceil(dias.reduce((s, g) => s + (g.meta ?? 0), 0) - vendido))
    const pasado = preset === 'ayer'
    const e = estadoResultados(a, monthOf(hoy), hoy)
    return {
      frase:
        neto >= 0
          ? [`${cuando} ${pasado ? 'ganaste' : 'ya vas ganando'} unos `, monto(neto), '. Vendiste ', { b: fmtSoles(vendido) }, costo > 0 ? ` y ${pasado ? 'cubriste' : 'ya cubriste'} tus gastos.` : '.']
          : pasado
            ? [`${cuando} vendiste `, { b: fmtSoles(vendido) }, '. Te faltó vender ', { b: entero(falta) }, ' para cubrir los gastos del día.']
            : [`${cuando} vendiste `, { b: fmtSoles(vendido) }, '. Vende ', { b: entero(falta) }, ' más y empiezas a ganar.'],
      nota: [
        `${costo > 0 ? `${largo === 1 ? 'Tu día cuesta' : `Esos ${largo} días cuestan`} ${entero(costo)} en alquiler, servicios y contador. ` : ''}Es un estimado antes de sueldos e impuestos. En ${nombre(monthOf(hoy))} ${e.utilidadOperativa >= 0 ? 'llevas ganando' : 'vas perdiendo'} `,
        monto(e.utilidadOperativa),
        '.',
      ],
      accion: MI_MES,
    }
  }
  const gana = round2(ventas * margen - (op?.costosPropios ?? 0))
  return {
    // «Te dejan», no «ganas»: falta restar los gastos del negocio
    frase: [`${cuando} tus ventas${donde.replace(' en ventas', '')} te ${preset === 'ayer' ? 'dejaron' : 'dejan'} unos `, monto(gana), '.'],
    nota: [
      'Vendiste ',
      { b: fmtSoles(ventas) },
      ` sin IGV y te quedan cerca de S/ ${Math.round((gana / ventas) * 100)} de cada S/ 100. Es un estimado, antes de alquiler y otros gastos del mes.`,
    ],
    accion,
  }
}

function porCanal(a: Analysis, canal: OperacionId | null, fecha: string, cuando: string, hoy: string): RespuestaGanancia {
  const r = rentabilidad(a, fecha, Number(fecha.slice(8, 10)))
  const nota = ['Es lo que queda después de la mercadería y la comisión, antes de alquiler y otros gastos.']
  if (canal) {
    const op = r.operaciones.find((o) => o.id === canal)
    const label = OPERACIONES[canal].label
    if (!op) return { frase: [`${cuando} no hay `, { b: label[0].toLowerCase() + label.slice(1) }, '.'], accion: DONDE }
    return {
      frase: [`${cuando}, tus `, { b: label[0].toLowerCase() + label.slice(1) }, ' te dejaron ', monto(op.utilidad), '.'],
      tabla: {
        head: ['Concepto', 'Monto'],
        rows: [
          ['Vendiste (sin IGV)', fmtSoles(op.ventas)],
          ['Mercadería', fmtSoles(-op.costoMercaderia)],
          ...(op.costosPropios > 0 ? [[canal === 'tarjeta' ? 'Comisión del POS' : 'Costo de esperar el cobro', fmtSoles(-op.costosPropios)]] : []),
        ],
        foot: ['Te deja', fmtSoles(op.utilidad)],
      },
      nota,
      accion: DONDE,
    }
  }
  const lista = [...r.operaciones].sort((x, y) => y.utilidad - x.utilidad)
  if (!lista.length) return { frase: [`${cuando} no hay ventas registradas.`], accion: DONDE }
  const final = resultadoAlDia(a, monthOf(fecha), Number(fecha.slice(8, 10)), hoy)
  return {
    frase: [`${cuando}, lo que más te deja son las `, { b: lista[0].label[0].toLowerCase() + lista[0].label.slice(1) }, ': ', monto(lista[0].utilidad), '.'],
    tabla: { head: ['Canal', 'Vendiste', 'Te deja'], rows: lista.map((o) => [o.label.replace(/^Ventas (con |por |en |al contado por |al )?/, '').replace(/^./, (l) => l.toUpperCase()), entero(o.ventas), entero(o.utilidad)]) },
    nota: [`${nota[0]} Al final ${final.utilidadOperativa >= 0 ? 'te quedan' : 'pierdes'} `, monto(final.utilidadOperativa), '.'],
    accion: DONDE,
  }
}
