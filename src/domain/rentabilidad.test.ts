/** Qué operación deja más utilidad y qué gasto hace perder más (últimos 90 días). */
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { seedBodega } from '../data/seed/bodega.ts'
import { seedFerreteria } from '../data/seed/ferreteria.ts'
import { analyze } from './engine.ts'
import { deVentasAGanancia, rentabilidad, rentabilidadDelMes } from './rentabilidad.ts'
import { resultadoAlDia } from './resultados.ts'

const HOY = '2026-11-18'
const vacio = { corrections: [], rules: [], extraMovements: [], overrides: {} }
const ferreteria = rentabilidad(analyze(seedFerreteria(), vacio), HOY)
const bodega = rentabilidad(analyze(seedBodega(), vacio), HOY)

describe('rentabilidad por operación', () => {
  test('mira los últimos 90 días y reparte todas las ventas entre las operaciones', () => {
    assert.equal(ferreteria.desde, '2026-08-21')
    const suma = ferreteria.operaciones.reduce((s, o) => s + o.ventas, 0)
    assert.ok(Math.abs(suma - ferreteria.ventas) < 1)
    const participacion = ferreteria.operaciones.reduce((s, o) => s + o.participacion, 0)
    assert.ok(Math.abs(participacion - 1) < 0.001)
  })

  test('ordena por utilidad y cada una resta mercadería y sus costos propios', () => {
    const ops = ferreteria.operaciones
    for (let i = 1; i < ops.length; i++) assert.ok(ops[i - 1].utilidad >= ops[i].utilidad)
    for (const o of ops) assert.ok(Math.abs(o.ventas - o.costoMercaderia - o.costosPropios - o.utilidad) < 0.05, o.id)
    assert.equal(ferreteria.mejorOperacion?.id, ops[0].id)
  })

  test('el crédito paga el costo de esperar y la tarjeta la comisión del POS', () => {
    const credito = ferreteria.operaciones.find((o) => o.id === 'credito')!
    const yape = ferreteria.operaciones.find((o) => o.id === 'yape')!
    const tarjeta = ferreteria.operaciones.find((o) => o.id === 'tarjeta')!
    assert.ok(credito.costosPropios > 0 && /días para cobrar/.test(credito.detalleCostos!))
    assert.ok(tarjeta.costosPropios > 0 && /Comisión del POS/.test(tarjeta.detalleCostos!))
    assert.equal(yape.costosPropios, 0)
    assert.ok(yape.por100 > credito.por100)
    // El crédito deja más en total, pero Yape deja más por cada S/ 100
    assert.equal(ferreteria.mejorOperacion?.id, 'credito')
    assert.equal(ferreteria.mejorPor100?.id, 'yape')
  })
})

describe('gasto que más te hace perder', () => {
  test('las compras sin factura pierden el IGV y la renta; las comisiones se pierden completas', () => {
    const pierde = ferreteria.gastoQueMasPierde!
    assert.equal(pierde.id, 'insumos')
    assert.match(pierde.motivoPerdida!, /sin factura/)
    // S/ 2,120 sin factura: IGV (≈ S/ 323) + renta RMT 10% de la base (≈ S/ 180)
    assert.ok(Math.abs(pierde.perdida - 503.05) < 1)
    const comisiones = ferreteria.gastos.find((g) => g.id === 'comisiones')!
    assert.equal(comisiones.perdida, comisiones.total)
    assert.ok(ferreteria.perdidaTotal >= pierde.perdida)
  })

  test('el gasto que más pesa sale sin la mercadería, sueldos, retiros, préstamos ni impuestos', () => {
    assert.equal(ferreteria.gastoQueMasPesa?.id, 'alquiler')
    for (const g of ferreteria.gastos) assert.ok(!['insumos', 'planilla', 'retiro_dueno', 'prestamos', 'impuestos'].includes(g.id))
  })

  test('en el Nuevo RUS no hay IGV que recuperar: no se inventa una pérdida', () => {
    assert.equal(bodega.gastoQueMasPierde, null)
    assert.equal(bodega.perdidaTotal, 0)
    assert.equal(bodega.mejorOperacion?.id, 'efectivo')
  })
})

describe('de lo que dejan las ventas a la ganancia', () => {
  test('los pasos suman exactamente la ganancia de Mi mes, cualquier día y en los dos negocios', () => {
    for (const x of [analyze(seedFerreteria(), vacio), analyze(seedBodega(), vacio)])
      for (const mes of ['2026-10', '2026-11'])
        for (let d = 1; d <= (mes === '2026-10' ? 31 : 18); d++) {
          const dia = `${mes}-${String(d).padStart(2, '0')}`
          const e = resultadoAlDia(x, mes, d, HOY)
          const pasos = deVentasAGanancia(rentabilidad(x, dia, d), e)
          const suma = pasos.filter((p) => p.id !== 'ganancia').reduce((s, p) => s + p.monto, 0)
          assert.ok(Math.abs(suma - e.utilidadOperativa) < 0.02, `${dia}: ${suma} ≠ ${e.utilidadOperativa}`)
          assert.equal(pasos.at(-1)!.monto, e.utilidadOperativa)
          // La lista de gastos suma los gastos de Mi mes
          const lista = rentabilidadDelMes(x, dia, e).gastos.reduce((s, y) => s + y.total, 0)
          assert.ok(Math.abs(lista - e.gastosOperativos.total) < 0.02, dia)
        }
  })
})
