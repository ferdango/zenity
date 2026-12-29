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
    assert.match(gasto.indicacion, /Pide factura/)
    assert.ok(gasto.opciones.every((o) => o.to === '/rentabilidad?periodo=trimestre'))
  })

  test('con lo que va del mes, dice «este mes» y no el total de 90 días', () => {
    const lista = consejos({ ...base, rentabilidad: rentabilidad(a, HOY, 18) })
    const op = lista.find((c) => c.id === 'mejor-operacion')!
    assert.equal(op.titulo, 'Este mes te deja más vender al contado por transferencia')
    assert.equal(op.cifra?.monto, 4767)
    assert.match(op.dato, /este mes, antes de tus gastos/)
    assert.equal(op.opciones[0].to, '/rentabilidad')
    for (const c of lista) assert.ok(c.titulo.length <= 60, c.titulo)
  })

  test('un día flojo a media mañana no es una alarma', () => {
    assert.ok(!consejos(base).some((c) => c.tema === 'ventas' && c.tono === 'atencion'))
  })

  test('cada consejo trae su dato y al menos una opción para actuar', () => {
    const lista = consejos(base)
    assert.ok(lista.length >= 3)
    for (const c of lista) {
      assert.ok(c.titulo.length > 0 && c.dato.length > 0, c.id)
      // Avisos cortos: título e indicación se leen de un vistazo
      assert.ok(c.titulo.length <= 60, `${c.id}: título largo`)
      assert.ok(c.indicacion.length > 0 && c.indicacion.length <= 60, `${c.id}: indicación larga`)
      assert.ok(c.opciones.length > 0, `${c.id} sin opciones`)
      assert.ok(c.opciones.every((o) => o.to.startsWith('/')), c.id)
    }
  })

  test('van ordenados por prioridad y un bache de caja es un aviso', () => {
    const pago = { fecha: '2026-12-15', concepto: 'Pago grande de prueba', monto: -3_052, certeza: 'ALTA' as const, fuente: 'RECURRENTE' as const }
    const lista = consejos({ ...base, caja: proyectarCaja(a, [], HOY, 60, [pago]) })
    for (let i = 1; i < lista.length; i++) assert.ok(lista[i - 1].prioridad >= lista[i].prioridad)
    const caja = lista.find((c) => c.tema === 'caja')!
    assert.equal(caja.id, 'caja')
    assert.notEqual(caja.tono, 'bien')
    // El día en que empieza a quedar justa (16/12), no el punto más bajo (20/12)
    assert.equal(caja.cuando, 'En 28 días')
    assert.match(caja.indicacion, /antes del 16 dic/)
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

  test('agrupa por momento y resume en una frase', () => {
    const lista = consejos(base)
    const g = porMomento(lista)
    assert.equal(g.ahora.length + g.prevenir.length + g.oportunidad.length, lista.length)
    assert.match(resumenConsejero(lista), /^\d+ cosas? para atender/)
    assert.equal(resumenConsejero([]), 'Todo en orden. Te aviso apenas vea algo.')
  })
})
