/** F-06 · Proyección de caja: planilla, impuestos por régimen y promesas. */
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { seedFerreteria } from '../data/seed/ferreteria.ts'
import { proximoVencimiento, vencimientoSunat } from './calendar.ts'
import { proyectarCaja, semanasDeCaja, tramoBajoColchon } from './cashflow.ts'
import { analyze } from './engine.ts'
import type { RegimenTributario } from './types.ts'

const data = seedFerreteria()
const HOY = '2026-11-18'
const a = analyze(data, { corrections: [], rules: [], extraMovements: [] })

describe('calendario peruano', () => {
  test('vencimiento SUNAT según el último dígito del RUC (cronograma mock)', () => {
    assert.equal(vencimientoSunat('2026-11', '20605125990'), '2026-12-16')
    assert.deepEqual(proximoVencimiento('20605125990', HOY), { periodo: '2026-11', fecha: '2026-12-16', dias: 28 })
  })
})

describe('proyección de caja', () => {
  test('los pagos del equipo son solo los sueldos de fin de mes', () => {
    const r = proyectarCaja(a, [], HOY, 60)
    const planilla = r.eventos.filter((e) => e.fuente === 'PLANILLA')
    assert.deepEqual(planilla.map((e) => [e.fecha, e.monto]), [['2026-11-30', -5600], ['2026-12-31', -5600]])
    assert.ok(!r.eventos.some((e) => /gratificaci|CTS/i.test(e.concepto)))
  })

  test('el régimen elegido cambia los impuestos que se proyectan', () => {
    const total = (regimenTributario: RegimenTributario) => {
      const x = analyze(data, { corrections: [], rules: [], extraMovements: [], overrides: { regimenTributario } })
      return -proyectarCaja(x, [], HOY, 60).eventos.find((e) => e.fuente === 'IMPUESTOS')!.monto
    }
    assert.ok(total('NRUS') < total('RMT'))
    assert.ok(total('RMT') < total('RER'))
    assert.equal(total('RER'), total('GENERAL')) // los dos adelantan 1.5% al mes
  })

  test('una promesa de pago aparece como evento MEDIA y reduce la caída de diciembre', () => {
    const sin = proyectarCaja(a, [], HOY, 60)
    const factura = data.comprobantes.find((c) => c.total === 2950)!
    const con = proyectarCaja(a, [{ comprobanteId: factura.id, fecha: '2026-12-04', monto: 2950, registradaEn: HOY }], HOY, 60)
    const ev = con.eventos.find((e) => e.fuente === 'PROMESA')
    assert.equal(ev?.certeza, 'MEDIA')
    assert.equal(ev?.monto, 2950)
    const dia = (r: typeof sin) => r.serie.find((p) => p.fecha === '2026-12-20')!.base
    assert.equal(Math.round(dia(con) - dia(sin)), 2950)
  })

  test('cada evento tiene fuente y certeza', () => {
    for (const e of proyectarCaja(a, [], HOY, 90).eventos) {
      assert.ok(e.fuente && e.certeza && e.concepto)
    }
  })
})

describe('gráfico de caja en una frase', () => {
  const p = (fecha: string, base: number) => ({ fecha, base, pesimista: base })

  test('el tramo bajo el colchón va del primer al último día debajo', () => {
    const serie = [p('2026-11-18', 9000), p('2026-11-19', 7000), p('2026-11-20', 8500), p('2026-11-21', 6000), p('2026-11-22', 9000)]
    assert.deepEqual(tramoBajoColchon(serie, 7659), { desde: '2026-11-19', hasta: '2026-11-21' })
  })

  test('si nunca baja del colchón, no hay tramo', () => {
    assert.equal(tramoBajoColchon([p('2026-11-18', 9000), p('2026-11-19', 8000)], 7659), null)
  })
})

describe('caja por semanas (gráfico de barras)', () => {
  test('agrupa de 7 en 7 desde hoy y guarda el día más bajo de cada semana', () => {
    const serie = Array.from({ length: 10 }, (_, i) => ({ fecha: `2026-11-${String(18 + i).padStart(2, '0')}`, base: 9000 - (i === 3 ? 3000 : 0) - (i === 8 ? 500 : 0), pesimista: 0 }))
    const s = semanasDeCaja(serie)
    assert.equal(s.length, 2)
    assert.deepEqual([s[0].desde, s[0].hasta], ['2026-11-18', '2026-11-24'])
    assert.equal(s[0].minimo.fecha, '2026-11-21')
    assert.equal(s[0].minimo.base, 6000)
    assert.deepEqual([s[1].desde, s[1].hasta], ['2026-11-25', '2026-11-27'])
    assert.equal(s[1].minimo.base, 8500)
  })

  test('con el seed, 60 días son 9 semanas', () => {
    assert.equal(semanasDeCaja(proyectarCaja(a, [], HOY, 60).serie).length, 9)
  })
})

