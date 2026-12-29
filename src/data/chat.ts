import { HOY } from '../config/demo'
import type { Analysis } from '../domain/engine'
import { respuestaGanancia } from '../domain/respuestaGanancia'
import { saldoEnCuentas, tipoConexion } from '../domain/conexiones'
import type { ResumenSunat } from '../domain/sunat'
import { formatMoney, MONTHS } from '../lib/format'
import { getSource } from './sources'
import type { Ledger } from './ledger'
import type { Connection, RichText } from './mock'
import { accountTotals, categoryTotals, getPeriod, getTransactions, periodLabel, periodoComparado, totals, variation } from './selectors'
import { formatDue, rateLabel, REGIMENES, renta, type Sire, sirePeriod, vencimiento } from './sire'

export type ChatText = RichText | string

export type ChatBlock =
  | { type: 'p'; text: ChatText }
  | { type: 'list'; items: ChatText[] }
  | { type: 'table'; head: string[]; rows: string[][]; foot?: string[] }
  | { type: 'actions'; items: Array<{ label: string; to: string; icon: string }> }

/** Las preguntas que todo dueño de negocio necesita responder en segundos. */
export const SUGGESTIONS = [
  { label: '¿Cómo está mi negocio?', icon: 'query_stats' },
  { label: '¿Cuánto ingresó este mes?', icon: 'trending_up' },
  { label: '¿Cuánto salió este mes?', icon: 'trending_down' },
  { label: '¿Cuánto voy ganando este mes?', icon: 'savings' },
  { label: 'Subir un archivo', icon: 'upload_file', upload: true },
] as const

const m = (n: number, sign: 'auto' | 'always' = 'auto') => formatMoney(n, sign)

