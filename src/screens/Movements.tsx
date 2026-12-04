import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { AccountSelector } from '../components/AccountSelector'
import { Amount } from '../components/Amount'
import { BottomSheet } from '../components/BottomSheet'
import { BusinessButton } from '../components/Business'
import { Button } from '../components/Button'
import { EmptyState } from '../components/EmptyState'
import { ImpactList, InsightList, type QuickInsight, QuickInsights, SectionHeader } from '../components/Insights'
import { Icon } from '../components/Icon'
import { HOY } from '../config/demo'
import { etiquetaRango, normalizar, PRESETS, type PresetRango, type Rango, rangoDe } from '../domain/rangos'
import { MetricCard } from '../components/Metrics'
import { SegmentedTabs } from '../components/SegmentedTabs'
import { TopBar } from '../components/TopBar'
import { CategoryRow, TransactionRow } from '../components/Transactions'
import { businessName } from '../data/businesses'
import { expenseQuickInsights, incomeQuickInsights, movementInsights } from '../data/insights'
import {
  avatarFor,
  categoryTotals,
  connectionName,
  filterByAccount,
  getPeriod,
  getTransactions,
  getTransactionsInRange,
  periodLabel,
  totals,
} from '../data/selectors'
import { formatDateTime } from '../lib/format'
import { ease } from '../lib/motion'
import { useApp } from '../state/context'
import styles from './Movements.module.css'

type Tab = 'todo' | 'ingresos' | 'egresos'
const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'todo', label: 'Todo' },
  { id: 'ingresos', label: 'Ingresos' },
  { id: 'egresos', label: 'Egresos' },
]
const TITLES: Record<Tab, string> = { todo: 'Movimientos', ingresos: 'Ingresos', egresos: 'Egresos' }

const cuantos = (n: number) => `${n} movimiento${n === 1 ? '' : 's'}`

function isTab(value: string | undefined): value is Tab {
  return value === 'todo' || value === 'ingresos' || value === 'egresos'
}

