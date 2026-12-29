/** Caja por mes: lo que ya entró, lo que se estima y los totales de la proyección. */
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { seedFerreteria } from '../data/seed/ferreteria.ts'
import { diasHastaFinDeMes, mesesDeCaja, resumenProyeccion } from './cajaMeses.ts'
import { proyectarCaja } from './cashflow.ts'
import { analyze } from './engine.ts'

const HOY = '2026-11-18'
const a = analyze(seedFerreteria(), { corrections: [], rules: [], extraMovements: [], overrides: {} })
const caja = proyectarCaja(a, [], HOY, diasHastaFinDeMes(HOY, 2))
const meses = mesesDeCaja(a, caja, HOY)
const cerca = (x: number, y: number, margen = 0.05) => assert.ok(Math.abs(x - y) <= margen, `${x} ≠ ${y}`)

describe('caja por mes', () => {
  test('va del primer mes con datos al último proyectado, completo', () => {
    assert.deepEqual(meses.map((m) => [m.mes, m.tipo]), [
      ['2026-08', 'pasado'],
      ['2026-09', 'pasado'],
      ['2026-10', 'pasado'],
      ['2026-11', 'curso'],
      ['2026-12', 'futuro'],
      ['2027-01', 'futuro'],
    ])
    assert.equal(caja.serie[caja.serie.length - 1].fecha, '2027-01-31')
  })

  test('lo pasado no lleva estimaciones y lo futuro no lleva movimientos', () => {
    for (const m of meses) {
      if (m.tipo === 'pasado') assert.equal(m.entraria + m.saldria, 0)
      if (m.tipo === 'futuro') assert.equal(m.entro + m.salio, 0)
    }
  })

  test('cada cierre es el anterior más lo que entra menos lo que sale', () => {
    for (let i = 1; i < meses.length; i++) {
      const m = meses[i]
      cerca(m.cierre, meses[i - 1].cierre + m.entro + m.entraria - m.salio - m.saldria)
    }
  })

  test('los grupos de la proyección suman lo mismo que los meses', () => {
    const r = resumenProyeccion(caja)
    const total = (xs: Array<{ monto: number }>) => xs.reduce((t, x) => t + x.monto, 0)
    // Las ventas y compras estimadas se redondean por semana: basta con un sol de margen
    cerca(total(r.entra), meses.reduce((t, m) => t + m.entraria, 0), 1)
    cerca(total(r.sale), meses.reduce((t, m) => t + m.saldria, 0), 1)
  })

  test('las facturas vencidas van aparte: no se cuentan como dinero seguro', () => {
    assert.equal(resumenProyeccion(caja).vencido, 4130)
  })
})
