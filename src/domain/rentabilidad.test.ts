/** Qué operación deja más utilidad y qué gasto hace perder más (últimos 90 días). */
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { seedBodega } from '../data/seed/bodega.ts'
import { seedFerreteria } from '../data/seed/ferreteria.ts'
import { analyze } from './engine.ts'
import { canalDeVenta, deVentasAGanancia, rentabilidad, rentabilidadDelMes } from './rentabilidad.ts'
import { resultadoAlDia } from './resultados.ts'

const HOY = '2026-11-18'
const vacio = { corrections: [], rules: [], extraMovements: [], overrides: {} }
const ferreteria = rentabilidad(analyze(seedFerreteria(), vacio), HOY)
const bodega = rentabilidad(analyze(seedBodega(), vacio), HOY)

describe('rentabilidad por canal', () => {
  test('mira los últimos 90 días y reparte todas las ventas entre los canales', () => {
    assert.equal(ferreteria.desde, '2026-08-21')
    const suma = ferreteria.operaciones.reduce((s, o) => s + o.ventas, 0)
    assert.ok(Math.abs(suma - ferreteria.ventas) < 1)
    const participacion = ferreteria.operaciones.reduce((s, o) => s + o.participacion, 0)
    assert.ok(Math.abs(participacion - 1) < 0.001)
  })

  test('ordena por utilidad y cada una resta mercadería y sus costos propios', () => {
    const ops = ferreteria.operaciones.filter((o) => o.id !== 'pendiente')
    for (let i = 1; i < ops.length; i++) assert.ok(ops[i - 1].utilidad >= ops[i].utilidad)
    for (const o of ops) assert.ok(Math.abs(o.ventas - o.costoMercaderia - o.costosPropios - o.utilidad) < 0.05, o.id)
    assert.equal(ferreteria.mejorOperacion?.id, ops[0].id)
  })

  test('cada venta cuenta en la conexión donde entró el dinero', () => {
    assert.equal(canalDeVenta({ canal: 'YAPE', glosa: 'YAPE MARIA' }), 'yape')
    assert.equal(canalDeVenta({ canal: 'POS_LIQUIDACION', glosa: 'ABONO LIQUIDACION NIUBIZ 0012' }), 'niubiz')
    assert.equal(canalDeVenta({ canal: 'POS_LIQUIDACION', glosa: 'ABONO IZIPAY' }), 'izipay')
    assert.equal(canalDeVenta({ canal: 'TRANSFERENCIA', glosa: 'PLIN JUAN' }), 'plin')
    assert.equal(canalDeVenta({ canal: 'TRANSFERENCIA', glosa: 'TRANSF. ANDINA' }), 'banco')
    assert.equal(canalDeVenta({ canal: 'DEPOSITO_EFECTIVO', glosa: 'DEPOSITO EFECTIVO' }), 'banco')
    assert.equal(canalDeVenta(undefined), 'pendiente')
  })

  test('cada canal reparte sus ventas por forma de pago', () => {
    for (const r of [ferreteria, bodega]) for (const o of r.operaciones) assert.ok(Math.abs(o.formas.reduce((s, x) => s + x.ventas, 0) - o.ventas) < 0.05, o.id)
    const banco = ferreteria.operaciones.find((o) => o.id === 'banco')!
    assert.deepEqual(banco.formas.map((x) => x.label).sort(), ['Depósitos de efectivo', 'Facturas al crédito', 'Transferencias'])
    assert.deepEqual(bodega.operaciones.map((o) => o.formas.map((x) => x.label)), [['Depósitos de efectivo'], ['Yape']])
  })

  test('el POS paga su comisión, el crédito cuesta esperarlo y lo no cobrado va al final sin competir', () => {
    const de = (id: string) => ferreteria.operaciones.find((o) => o.id === id)!
    assert.ok(de('niubiz').comision > 0 && /Comisión del POS/.test(de('niubiz').detalleCostos!))
    assert.ok(de('banco').espera > 0 && /días para cobrar/.test(de('banco').detalleCostos!))
    assert.equal(de('yape').costosPropios, 0)
    assert.equal(ferreteria.operaciones.at(-1)!.id, 'pendiente')
    assert.equal(ferreteria.mejorOperacion?.id, 'banco')
    // Yape y el banco dejan S/ 40 de cada S/ 100: no se dice que uno gana al otro
    assert.equal(ferreteria.mejorPor100, null)
    const mes = rentabilidad(analyze(seedFerreteria(), vacio), HOY, 18)
    assert.equal(mes.peorPor100?.id, 'niubiz')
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
    // Lo que vende en efectivo solo se ve al depositarlo: cuenta en su banco
    assert.deepEqual(bodega.operaciones.map((o) => o.id), ['banco', 'yape'])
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
