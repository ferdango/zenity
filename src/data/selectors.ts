import { MONTHS, MONTHS_SHORT, percent } from '../lib/format'
import type { Ledger } from './ledger'
import { type AvatarKind, CATEGORIES, type CategoryId, type Connection, PERIODS, type Period, type Transaction, type TxType } from './mock'
import { HOY } from '../config/demo'
import { enRango, type Rango } from '../domain/rangos'
import { mismaFechaMesAnterior } from '../domain/util'

/** Mes y año de un periodo (calendario común a todos los negocios). */
export function calendarPeriod(key: string): Period {
  return PERIODS.find((p) => p.key === key) ?? PERIODS[PERIODS.length - 1]
}

/** Cifras del periodo para un negocio. */
export function getPeriod(ledger: Ledger, key: string): Period {
  return ledger.periods.find((p) => p.key === key) ?? ledger.periods[ledger.periods.length - 1]
}

export function periodLabel(p: Period): string {
  return MONTHS[p.month]
}

export function periodShort(p: Period): string {
  return MONTHS_SHORT[p.month]
}

const round2 = (n: number) => Math.round(n * 100) / 100

/**
 * Transacciones del periodo de un negocio. El último mes usa sus movimientos base; los
 * demás escalan los montos para que la suma coincida exactamente con la serie mensual.
 */
export function getTransactions(ledger: Ledger, periodKey: string): Transaction[] {
  const last = ledger.periods[ledger.periods.length - 1]
  const period = getPeriod(ledger, periodKey)
  if (ledger.byPeriod) return ledger.byPeriod[period.key] ?? []
  if (period.key === last.key || ledger.base.length === 0) return ledger.base

  const scale = (type: TxType, target: number, base: number) => {
    const items = ledger.base.filter((t) => (type === 'income' ? t.amount > 0 : t.amount < 0))
    const factor = base ? target / base : 0
    let acc = 0
    return items.map((t, i) => {
      const sign = Math.sign(t.amount)
      const abs =
        i === items.length - 1 ? round2(target - acc) : round2(Math.abs(t.amount) * factor)
      acc = round2(acc + abs)
      const day = new Date(t.date)
      const shifted = new Date(period.year, period.month, Math.min(day.getDate(), 28), day.getHours(), day.getMinutes())
      return { ...t, id: `${t.id}-${period.key}`, amount: sign * abs, date: toIsoLocal(shifted) }
    })
  }

  return [...scale('income', period.ingresos, last.ingresos), ...scale('expense', period.egresos, last.egresos)].sort(
    (a, b) => b.date.localeCompare(a.date),
  )
}

function toIsoLocal(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export interface Totals {
  ingresos: number
  egresos: number
  neto: number
}

export function totals(txs: Transaction[]): Totals {
  let ingresos = 0
  let egresos = 0
  for (const t of txs) {
    if (t.amount > 0) ingresos += t.amount
    else egresos += Math.abs(t.amount)
  }
  ingresos = round2(ingresos)
  egresos = round2(egresos)
  return { ingresos, egresos, neto: round2(ingresos - egresos) }
}

export function filterByAccount(txs: Transaction[], accountId: string | 'all'): Transaction[] {
  return accountId === 'all' ? txs : txs.filter((t) => t.accountId === accountId)
}

export interface CategoryTotal {
  id: CategoryId
  label: string
  icon: string
  total: number
  share: number
  transactions: Transaction[]
}

export function categoryTotals(txs: Transaction[], type: TxType): CategoryTotal[] {
  const relevant = txs.filter((t) => (type === 'income' ? t.amount > 0 : t.amount < 0))
  const sum = relevant.reduce((acc, t) => acc + Math.abs(t.amount), 0)
  const map = new Map<CategoryId, Transaction[]>()
  for (const t of relevant) map.set(t.category, [...(map.get(t.category) ?? []), t])
  return [...map.entries()]
    .map(([id, list]) => {
      const total = round2(list.reduce((acc, t) => acc + Math.abs(t.amount), 0))
      return {
        id,
        label: CATEGORIES[id].label,
        icon: CATEGORIES[id].icon,
        total,
        share: percent(total, sum),
        transactions: [...list].sort((a, b) => b.date.localeCompare(a.date)),
      }
    })
    .sort((a, b) => b.total - a.total)
}

export function accountTotals(txs: Transaction[], connections: Connection[], type: TxType) {
  return connections
    .map((c) => {
      const list = txs.filter((t) => t.accountId === c.id && (type === 'income' ? t.amount > 0 : t.amount < 0))
      return { connection: c, total: round2(list.reduce((acc, t) => acc + Math.abs(t.amount), 0)) }
    })
    .filter((a) => a.total > 0)
    .sort((a, b) => b.total - a.total)
}

/**
 * Lo que entró o salió frente al mes anterior. El mes en curso se compara hasta la misma fecha (18 días
 * con 18 días); uno cerrado, completo. `contra`: con qué se compara («1–18 oct» o «octubre»).
 */
export function comparacion(ledger: Ledger, periodKey: string, field: 'ingresos' | 'egresos'): { delta: number | null; contra: string } | null {
  const index = ledger.periods.findIndex((p) => p.key === periodKey)
  if (index <= 0) return null
  const previo = ledger.periods[index - 1]
  if (periodKey !== HOY.slice(0, 7)) return { delta: variation(ledger, periodKey, field), contra: periodLabel(previo).toLowerCase() }
  const hasta = mismaFechaMesAnterior(HOY)
  const antes = totals(getTransactions(ledger, previo.key).filter((t) => t.date.slice(0, 10) <= hasta))[field]
  const ahora = ledger.periods[index][field]
  return {
    delta: antes ? Math.round(((ahora - antes) / antes) * 1000) / 10 : null,
    contra: `1–${Number(hasta.slice(8, 10))} ${periodShort(previo).toLowerCase()}`,
  }
}

/** Variación porcentual frente al periodo anterior completo (para saldos y meses cerrados) */
export function variation(ledger: Ledger, periodKey: string, field: 'ingresos' | 'egresos' | 'balance'): number | null {
  const index = ledger.periods.findIndex((p) => p.key === periodKey)
  if (index <= 0) return null
  const prev = ledger.periods[index - 1][field]
  const curr = ledger.periods[index][field]
  if (!prev) return null
  return Math.round(((curr - prev) / prev) * 1000) / 10
}

export function avatarFor(accountId: string, connections: Connection[]): AvatarKind {
  return connections.find((c) => c.id === accountId)?.avatar ?? 'bank'
}

export function connectionName(accountId: string, connections: Connection[]): string {
  return connections.find((c) => c.id === accountId)?.shortName ?? 'Cuenta'
}

/**
 * Movimientos de un rango de fechas (de todos los periodos), del más reciente al más antiguo. Solo los
 * ledgers con movimientos por periodo tienen fechas reales; los demás usan los del último periodo.
 */
export function getTransactionsInRange(ledger: Ledger, rango: Rango): Transaction[] {
  const todas = ledger.byPeriod ? Object.values(ledger.byPeriod).flat() : ledger.base
  const vistos = new Set<string>()
  return todas
    .filter((t) => enRango(t.date, rango) && !vistos.has(t.id) && vistos.add(t.id))
    .sort((x, y) => y.date.localeCompare(x.date))
}
