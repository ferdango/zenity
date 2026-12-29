/** La ganancia a cualquier fecha y las respuestas del chat, con las mismas cifras de las pantallas. */
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { seedBodega } from '../data/seed/bodega.ts'
import { seedFerreteria } from '../data/seed/ferreteria.ts'
import { analyze } from './engine.ts'
import { rentabilidad } from './rentabilidad.ts'
import { respuestaGanancia } from './respuestaGanancia.ts'
import { compararMismaFecha, estadoResultados, gananciaDeHoy, resultadoAlDia } from './resultados.ts'
import { fmtSoles, fmtSolesCorto } from './util.ts'

const HOY = '2026-11-18'
const vacio = { corrections: [], rules: [], extraMovements: [], overrides: {} }
const f = analyze(seedFerreteria(), vacio)
const b = analyze(seedBodega(), vacio)
const texto = (q: string, a = f) => JSON.stringify(respuestaGanancia(q, a, HOY))
const dice = (q: string, n: number, a = f) => assert.ok(texto(q, a).includes(fmtSoles(n)), `${q} → ${texto(q, a)}`)

describe('ganancia a cualquier fecha', () => {
  test('al día de hoy y al cierre coincide con el estado de resultados', () => {
    for (const a of [f, b]) {
      assert.equal(resultadoAlDia(a, '2026-11', 18, HOY).utilidadOperativa, estadoResultados(a, '2026-11', HOY).utilidadOperativa)
      assert.equal(resultadoAlDia(a, '2026-10', 31, HOY).utilidadOperativa, estadoResultados(a, '2026-10', HOY).utilidadOperativa)
    }
  })
  test('las ventas acumuladas a mitad de mes no pasan de las del mes', () => {
    const r = resultadoAlDia(f, '2026-10', 10, HOY)
    assert.equal(r.fecha, '2026-10-10')
    assert.ok(r.enCurso && r.ventas.total > 0 && r.ventas.total < estadoResultados(f, '2026-10', HOY).ventas.total)
  })
  test('un día que no existe o no llega se ajusta', () => {
    assert.equal(resultadoAlDia(f, '2026-09', 31, HOY).fecha, '2026-09-30')
    assert.equal(resultadoAlDia(f, '2026-11', 25, HOY).fecha, HOY)
  })
  test('compara los mismos días; sin mes anterior, no compara', () => {
    const c = compararMismaFecha(f, '2026-11', 18, HOY)
    assert.equal(c?.anterior.fecha, '2026-10-18')
    assert.equal(compararMismaFecha(f, '2026-08', 18, HOY), null)
    assert.equal(compararMismaFecha(f, '2026-09', 30, HOY)?.anterior.fecha, '2026-08-31')
  })
})

describe('preguntas sobre la ganancia', () => {
  const mes = estadoResultados(f, '2026-11', HOY).utilidadOperativa
  test('el mes: la cifra de Mi mes, se diga como se diga', () => {
    for (const q of ['¿cuanto voy ganando este mes?', 'cuanto llevo ganado', 'cual es mi utilidad', 'cuanto le queda al negocio', 'cuanto he ganado hasta hoy']) dice(q, mes)
    dice('cuanto gano este mes', estadoResultados(b, '2026-11', HOY).utilidadOperativa, b)
  })
  test('hoy: lo vendido, lo que falta para ganar y lo que va del mes, como en el Inicio', () => {
    const g = gananciaDeHoy(f, HOY)
    dice('¿cuanto gane hoy?', g.vendido)
    dice('¿cuanto gane hoy?', mes)
    dice('¿cuanto gane hoy?', g.neto!)
    // Un día que aún no se cubre: dice cuánto falta, no que ya gana
    const flojo = gananciaDeHoy(f, '2026-11-08')
    const r = JSON.stringify(respuestaGanancia('cuanto gane hoy', f, '2026-11-08'))
    assert.ok(r.includes(fmtSolesCorto(Math.ceil(flojo.meta! - flojo.vendido))) && /empiezas a ganar/.test(r), r)
    dice('¿cuanto gane hoy?', gananciaDeHoy(b, HOY).neto!, b)
    assert.match(texto('cuanto gane ayer'), /Ayer/)
    assert.match(texto('cuanto gane esta semana'), /Esta semana/)
  })
  test('dice que la ganancia es antes de sueldos e impuestos', () => assert.match(texto('cuanto voy ganando'), /antes de sueldos e impuestos/))
  test('un mes cerrado', () => {
    const oct = estadoResultados(f, '2026-10', HOY).utilidadOperativa
    dice('cuanto gane en octubre', oct)
    dice('cuanto gane el mes pasado', oct)
  })
  test('un día cualquiera', () => {
    dice('cuanto llevaba ganado el dia 10', resultadoAlDia(f, '2026-11', 10, HOY).utilidadOperativa)
    dice('cuanto llevaba ganado el 10 de octubre', resultadoAlDia(f, '2026-10', 10, HOY).utilidadOperativa)
    assert.match(texto('cuanto llevo ganado al 25'), /todavía no llega/)
    assert.match(texto('cuanto gane en marzo'), /no tengo datos/)
  })
  test('por canal: las cifras de Dónde ganas', () => {
    const ops = rentabilidad(f, HOY, 18).operaciones
    const de = (id: string) => ops.find((o) => o.id === id)!.utilidad
    dice('¿cuanto gane por yape este mes?', de('yape'))
    dice('cuanto gano con tarjeta', de('niubiz'))
    dice('cuanto me deja niubiz', de('niubiz'))
    dice('cuanto gane por transferencia', de('banco'))
    assert.match(texto('cuanto gane por izipay'), /no veo ventas por .*Izipay/)
    assert.match(texto('cuanto vendi por excel'), /no veo ventas por .*Excel/)
    for (const q of ['que canal me deja mas', 'que venta me deja mas', 'donde gano mas', 'que canal me conviene']) dice(q, de('banco'))
    // Y termina en la ganancia de Mi mes: no hay dos respuestas
    dice('que venta me deja mas', mes)
    assert.match(texto('cuanto gane hoy por yape'), /Hoy tus ventas por Yape te dejan/)
  })
  test('el efectivo solo se ve cuando se deposita, y el crédito cuando se cobra', () => {
    const depositos = f.movements.filter((m) => m.canal === 'DEPOSITO_EFECTIVO' && m.fecha.slice(0, 7) === '2026-11').reduce((s, m) => s + m.monto, 0)
    dice('cuanto vendi en efectivo', depositos)
    assert.match(texto('cuanto gane en efectivo'), /no el que se queda en tu caja/)
    dice('cuanto vendi al credito', rentabilidad(f, HOY, 18).operaciones.find((o) => o.id === 'pendiente')!.ventas)
  })
  test('contra el mes pasado, a la misma fecha', () => {
    const d = compararMismaFecha(f, '2026-11', 18, HOY)!.diferencia
    for (const q of ['¿como voy comparado con el mes pasado?', '¿voy mejor que el mes pasado?', 'estoy ganando mas que el mes pasado?']) dice(q, Math.abs(d))
  })
  test('lo que no es ganancia sigue su camino', () => {
    for (const q of ['cuanto gaste este mes', 'cuanto ingreso este mes', 'cuanto vendi este mes', 'que cuenta genero mas', 'como esta mi negocio']) assert.equal(respuestaGanancia(q, f, HOY), null)
  })
})