/** Cuenta / Ingresos / Egresos (Figma: Single account, Single account Incomes/Expenses). */
export function Movements() {
  const { tab } = useParams()
  const navigate = useNavigate()
  const { connections, periodKey, ledger, business } = useApp()
  const [accountId, setAccountId] = useState<string | 'all'>('all')
  const [openCategory, setOpenCategory] = useState<string | null>('first')
  // Ingresos y Egresos: hoy, ayer, esta semana, este mes o un rango de fechas (se comparte entre pestañas)
  const [preset, setPreset] = useState<PresetRango>('mes')
  const [manual, setManual] = useState<Rango>(() => rangoDe('mes', HOY))
  const [hoja, setHoja] = useState<'periodo' | 'cuenta' | null>(null)
  // Lo elegido dentro de la hoja de periodo (el rango se aplica con «Ver este rango»)
  const [borrador, setBorrador] = useState<PresetRango>('mes')
  const abrirPeriodo = () => {
    setBorrador(preset)
    setHoja('periodo')
  }

  if (!isTab(tab)) return <Navigate to="/movimientos/todo" replace />

  const period = getPeriod(ledger, periodKey)
  const month = periodLabel(period)
  const porRango = tab !== 'todo'
  const rango = preset === 'rango' ? normalizar(manual) : rangoDe(preset, HOY)
  const etiqueta = porRango ? etiquetaRango(preset, rango) : month
  const txs = filterByAccount(porRango ? getTransactionsInRange(ledger, rango) : getTransactions(ledger, periodKey), accountId)
  const t = totals(txs)
  // «Vs. mes anterior» solo tiene sentido viendo el mes
  const rapidos = (items: QuickInsight[]) => (preset === 'mes' ? items : items.filter((i) => i.id !== 'delta'))
  const focus = tab === 'ingresos' ? 'income' : tab === 'egresos' ? 'expense' : 'all'
  const insights = movementInsights(txs, connections, accountId, etiqueta, focus)
  const cuentaActual = connections.find((c) => c.id === accountId) ?? null
  const incomeCats = categoryTotals(txs, 'income')
  const expenseCats = categoryTotals(txs, 'expense')

  const changeTab = (next: Tab) => {
    setOpenCategory('first')
    navigate(`/movimientos/${next}`, { replace: true })
  }

  const categoryList = (type: 'income' | 'expense') => {
    const cats = type === 'income' ? incomeCats : expenseCats
    return (
      <div className={styles.categories}>
        {cats.map((c, i) => {
          const open = openCategory === c.id || (openCategory === 'first' && i === 0)
          return (
            <CategoryRow
              key={c.id}
              category={c}
              type={type}
              connections={connections}
              open={open}
              onToggle={() => setOpenCategory(open ? null : c.id)}
            />
          )
        })}
      </div>
    )
  }

  return (
    <div className="z-page">
      <TopBar title={TITLES[tab]} subtitle={businessName(business)} end={<BusinessButton />} />
      {ledger.empty ? (
        <div className="z-container z-gutter">
          <EmptyState
            title={`${businessName(business)} aún no tiene cuentas`}
            description="Conecta una cuenta de este RUC para ver sus ingresos y egresos."
            action={
              <Button icon="add" to="/conexiones/nueva">
                Conectar cuenta
              </Button>
            }
          />
        </div>
      ) : (
      <div className="z-container">
        {porRango ? (
          // Ingresos y Egresos: el título ya dice qué ves; arriba solo dos filtros (periodo y cuenta)
          <div className={styles.filtros}>
            <button type="button" className={styles.filtro} data-ripple="" aria-haspopup="dialog" onClick={() => abrirPeriodo()} aria-label={`Periodo: ${etiqueta}`}>
              <Icon name="calendar_month" size={18} />
              <span className={styles.filtroTexto}>{etiqueta}</span>
              <Icon name="expand_more" size={18} />
            </button>
            <button type="button" className={styles.filtro} data-ripple="" aria-haspopup="dialog" onClick={() => setHoja('cuenta')} aria-label={`Cuenta: ${cuentaActual ? cuentaActual.name : 'todas las cuentas'}`}>
              <Icon name="account_balance_wallet" size={18} />
              <span className={styles.filtroTexto}>{cuentaActual ? cuentaActual.name : 'Todas'}</span>
              <Icon name="expand_more" size={18} />
            </button>
          </div>
        ) : (
          <div className={styles.top}>
            <AccountSelector connections={connections} value={accountId} onChange={setAccountId} />
            <SegmentedTabs tabs={TABS} value={tab} onChange={changeTab} label="Tipo de movimiento" />
          </div>
        )}

        <BottomSheet open={hoja === 'periodo'} onClose={() => setHoja(null)} title="¿Qué periodo quieres ver?">
          <div className={styles.opciones} role="radiogroup" aria-label="Periodo">
            {PRESETS.map((p) => {
              const activo = borrador === p.id
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={activo}
                  className={styles.opcion}
                  data-activo={activo || undefined}
                  data-ripple=""
                  onClick={() => {
                    setBorrador(p.id)
                    if (p.id !== 'rango') {
                      setPreset(p.id)
                      setHoja(null)
                    }
                  }}
                >
                  <span>
                    <strong>{p.label}</strong>
                    {p.id !== 'rango' && <span>{etiquetaRango('rango', rangoDe(p.id, HOY))}</span>}
                  </span>
                  {activo && <Icon name="check" size={20} />}
                </button>
              )
            })}
          </div>
          {borrador === 'rango' && (
            <div className={styles.rango}>
              <div className={styles.fechas}>
                <label className={styles.fecha}>
                  Desde
                  <input type="date" value={manual.desde} max={HOY} onChange={(e) => e.target.value && setManual({ ...manual, desde: e.target.value })} />
                </label>
                <label className={styles.fecha}>
                  Hasta
                  <input type="date" value={manual.hasta} max={HOY} onChange={(e) => e.target.value && setManual({ ...manual, hasta: e.target.value })} />
                </label>
              </div>
              <Button
                size="lg"
                icon="check"
                onClick={() => {
                  setPreset('rango')
                  setHoja(null)
                }}
              >
                Ver este rango
              </Button>
            </div>
          )}
        </BottomSheet>

        <BottomSheet open={hoja === 'cuenta'} onClose={() => setHoja(null)} title="¿De qué cuenta?">
          <div className={styles.opciones} role="radiogroup" aria-label="Cuenta">
            {[null, ...connections].map((c) => {
              const id = c ? c.id : 'all'
              const activo = accountId === id
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={activo}
                  className={styles.opcion}
                  data-activo={activo || undefined}
                  data-ripple=""
                  onClick={() => {
                    setAccountId(id)
                    setHoja(null)
                  }}
                >
                  <span>
                    <strong>{c ? c.name : 'Todas las cuentas'}</strong>
                    <span>{c ? (c.last4 ? `•••• ${c.last4}` : c.label) : 'Consolidado'}</span>
                  </span>
                  {activo && <Icon name="check" size={20} />}
                </button>
              )
            })}
          </div>
        </BottomSheet>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${tab}-${accountId}-${porRango ? `${rango.desde}-${rango.hasta}` : ''}`}
            className={styles.content}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.35, ease: ease.decelerate } }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
          >
            {tab === 'todo' && (
              <>
                <div className={styles.metrics}>
                  <MetricCard label="Flujo del mes" value={t.neto} tone="auto" sign="always" caption={`${month} · entró menos salió`} />
                  <div className={styles.pair}>
                    <MetricCard label="Ingresos" value={t.ingresos} icon="up" caption={month} outlined />
                    <MetricCard label="Egresos" value={t.egresos} icon="down" caption={month} outlined />
                  </div>
                </div>
                <InsightList insights={insights} title="Resumen de hoy" />
                {incomeCats[0] && expenseCats[0] && (
                  <>
                    <SectionHeader title="Mayor impacto del mes" />
                    <ImpactList
                      items={[
                        {
                          id: incomeCats[0].id,
                          name: incomeCats[0].label,
                          caption: `${incomeCats[0].transactions.length} movimientos`,
                          amount: <Amount value={incomeCats[0].total} sign="always" />,
                          trend: 'up',
                          note: 'Principal fuente de ingresos de la cuenta.',
                        },
                        {
                          id: expenseCats[0].id,
                          name: expenseCats[0].label,
                          caption: `${expenseCats[0].transactions.length} movimientos`,
                          amount: <Amount value={-expenseCats[0].total} sign="always" />,
                          trend: 'down',
                          note: 'Categoría #1 de salida en el flujo.',
                        },
                      ]}
                    />
                  </>
                )}
                <SectionHeader title="Últimos movimientos" />
                <div className={styles.recent}>
                  {txs.slice(0, 5).map((tx) => (
                    <TransactionRow
                      key={tx.id}
                      title={tx.title}
                      subtitle={`${connectionName(tx.accountId, connections)} · ${formatDateTime(tx.date)}`}
                      amount={tx.amount}
                      avatar={avatarFor(tx.accountId, connections)}
                    />
                  ))}
                  {txs.length === 0 && (
                    <p className="t-body-m t-low" style={{ padding: 24, textAlign: 'center' }}>
                      Sin movimientos en {month.toLowerCase()}.
                    </p>
                  )}
                </div>
                <div className={styles.ask}>
                  <Button variant="tonal" icon="auto_awesome" to={`/chat?q=${encodeURIComponent('Explícame este balance')}`}>
                    Pregúntale a Zenity
                  </Button>
                </div>
              </>
            )}

            {tab === 'ingresos' && (
              <>
                <div className={styles.metrics}>
                  <MetricCard label="Ingresos" value={t.ingresos} icon="up" size="lg" caption={`${etiqueta} · ${cuantos(txs.filter((x) => x.amount > 0).length)}`} />
                </div>
                {t.ingresos > 0 ? (
                  <>
                    <QuickInsights items={rapidos(incomeQuickInsights(txs, connections, ledger, periodKey))} />
                    <InsightList insights={insights} title="Resumen" />
                  </>
                ) : (
                  <p className={styles.vacio}>No entró dinero en este periodo.</p>
                )}
                <SectionHeader title="Categorías con mayor impacto" />
                {categoryList('income')}
              </>
            )}

            {tab === 'egresos' && (
              <>
                <div className={styles.metrics}>
                  <MetricCard label="Egresos" value={t.egresos} icon="down" size="lg" caption={`${etiqueta} · ${cuantos(txs.filter((x) => x.amount < 0).length)}`} />
                </div>
                {t.egresos > 0 ? (
                  <>
                    <QuickInsights items={rapidos(expenseQuickInsights(txs, connections, ledger, periodKey))} />
                    <InsightList insights={insights} title="Resumen" />
                  </>
                ) : (
                  <p className={styles.vacio}>No salió dinero en este periodo.</p>
                )}
                <SectionHeader title="Categorías con mayor impacto" />
                {categoryList('expense')}
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      )}
    </div>
  )
}
