/** Preguntas de un dueño con varios canales: la respuesta usa las cifras de las pantallas. */
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { analyze } from '../domain/engine.ts'
import { deVentasAGanancia, rentabilidad, rentabilidadDelMes } from '../domain/rentabilidad.ts'
import { estadoResultados, gananciaDeHoy, historicoResultados, mismaFechaAntes } from '../domain/resultados.ts'
import { type GananciaNegocio, respuestaGanancia } from './chatGanancia.ts'
import { seedBodega } from './seed/bodega.ts'
import { seedFerreteria } from './seed/ferreteria.ts'

const HOY = '2026-11-18'
const sinCambios = { corrections: [], rules: [], extraMovements: [], overrides: {} }
const a = analyze(seedFerreteria(), sinCambios)
const g: GananciaNegocio = { hoy: gananciaDeHoy(a, HOY), meses: historicoResultados(a, HOY), antes: mismaFechaAntes(a, HOY), canales: rentabilidad(a, HOY, 18) }
const m = (n: number) => n.toFixed(2)
const normal = (q: string) => q.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const pregunta = (q: string) => {
  const r = respuestaGanancia(normal(q), g, 'Ferretería', m)
  return r && JSON.stringify(r)
}
const neta = m(g.meses.at(-1)!.utilidadNeta)
const yape = m(g.canales.operaciones.find((o) => o.id === 'yape')!.utilidad)

describe('chat: ganancia', () => {
  test('cuánto va ganando en el mes: la misma cifra de Mi mes', () => {
    for (const q of ['¿Cuánto voy ganando este mes?', '¿Cuánto le queda al negocio?', '¿Cómo está mi negocio?', '¿Cuánto gané hasta hoy?', '¿Estoy perdiendo?'])
      assert.ok(pregunta(q)?.includes(neta), q)
  })

  test('hoy, por canal y qué venta deja más', () => {
    // El mismo «vendiste» y «te falta» del Inicio, y lo que va del mes
    const hoy = pregunta('¿Cuánto gané hoy?')!
    for (const n of [g.hoy.vendido, Math.ceil(g.hoy.meta! - g.hoy.vendido)]) assert.ok(hoy.includes(m(n)), hoy)
    assert.ok(hoy.includes(neta))
    assert.ok(pregunta('¿Cuánto gané por Yape este mes?')?.includes(yape))
    assert.ok(pregunta('¿Cuánto vendí con tarjeta?')?.includes('con tarjeta'))
    for (const q of ['¿Qué venta me deja más?', '¿Qué canal me conviene?', '¿Dónde gano más?']) assert.match(pregunta(q)!, /transferencia.*4767\.03/, q)
  })

  test('comparar usa la misma fecha del mes anterior; otro mes, su cierre', () => {
    for (const q of ['¿Cómo voy comparado con el mes pasado?', '¿Gano más que el mes pasado?']) assert.match(pregunta(q)!, /al 18 de octubre/, q)
    assert.ok(pregunta('¿Cuánto gané en octubre?')?.includes('8287.26'))
    assert.ok(pregunta('¿Cuánto gané el mes pasado?')?.includes('8287.26'))
  })

  test('lo que no es ganancia lo responde el resto del chat', () => {
    for (const q of ['¿Cuánto salió este mes?', '¿Cuánto gasté en Yape?', '¿Cuánto ingresó este mes?', 'Explícame este balance']) assert.equal(pregunta(q), null, q)
  })
})

describe('de lo que dejan las ventas a la ganancia', () => {
  test('los pasos suman exactamente la ganancia de Mi mes, cualquier día y en los dos negocios', () => {
    for (const x of [a, analyze(seedBodega(), sinCambios)])
      for (const mes of ['2026-10', '2026-11'])
        for (let d = 1; d <= (mes === '2026-10' ? 31 : 18); d++) {
          const hoy = `${mes}-${String(d).padStart(2, '0')}`
          const e = estadoResultados(x, mes, hoy)
          const pasos = deVentasAGanancia(rentabilidad(x, hoy, d), e)
          const suma = pasos.filter((p) => p.id !== 'ganancia').reduce((s, p) => s + p.monto, 0)
          assert.ok(Math.abs(suma - e.utilidadNeta) < 0.02, `${hoy}: ${suma} ≠ ${e.utilidadNeta}`)
          assert.equal(pasos.at(-1)!.monto, e.utilidadNeta)
          // La lista de gastos (sin la comisión, ya restada en las ventas) suma los gastos de Mi mes
          const lista = rentabilidadDelMes(x, hoy, e).gastos.filter((y) => y.id !== 'comisiones').reduce((s, y) => s + y.total, 0)
          assert.ok(Math.abs(lista - e.gastosOperativos.total) < 0.02, hoy)
        }
  })
})
