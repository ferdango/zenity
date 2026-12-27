/** Rangos de fechas para Ingresos y Egresos. */
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { enRango, etiquetaRango, mesDeRango, normalizar, rangoDe, rangoDeMes } from './rangos.ts'

const HOY = '2026-11-18' // miércoles

describe('rangos de fechas', () => {
  test('hoy, ayer, la semana (lunes a hoy) y el mes hasta hoy', () => {
    assert.deepEqual(rangoDe('hoy', HOY), { desde: '2026-11-18', hasta: '2026-11-18' })
    assert.deepEqual(rangoDe('ayer', HOY), { desde: '2026-11-17', hasta: '2026-11-17' })
    assert.deepEqual(rangoDe('semana', HOY), { desde: '2026-11-16', hasta: '2026-11-18' })
    assert.deepEqual(rangoDe('mes', HOY), { desde: '2026-11-01', hasta: '2026-11-18' })
  })

  test('el domingo cierra la semana que empezó el lunes; ayer del día 1 es el mes anterior', () => {
    assert.deepEqual(rangoDe('semana', '2026-11-22'), { desde: '2026-11-16', hasta: '2026-11-22' })
    assert.deepEqual(rangoDe('ayer', '2026-11-01'), { desde: '2026-10-31', hasta: '2026-10-31' })
  })

  test('un rango a mano se ordena e incluye ambos extremos (con hora)', () => {
    const r = normalizar({ desde: '2026-11-15', hasta: '2026-11-01' })
    assert.deepEqual(r, { desde: '2026-11-01', hasta: '2026-11-15' })
    assert.ok(enRango('2026-11-15T23:59', r))
    assert.ok(!enRango('2026-11-16T00:01', r))
  })

  test('etiquetas cortas', () => {
    assert.equal(etiquetaRango('hoy', rangoDe('hoy', HOY)), 'Hoy · 18/11')
    assert.equal(etiquetaRango('semana', rangoDe('semana', HOY)), 'Esta semana · 16/11 – 18/11')
    assert.equal(etiquetaRango('mes', rangoDe('mes', HOY)), 'Noviembre')
    assert.equal(etiquetaRango('rango', { desde: '2026-10-01', hasta: '2026-11-15' }), '01/10 – 15/11')
  })

  test('un mes entero: hasta su último día, o hasta hoy si está en curso', () => {
    assert.deepEqual(rangoDeMes('2026-10', HOY), { desde: '2026-10-01', hasta: '2026-10-31' })
    assert.deepEqual(rangoDeMes('2026-11', HOY), rangoDe('mes', HOY))
    assert.equal(etiquetaRango('rango', rangoDeMes('2026-10', HOY)), 'Octubre')
    assert.equal(mesDeRango(rangoDeMes('2026-10', HOY), HOY), '2026-10')
    assert.equal(mesDeRango(rangoDe('mes', HOY), HOY), '2026-11')
    assert.equal(mesDeRango(rangoDe('semana', HOY), HOY), null)
    assert.equal(mesDeRango({ desde: '2026-10-01', hasta: '2026-10-15' }, HOY), null)
  })
})
