/** La ganancia a cualquier fecha y las respuestas del chat, con las mismas cifras de las pantallas. */
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { seedBodega } from '../data/seed/bodega.ts'
import { seedFerreteria } from '../data/seed/ferreteria.ts'
import { analyze } from './engine.ts'
import { rentabilidad } from './rentabilidad.ts'
import { respuestaGanancia } from './respuestaGanancia.ts'
import { compararMismaFecha, estadoResultados, gananciaDeHoy, resultadoAlDia } from './resultados.ts'
import { fmtSoles } from './util.ts'

const HOY = '2026-11-18'
const vacio = { corrections: [], rules: [], extraMovements: [], overrides: {} }
const f = analyze(seedFerreteria(), vacio)
const b = analyze(seedBodega(), vacio)
const texto = (q: string, a = f) => JSON.stringify(respuestaGanancia(q, a, HOY))
const dice = (q: string, n: number, a = f) => assert.ok(texto(q, a).includes(fmtSoles(n)), `${q} → ${texto(q, a)}`)

describe('ganancia a cualquier fecha', () => {
  test('al día de hoy y al cierre coincide con el estado de resultados', () => {
    for (const a of [f, b]) {
      assert.equal(resultadoAlDia(a, '2026-11', 18, HOY).utilidadNeta, estadoResultados(a, '2026-11', HOY).utilidadNeta)
      assert.equal(resultadoAlDia(a, '2026-10', 31, HOY).utilidadNeta, estadoResultados(a, '2026-10', HOY).utilidadNeta)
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
  const mes = estadoResultados(f, '2026-11', HOY).utilidadNeta
  test('el mes: la cifra de Mi mes, se diga como se diga', () => {
    for (const q of ['¿cuanto voy ganando este mes?', 'cuanto llevo ganado', 'cual es mi utilidad', 'cuanto le queda al negocio', 'cuanto he ganado hasta hoy']) dice(q, mes)
    dice('cuanto gano este mes', estadoResultados(b, '2026-11', HOY).utilidadNeta, b)
  })
  test('hoy: la cifra del Inicio', () => dice('¿cuanto gane hoy?', gananciaDeHoy(f, HOY).ganancia!))
  test('un mes cerrado', () => {
    const oct = estadoResultados(f, '2026-10', HOY).utilidadNeta
    dice('cuanto gane en octubre', oct)
    dice('cuanto gane el mes pasado', oct)
  })
  test('un día cualquiera', () => {
    dice('cuanto llevaba ganado el dia 10', resultadoAlDia(f, '2026-11', 10, HOY).utilidadNeta)
    dice('cuanto llevaba ganado el 10 de octubre', resultadoAlDia(f, '2026-10', 10, HOY).utilidadNeta)
    assert.match(texto('cuanto llevo ganado al 25'), /todavía no llega/)
    assert.match(texto('cuanto gane en marzo'), /no tengo datos/)
  })
  test('por canal: las cifras de Dónde ganas', () => {
    const ops = rentabilidad(f, HOY, 18).operaciones
    const de = (id: string) => ops.find((o) => o.id === id)!.utilidad
    dice('¿cuanto gane por yape este mes?', de('yape'))
    dice('cuanto gano con tarjeta', de('tarjeta'))
    dice('cuanto vendi en efectivo', de('efectivo'))
    dice('que canal me deja mas', de('transferencia'))
    assert.match(texto('cuanto gane hoy por yape'), /Hoy/)
  })
  test('contra el mes pasado, a la misma fecha', () => {
    const d = compararMismaFecha(f, '2026-11', 18, HOY)!.diferencia
    for (const q of ['¿como voy comparado con el mes pasado?', '¿voy mejor que el mes pasado?', 'estoy ganando mas que el mes pasado?']) dice(q, Math.abs(d))
  })
  test('lo que no es ganancia sigue su camino', () => {
    for (const q of ['cuanto gaste este mes', 'cuanto ingreso este mes', 'cuanto vendi este mes', 'que cuenta genero mas', 'como esta mi negocio']) assert.equal(respuestaGanancia(q, f, HOY), null)
  })
})
