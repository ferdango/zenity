/** Zenity consejero: los datos del negocio se vuelven consejos con su dato y sus opciones. */
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { seedFerreteria } from '../data/seed/ferreteria.ts'
import { proyectarCaja } from './cashflow.ts'
import { cobrosDetectados, porCobrar } from './collections.ts'
import { consejos, type EntradaConsejos, porMomento, resumenConsejero } from './consejos.ts'
import { analyze } from './engine.ts'
import { rentabilidad } from './rentabilidad.ts'
import { gananciaDeHoy, historicoResultados } from './resultados.ts'
import { resumenSunat } from './sunat.ts'

const HOY = '2026-11-18'
const a = analyze(seedFerreteria(), { corrections: [], rules: [], extraMovements: [], overrides: {} })
const base: EntradaConsejos = {
  hoy: HOY,
  caja: proyectarCaja(a, [], HOY, 60),
  cobranzas: porCobrar(a, [], HOY),
  cobrosPorConfirmar: cobrosDetectados(a, HOY).porConfirmar.length,
  porRevisar: a.porRevisar.length,
  sunat: resumenSunat(a, HOY),
  ganancia: gananciaDeHoy(a, HOY),
  resultados: historicoResultados(a, HOY),
  gastoPersonalMes: 820,
  sueldoDueno: null,
  configPendiente: true,
  rentabilidad: rentabilidad(a, HOY),
}

describe('consejos', () => {
  test('responde qué operación deja más utilidad y qué gasto hace perder más', () => {
    const lista = consejos(base)
    const op = lista.find((c) => c.id === 'mejor-operacion')!
    assert.match(op.titulo, /vender al crédito/)
    assert.match(op.dato, /vender por Yape o Plin te deja S\/ 40/)
    const gasto = lista.find((c) => c.id === 'gasto-pierde')!
    assert.match(gasto.titulo, /compras de mercadería/)
    assert.match(gasto.dato, /Pide factura/)
    assert.ok(gasto.opciones.every((o) => o.to === '/rentabilidad'))
  })

  test('cada consejo trae su dato y al menos una opción para actuar', () => {
    const lista = consejos(base)
    assert.ok(lista.length >= 3)
    for (const c of lista) {
      assert.ok(c.titulo.length > 0 && c.dato.length > 0, c.id)
      assert.ok(c.opciones.length > 0, `${c.id} sin opciones`)
      assert.ok(c.opciones.every((o) => o.to.startsWith('/')), c.id)
    }
  })

  test('van ordenados por prioridad y el bache de caja de la demo es un aviso', () => {
    const lista = consejos(base)
    for (let i = 1; i < lista.length; i++) assert.ok(lista[i - 1].prioridad >= lista[i].prioridad)
    const caja = lista.find((c) => c.tema === 'caja')!
    assert.equal(caja.id, 'caja')
    assert.notEqual(caja.tono, 'bien')
    assert.equal(caja.cuando, 'En 32 días')
  })

  test('sin bache, la caja sana también es un consejo (tranquilidad)', () => {
    const sana = { ...base.caja, alerta: null }
    const c = consejos({ ...base, caja: sana }).find((x) => x.tema === 'caja')!
    assert.equal(c.id, 'caja-sana')
    assert.equal(c.tono, 'bien')
  })

  test('lo vencido se atiende hoy y lo que solo el dueño sabe pide su respuesta', () => {
    const lista = consejos(base)
    const vencido = lista.find((c) => c.id === 'cobrar-vencido')
    if (base.cobranzas.some((c) => c.diasVencidos > 0)) assert.equal(vencido?.momento, 'ahora')
    const revisar = consejos({ ...base, porRevisar: 3 }).find((c) => c.id === 'revisar')!
    assert.equal(revisar.tuRespuesta, true)
    assert.match(revisar.titulo, /3 movimientos/)
  })

  test('sueldo de dueño: sugerir definirlo o avisar si se pasó', () => {
    assert.ok(consejos(base).some((c) => c.id === 'sueldo'))
    assert.ok(consejos({ ...base, sueldoDueno: 500 }).some((c) => c.id === 'sueldo-pasado'))
    assert.ok(!consejos({ ...base, sueldoDueno: 2000 }).some((c) => c.tema === 'sueldo'))
  })

  test('agrupa por momento y resume en una frase', () => {
    const lista = consejos(base)
    const g = porMomento(lista)
    assert.equal(g.ahora.length + g.prevenir.length + g.oportunidad.length, lista.length)
    assert.match(resumenConsejero(lista), /^Revisé tus números: \d+ cosas merecen tu atención/)
    assert.equal(resumenConsejero([]), 'Todo en orden. Te aviso apenas vea algo.')
  })
})