function normalize(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

interface Context {
  connections: Connection[]
  periodKey: string
  ledger: Ledger
  /** Nombre del negocio (RUC) activo */
  business: string
  ruc: string
  /** Comprobantes del SIRE del negocio activo */
  sire: Sire
  /** Datos del negocio para responder por su ganancia con las cifras de «Mi mes»; null si no tiene */
  a: Analysis | null
  /** Próximo pago a SUNAT con los comprobantes reales (el mismo de «Mi dinero»); null si el negocio no tiene datos */
  sunat: (ResumenSunat & { nrus: boolean }) | null
}

const signed = (n: number) => `${n > 0 ? '+' : ''}${n}%`

/** Genera una respuesta simulada (demo sin backend) con los datos del negocio activo. */
export function answer(question: string, { connections, periodKey, ledger, business, ruc, sire, sunat, a }: Context): ChatBlock[] {
  const q = normalize(question)
  const period = getPeriod(ledger, periodKey)
  const month = periodLabel(period).toLowerCase()
  const txs = getTransactions(ledger, periodKey)
  const t = totals(txs)
  const incomeCats = categoryTotals(txs, 'income')
  const expenseCats = categoryTotals(txs, 'expense')
  const dIn = variation(ledger, periodKey, 'ingresos')
  const dOut = variation(ledger, periodKey, 'egresos')
  const comparado = periodoComparado(ledger, periodKey) ?? 'el mes anterior'
  const margin = t.ingresos ? Math.round((t.neto / t.ingresos) * 100) : 0
  const [topAccount] = accountTotals(txs, connections, 'income')
  const idle = connections.find((c) => c.balance === 0)

  if (/\b(igv|sunat|sire|impuestos?|tributos?|renta|credito fiscal|declarar|declaracion)\b/.test(q)) {
    // Con datos del negocio: las mismas cifras de «Mi dinero» (IGV e Impuesto a la Renta, sin EsSalud)
    if (sunat) {
      const mes = MONTHS[Number(sunat.periodo.slice(5, 7)) - 1].toLowerCase()
      return [
        {
          type: 'p',
          text: ['Por ', { b: mes }, ', ', { b: business }, sunat.estimado ? ' pagaría a SUNAT, más o menos:' : ' tiene que pagar a SUNAT:'],
        },
        {
          type: 'table',
          head: ['Concepto', 'Monto'],
          rows: [
            ...(sunat.nrus ? [] : [['IGV', m(sunat.igv)]]),
            [sunat.nrus ? 'Cuota Nuevo RUS' : 'Impuesto a la Renta (IR)', m(sunat.renta)],
          ],
          foot: ['Total', m(sunat.igv + sunat.renta)],
        },
        {
          type: 'p',
          text: [
            'Vence el ',
            { b: formatDue(sunat.vence) },
            ` (RUC terminado en ${ruc.at(-1)}).`,
            ...(sunat.estimado ? [` Es un estimado: ${mes} todavía no termina, así que uso el promedio de tus 3 últimos meses.`] : []),
            ...(sunat.ultimoPago ? [' Tu último pago fue de ', { b: m(sunat.ultimoPago.monto) }, ` el ${formatDue(sunat.ultimoPago.fecha)}.`] : []),
          ],
        },
        { type: 'actions', items: [{ label: 'Ver en Mi dinero', to: '/negocio', icon: 'account_balance' }] },
      ]
    }
    // Sin datos: el SIRE solo depende del RUC, responde aunque no haya cuentas conectadas
    const sp = sirePeriod(sire, periodKey)
    const { igv } = sp
    const ir = renta(sp, sire.regimen)
    const regimen = REGIMENES[sire.regimen]
    return [
      {
        type: 'p',
        text: ['Con los comprobantes del ', { b: 'SIRE' }, ' de ', { b: business }, ' en ', month, ', esto pagarías a SUNAT:'],
      },
      {
        type: 'table',
        head: ['Concepto', 'Monto'],
        rows: [
          ['Débito fiscal (IGV de ventas)', m(igv.debito)],
          ['Crédito fiscal (IGV de compras)', m(-igv.credito)],
          ...(igv.saldoAnterior > 0 ? [['Saldo a favor anterior', m(-igv.saldoAnterior)]] : []),
          ['IGV a pagar', m(igv.aPagar)],
          [`Renta ${regimen.short} (${rateLabel(regimen.tasa)} de ${m(ir.ingresosNetos)})`, m(ir.aPagar)],
        ],
        foot: ['Total', m(igv.aPagar + ir.aPagar)],
      },
      {
        type: 'p',
        text: [
          'Vence el ',
          { b: formatDue(vencimiento(sp.key, ruc)) },
          ` (RUC terminado en ${ruc.at(-1)}) y se declara en el Formulario Virtual 621.`,
          ...(igv.saldoFavor > 0 ? [' Además te queda ', { pos: m(igv.saldoFavor) }, ' de saldo a favor de IGV para el próximo mes.'] : []),
          ...(igv.noDeducible > 0
            ? [' Ojo: perdiste ', { neg: m(igv.noDeducible) }, ' de crédito fiscal por compras con boleta o de proveedores no habidos.']
            : []),
        ],
      },
      {
        type: 'actions',
        items: [
          { label: 'Ver impuestos', to: '/sunat/impuestos', icon: 'calculate' },
          { label: 'Ver comprobantes', to: '/sunat/comprobantes', icon: 'receipt_long' },
        ],
      },
    ]
  }

  if (q.includes('conectar')) {
    return [
      {
        type: 'p',
        text: [
          'Hoy puedes conectar ',
          { b: 'bancos' },
          ' (BCP, BBVA, Scotiabank y Pichincha), ',
          { b: 'billeteras' },
          ' (Yape y Plin), ',
          { b: 'APIs' },
          ' y ',
          { b: 'archivos' },
          ' (Excel, Google Sheets y PDF).',
        ],
      },
      {
        type: 'p',
        text: 'Si tu fuente no aparece, exporta tus movimientos a Excel y los clasificaré igual. También puedes pedirnos la integración desde la comunidad.',
      },
      { type: 'actions', items: [{ label: 'Nueva cuenta', to: '/conexiones/nueva', icon: 'add' }] },
    ]
  }

  if (ledger.empty && !q.includes('conectar')) {
    return [
      {
        type: 'p',
        text: [{ b: business }, ' aún no tiene cuentas conectadas, así que todavía no tengo movimientos que analizar.'],
      },
      {
        type: 'p',
        text: 'Conecta un banco, una billetera, una API o un Excel de este RUC y te explico sus ingresos, egresos y balance.',
      },
      { type: 'actions', items: [{ label: 'Conectar cuenta', to: '/conexiones/nueva', icon: 'add' }] },
    ]
  }

  // La ganancia: siempre la de «Mi mes», nunca lo que entró menos lo que salió del banco
  const comoEsta = /\bcomo (esta|va|anda|vamos|voy)\b/.test(q)
  const g = a && (respuestaGanancia(q, a, HOY) ?? (comoEsta ? respuestaGanancia('cuanto gano este mes', a, HOY) : null))
  if (g) {
    return [
      { type: 'p', text: g.frase },
      ...(g.tabla ? [{ type: 'table', ...g.tabla } as ChatBlock] : []),
      ...(g.nota ? [{ type: 'p', text: g.nota } as ChatBlock] : []),
      { type: 'actions', items: [g.accion] },
    ]
  }

  // Ingresos, egresos y utilidad de un vistazo
  if (comoEsta) {
    return [
      { type: 'p', text: ['Así está ', { b: business }, ' en ', month, ':'] },
      {
        type: 'table',
        head: ['Concepto', 'Monto'],
        rows: [
          ['Ingresos (entró)', m(t.ingresos)],
          ['Egresos (salió)', m(t.egresos)],
          ['Utilidad (te queda)', m(t.neto)],
        ],
      },
      {
        type: 'p',
        text: [
          t.neto >= 0 ? 'Ganas dinero: tu margen es de ' : 'Este mes salió más de lo que entró: tu margen es de ',
          t.neto >= 0 ? { pos: `${margin}%` } : { neg: `${margin}%` },
          '.',
        ],
      },
      {
        type: 'actions',
        items: [
          { label: 'Ver movimientos', to: '/movimientos/todo', icon: 'savings' },
          { label: 'Ver resumen', to: '/resumen', icon: 'bar_chart' },
        ],
      },
    ]
  }

  if (q.includes('consolidado') || q.includes('todas mis cuentas') || q.includes('general')) {
    // Solo las cuentas guardan plata: los canales de venta ya se abonaron en ellas y las tarjetas son deuda
    const tipo = (c: Connection) => tipoConexion(c, getSource(c.sourceId)?.kind)
    const cuentas = connections.filter((c) => tipo(c) === 'cuenta')
    const total = saldoEnCuentas(connections.map((c) => ({ balance: c.balance, tipo: tipo(c) })))
    const otras = connections.length - cuentas.length
    return [
      {
        type: 'p',
        text: [
          'Este es el saldo de las ',
          { b: `${cuentas.length} cuenta${cuentas.length === 1 ? '' : 's'}` },
          ' de ',
          { b: business },
          otras ? '. Tus canales de venta y tarjetas no se suman: lo que cobras por Yape o el POS ya está en tus cuentas.' : ':',
        ],
      },
      {
        type: 'table',
        head: ['Cuenta', 'Saldo'],
        rows: cuentas.map((c) => [c.name, m(c.balance)]),
        foot: ['Total', m(total)],
      },
      {
        type: 'p',
        text: [
          'Tu saldo consolidado es ',
          { b: m(total) },
          '.',
          ...(idle ? [' ', { b: idle.name }, ' aún no tiene movimientos: actualízala para incluirla.'] : []),
        ],
      },
      { type: 'actions', items: [{ label: 'Ver mi billetera', to: '/inicio', icon: 'account_balance_wallet' }] },
    ]
  }

  if (q.includes('cuenta') && (q.includes('genero') || q.includes('mas') || q.includes('mejor'))) {
    const ranking = accountTotals(txs, connections, 'income')
    const [best] = ranking
    return [
      {
        type: 'p',
        text: best
          ? [
              'En ',
              month,
              ' la cuenta que más generó fue ',
              { b: best.connection.name },
              ' con ',
              { pos: m(best.total) },
              `, el ${Math.round((best.total / t.ingresos) * 100)}% de tus ingresos.`,
            ]
          : 'Aún no hay ingresos registrados este mes.',
      },
      {
        type: 'table',
        head: ['Cuenta', 'Ingresos', '%'],
        rows: ranking.map((r) => [r.connection.name, m(r.total), `${Math.round((r.total / t.ingresos) * 100)}%`]),
      },
      { type: 'actions', items: [{ label: 'Ver ingresos', to: '/movimientos/ingresos', icon: 'trending_up' }] },
    ]
  }

  if (q.includes('semana') || q.includes('aument') || q.includes('subio')) {
    const latest = txs.reduce((max, tx) => (tx.date > max ? tx.date : max), '')
    const end = new Date(latest)
    const start = new Date(end)
    start.setDate(end.getDate() - 6)
    const week = txs.filter((tx) => new Date(tx.date) >= start)
    const w = totals(week)
    const top = [...week].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)).slice(0, 3)
    return [
      {
        type: 'p',
        text: [
          'En los últimos 7 días entraron ',
          { pos: m(w.ingresos) },
          ' y salieron ',
          { neg: m(w.egresos) },
          '.',
          ...(topAccount ? [' Lo que más aportó fue ', { b: topAccount.connection.name }, '.'] : []),
        ],
      },
      { type: 'list', items: top.map((tx) => [{ b: tx.title }, ': ', tx.amount > 0 ? { pos: m(tx.amount, 'always') } : { neg: m(tx.amount) }]) },
      {
        type: 'p',
        text: ['Ojo: ', { b: 'Comercial' }, ' viene subiendo frente a febrero. Si quieres, te aviso cuando supere tu promedio.'],
      },
    ]
  }

  if (/\b(queda|quedo|quedan|utilidad|ganancias?|gane|gano|margen)\b/.test(q)) {
    const index = ledger.periods.findIndex((p) => p.key === period.key)
    const prev = index > 0 ? ledger.periods[index - 1] : null
    const prevNeto = prev ? Math.round((prev.ingresos - prev.egresos) * 100) / 100 : null
    return [
      {
        type: 'p',
        text: [
          'En ',
          month,
          ', a ',
          { b: business },
          t.neto >= 0 ? ' le quedaron ' : ' le faltaron ',
          t.neto >= 0 ? { pos: m(t.neto) } : { neg: m(-t.neto) },
          prev && prevNeto !== null ? ` (en ${periodLabel(prev).toLowerCase()} fueron ${m(prevNeto)})` : '',
          '.',
        ],
      },
      {
        type: 'table',
        head: ['Concepto', 'Monto'],
        rows: [
          ['Ingresos (entró)', m(t.ingresos)],
          ['Egresos (salió)', m(-t.egresos)],
        ],
        foot: ['Utilidad (te queda)', m(t.neto)],
      },
      {
        type: 'p',
        text: !t.ingresos
          ? 'Aún no hay ingresos este mes, así que no puedo calcular tu margen.'
          : margin >= 0
            ? ['Tu margen es de ', { b: `${margin}%` }, `: de cada S/ 100 que entran, te quedan S/ ${margin}.`]
            : ['Tu margen es de ', { neg: `${margin}%` }, `: por cada S/ 100 que entran, salen S/ ${100 - margin}.`],
      },
      {
        type: 'actions',
        items: [
          { label: 'Ver movimientos', to: '/movimientos/todo', icon: 'savings' },
          { label: 'Ver resumen', to: '/resumen', icon: 'bar_chart' },
        ],
      },
    ]
  }

  if (/egres|salio|salieron|gaste|gasto|gastamos/.test(q)) {
    const cat = expenseCats.find((c) => q.includes(normalize(c.label)))
    if (cat) {
      return [
        {
          type: 'p',
          text: ['En ', month, ' gastaste ', { neg: m(cat.total) }, ' en ', { b: cat.label }, `, el ${cat.share}% de tus egresos.`],
        },
        {
          type: 'list',
          items: cat.transactions.slice(0, 3).map((tx) => [{ b: tx.title }, ': ', { neg: m(tx.amount) }]),
        },
        { type: 'actions', items: [{ label: 'Ver egresos', to: '/movimientos/egresos', icon: 'trending_down' }] },
      ]
    }
    return [
      {
        type: 'p',
        text: [
          'En ',
          month,
          ', ',
          { b: business },
          ' gastó ',
          { neg: m(t.egresos) },
          dOut !== null ? ` (${signed(dOut)} vs. ${comparado})` : '',
          '.',
        ],
      },
      {
        type: 'table',
        head: ['Categoría', 'Monto', '%'],
        rows: expenseCats.map((c) => [c.label, m(c.total), `${c.share}%`]),
        foot: ['Total', m(t.egresos), '100%'],
      },
      ...(expenseCats[0]
        ? [{ type: 'p', text: ['Donde más se va tu dinero es ', { b: expenseCats[0].label }, ` (${expenseCats[0].share}%).`] } as ChatBlock]
        : []),
      { type: 'actions', items: [{ label: 'Ver egresos', to: '/movimientos/egresos', icon: 'trending_down' }] },
    ]
  }

  if (/ingres|entro|entraron|vendi|vendimos|ventas/.test(q)) {
    return [
      {
        type: 'p',
        text: [
          'En ',
          month,
          ', ',
          { b: business },
          ' recibió ',
          { pos: m(t.ingresos) },
          dIn !== null ? ` (${signed(dIn)} vs. ${comparado})` : '',
          '.',
        ],
      },
      {
        type: 'table',
        head: ['Categoría', 'Monto', '%'],
        rows: incomeCats.map((c) => [c.label, m(c.total), `${c.share}%`]),
        foot: ['Total', m(t.ingresos), '100%'],
      },
      ...(incomeCats[0]
        ? [{ type: 'p', text: ['Lo que más aportó fue ', { b: incomeCats[0].label }, ` (${incomeCats[0].share}%).`] } as ChatBlock]
        : []),
      { type: 'actions', items: [{ label: 'Ver ingresos', to: '/movimientos/ingresos', icon: 'trending_up' }] },
    ]
  }

  if (q.includes('balance') || q.includes('explica') || q.includes('resumen')) {
    return [
      {
        type: 'p',
        text: ['En ', month, ' tu balance consolidado es ', { b: m(period.balance) }, '. Esto es lo más importante:'],
      },
      {
        type: 'list',
        items: [
          [
            { b: 'Ingresos: ' },
            { pos: m(t.ingresos) },
            dIn !== null ? ` (${dIn > 0 ? '+' : ''}${dIn}% vs. ${comparado})` : '',
            incomeCats[0] ? `, liderados por ${incomeCats[0].label} (${m(incomeCats[0].total)})` : '',
            '.',
          ],
          [
            { b: 'Egresos: ' },
            { neg: m(t.egresos) },
            dOut !== null ? ` (${dOut > 0 ? '+' : ''}${dOut}%)` : '',
            expenseCats[0] ? `, donde ${expenseCats[0].label} pesa ${expenseCats[0].share}%` : '',
            '.',
          ],
          a
            ? [{ b: 'Entró menos salió: ' }, t.neto >= 0 ? { pos: m(t.neto, 'always') } : { neg: m(t.neto) }, '. No es tu ganancia: esa la ves en Mi mes.']
            : [{ b: 'Utilidad: ' }, t.neto >= 0 ? { pos: m(t.neto, 'always') } : { neg: m(t.neto) }, `, un margen de ${margin}%.`],
        ],
      },
      {
        type: 'p',
        text: [
          'Mi recomendación: revisa los gastos de ',
          { b: expenseCats[0]?.label.toLowerCase() ?? 'comercial' },
          ' y concilia los cobros pendientes de ',
          { b: topAccount?.connection.name ?? business },
          ' para mejorar tu margen.',
        ],
      },
      {
        type: 'actions',
        items: [
          { label: 'Ver resumen', to: '/resumen', icon: 'bar_chart' },
          { label: 'Ver egresos', to: '/movimientos/egresos', icon: 'trending_down' },
        ],
      },
    ]
  }

  return [
    {
      type: 'p',
      text: [
        'Puedo decirte en segundos ',
        { b: 'cuánto entró' },
        ', ',
        { b: 'cuánto salió' },
        ' y ',
        { b: 'cuánto vas ganando' },
        ': hoy, en el mes, un día cualquiera o por canal. También puedo explicar tu balance o armar un consolidado de tus cuentas.',
      ],
    },
    { type: 'p', text: 'Prueba con una de las sugerencias o pregúntame algo como «¿cuánto gasté en comercial este mes?».' },
  ]
}

export function fileAnswer(name: string, size: number): ChatBlock[] {
  const kb = Math.max(1, Math.round(size / 1024))
  return [
    { type: 'p', text: ['Recibí ', { b: name }, ` (${kb} KB).`] },
    {
      type: 'p',
      text: 'En la versión final leería sus movimientos y los clasificaría y conciliaría sola, sin que tengas que revisarlos. Este prototipo no procesa archivos reales.',
    },
    { type: 'actions', items: [{ label: 'Ver lo que Zenity revisó', to: '/revisado', icon: 'fact_check' }] },
  ]
}
