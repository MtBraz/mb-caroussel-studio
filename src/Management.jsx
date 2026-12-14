import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import './Management.css'
import { hoverLift, riseItem, spotlightMove, springSnappy, staggerContainer, tapPress, useFeedback } from './anim'
import { MoneyCountUp } from './feedback'
import { formatMoney } from './leads'
import { moneyInputValue, parseMoneyInput } from './proposals'
import { PAYMENT_METHODS, periodRange, todayKey } from './finance'
import {
  SUBSCRIPTION_CYCLES,
  accountOf,
  accountTotals,
  cashForecast,
  clientProfitRanking,
  clientTickets,
  currentMonthKey,
  dueSoon,
  formatClock,
  formatDuration,
  goalForMonth,
  goalProgress,
  isTimerRunning,
  monthLabel,
  monthRange,
  monthlyReport,
  newReceipt,
  newSubscription,
  newTimelog,
  nextSubscriptionDue,
  receiptDiscount,
  receiptSubtotal,
  receiptTotal,
  receiptTransaction,
  reserveItem,
  reserveProgress,
  settingsItem,
  subscriptionMonthlyEquivalent,
  subscriptionsMonthlyTotal,
  timelogMinutes,
  timelogTotals,
  transactionsToCsv,
} from './management'

/* Campo de dinheiro pt-BR (mesmo padrão do Financeiro/Propostas). */
function MoneyInput({ value, onValue, placeholder, ariaLabel, className = '' }) {
  const [text, setText] = useState(() => moneyInputValue(value))
  const [focused, setFocused] = useState(false)
  const shown = focused ? text : moneyInputValue(value)
  return (
    <input
      className={`mgmt-input ${className}`}
      value={shown}
      placeholder={placeholder}
      aria-label={ariaLabel}
      inputMode="decimal"
      onFocus={() => {
        setText(moneyInputValue(value))
        setFocused(true)
      }}
      onChange={event => {
        setText(event.target.value)
        onValue(parseMoneyInput(event.target.value))
      }}
      onBlur={() => setFocused(false)}
    />
  )
}

function formatDay(key) {
  if (!key) return '—'
  const [year, month, day] = String(key).split('-').map(Number)
  if (!year || !month || !day) return '—'
  return new Date(year, month - 1, day).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function ProgressBar({ percent, tone = '' }) {
  const width = percent === null || percent === undefined ? 0 : Math.min(100, Math.max(0, percent))
  return (
    <div className="mgmt-progress" role="progressbar" aria-valuenow={Math.round(width)} aria-valuemin="0" aria-valuemax="100">
      <motion.span
        className={tone}
        initial={{ width: 0 }}
        animate={{ width: `${width}%` }}
        transition={springSnappy}
      />
    </div>
  )
}

function AccountChip({ account }) {
  return <span className={`mgmt-account-chip is-${account.toLowerCase()}`}>{account}</span>
}

/* Imprimir = PDF: isola o documento (portal fora do app), igual às
   Propostas — "Salvar como PDF", A4, cores fiéis. */
function printWithClass(className) {
  document.body.classList.add(className)
  const cleanup = () => document.body.classList.remove(className)
  window.addEventListener('afterprint', cleanup, { once: true })
  window.setTimeout(cleanup, 60000)
  // Espera o portal renderizar o documento escolhido antes de imprimir.
  window.setTimeout(() => window.print(), 80)
}

/* ---------- documento: relatório mensal (A4, identidade MB) ---------- */

function ReportDoc({ report, goal }) {
  const progress = goal
  return (
    <article className="mgmt-doc">
      <header className="mgmt-doc-head">
        <div>
          <div className="mgmt-doc-eyebrow">MB DESIGN E DESENVOLVIMENTO · RELATÓRIO MENSAL</div>
          <h1>{report.label}</h1>
        </div>
        <div className="mgmt-doc-badge">MB</div>
      </header>
      <div className="mgmt-doc-body">
        <section className="mgmt-doc-metrics">
          {[
            ['Faturamento recebido', formatMoney(report.received)],
            ['Despesas pagas', formatMoney(report.paid)],
            ['Lucro realizado', formatMoney(report.profit)],
            ['A receber', formatMoney(report.receivable)],
            ['A pagar', formatMoney(report.payable)],
            ['Ticket médio', report.ticket === null ? '—' : formatMoney(report.ticket)],
            ['Posts postados', String(report.postsCount)],
            ['Leads novos / fechados', `${report.leadsInCount} / ${report.leadsClosedCount}`],
            ['Horas registradas', formatDuration(report.totalMinutes)],
          ].map(([label, value]) => (
            <div className="mgmt-doc-metric" key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </section>

        <section>
          <h2>PF × PJ no mês</h2>
          <table className="mgmt-doc-table">
            <thead>
              <tr><th>Conta</th><th>Recebido</th><th>Pago</th><th>Lucro</th><th>A receber</th><th>A pagar</th></tr>
            </thead>
            <tbody>
              {['PJ', 'PF'].map(account => {
                const totals = report.accounts[account]
                return (
                  <tr key={account}>
                    <td><strong>{account}</strong></td>
                    <td>{formatMoney(totals.received)}</td>
                    <td>{formatMoney(totals.paid)}</td>
                    <td>{formatMoney(totals.profit)}</td>
                    <td>{formatMoney(totals.receivable)}</td>
                    <td>{formatMoney(totals.payable)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>

        {progress && (progress.revenueTarget > 0 || progress.postsTarget > 0 || progress.leadsTarget > 0) && (
          <section>
            <h2>Metas do mês</h2>
            <table className="mgmt-doc-table">
              <thead><tr><th>Meta</th><th>Feito</th><th>Alvo</th><th>%</th></tr></thead>
              <tbody>
                <tr>
                  <td>Faturamento</td><td>{formatMoney(progress.revenue)}</td>
                  <td>{progress.revenueTarget ? formatMoney(progress.revenueTarget) : '—'}</td>
                  <td>{progress.revenuePercent === null ? '—' : `${progress.revenuePercent.toFixed(0)}%`}</td>
                </tr>
                <tr>
                  <td>Posts postados</td><td>{progress.postsDone}</td>
                  <td>{progress.postsTarget || '—'}</td>
                  <td>{progress.postsPercent === null ? '—' : `${progress.postsPercent.toFixed(0)}%`}</td>
                </tr>
                <tr>
                  <td>Leads novos</td><td>{progress.leadsIn}</td>
                  <td>{progress.leadsTarget || '—'}</td>
                  <td>{progress.leadsPercent === null ? '—' : `${progress.leadsPercent.toFixed(0)}%`}</td>
                </tr>
              </tbody>
            </table>
          </section>
        )}

        {report.topClients.length > 0 && (
          <section>
            <h2>Clientes mais lucrativos no mês</h2>
            <table className="mgmt-doc-table">
              <thead><tr><th>Cliente</th><th>Recebido</th><th>Horas</th><th>Lucro</th></tr></thead>
              <tbody>
                {report.topClients.map(client => (
                  <tr key={client.key}>
                    <td>{client.name}</td>
                    <td>{formatMoney(client.received)}</td>
                    <td>{formatDuration(client.minutes)}</td>
                    <td>{formatMoney(client.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mgmt-doc-note">
              Lucro por cliente = recebido − despesas vinculadas − horas × custo/hora.
            </p>
          </section>
        )}

        {report.postedPosts.length > 0 && (
          <section>
            <h2>Conteúdo postado ({report.postsCount})</h2>
            <ul className="mgmt-doc-list">
              {report.postedPosts.map(post => (
                <li key={post.id}>
                  <span>{formatDay(post.date)}</span> {post.title || 'Post sem título'}
                  {post.format ? ` · ${post.format}` : ''}
                </li>
              ))}
            </ul>
          </section>
        )}

        <footer className="mgmt-doc-sign">
          <div className="mgmt-doc-sign-line" aria-hidden="true" />
          <strong>MB Design e Desenvolvimento</strong>
          <span>Branding + IA · Design que vende todos os dias</span>
        </footer>
      </div>
    </article>
  )
}

/* ---------- documento: recibo (A4, identidade MB) ---------- */

function ReceiptDoc({ receipt }) {
  if (!receipt) return null
  const subtotal = receiptSubtotal(receipt)
  const discount = receiptDiscount(receipt)
  const total = receiptTotal(receipt)
  const complete = receipt.mode === 'completo'
  return (
    <article className="mgmt-doc">
      <header className="mgmt-doc-head">
        <div>
          <div className="mgmt-doc-eyebrow">
            {complete ? 'RECIBO / NOTA DE SERVIÇO' : 'RECIBO'} · {receipt.number}
          </div>
          <h1>{receipt.status === 'pago' ? 'Recibo de pagamento' : 'Recibo'}</h1>
        </div>
        <div className="mgmt-doc-badge">MB</div>
      </header>
      <div className="mgmt-doc-body">
        <section className="mgmt-doc-parties">
          <div>
            <span>Emissor</span>
            <strong>{receipt.issuerName || 'MB Design e Desenvolvimento'}</strong>
            {complete && receipt.issuerDoc && <small>CPF/CNPJ: {receipt.issuerDoc}</small>}
          </div>
          <div>
            <span>Cliente</span>
            <strong>{receipt.clientName || '—'}</strong>
            {complete && receipt.clientDoc && <small>CPF/CNPJ: {receipt.clientDoc}</small>}
          </div>
          <div>
            <span>Emissão / vencimento</span>
            <strong>{formatDay(receipt.issueDate)} · {formatDay(receipt.dueDate)}</strong>
            <small>
              {receipt.paymentMethod ? `Pagamento: ${receipt.paymentMethod} · ` : ''}
              {receipt.status === 'pago' ? 'Pago' : 'Pendente'}
            </small>
          </div>
        </section>

        <section>
          <h2>{complete ? 'Itens' : 'Serviço'}</h2>
          <table className="mgmt-doc-table">
            <thead>
              <tr>
                <th>Descrição</th>
                {complete && <th>Qtd</th>}
                {complete && <th>Valor unit.</th>}
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {(receipt.items || []).map(item => (
                <tr key={item.id}>
                  <td>{item.description || '—'}</td>
                  {complete && <td>{item.qty}</td>}
                  {complete && <td>{formatMoney(item.unitValue)}</td>}
                  <td>{formatMoney((Number(item.qty) || 0) * (Number(item.unitValue) || 0))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mgmt-doc-totals">
            {discount > 0 && (
              <>
                <div><span>Subtotal</span><strong>{formatMoney(subtotal)}</strong></div>
                <div><span>Desconto</span><strong>−{formatMoney(discount)}</strong></div>
              </>
            )}
            <div className="is-total"><span>Total</span><strong>{formatMoney(total)}</strong></div>
          </div>
        </section>

        {receipt.notes && (
          <section>
            <h2>Observações</h2>
            <p className="mgmt-doc-notes">{receipt.notes}</p>
          </section>
        )}

        <p className="mgmt-doc-note">
          {receipt.status === 'pago'
            ? `Recebemos de ${receipt.clientName || '—'} a importância de ${formatMoney(total)} referente aos itens acima.`
            : `Valor a receber de ${receipt.clientName || '—'}: ${formatMoney(total)}, vencimento em ${formatDay(receipt.dueDate)}.`}
        </p>

        <footer className="mgmt-doc-sign">
          <div className="mgmt-doc-sign-line" aria-hidden="true" />
          <strong>{receipt.issuerName || 'MB Design e Desenvolvimento'}</strong>
          <span>Branding + IA · Design que vende todos os dias</span>
        </footer>
      </div>
    </article>
  )
}

const TABS = [
  { id: 'visao', label: 'Visão' },
  { id: 'horas', label: 'Horas' },
  { id: 'recibos', label: 'Recibos' },
  { id: 'assinaturas', label: 'Assinaturas' },
  { id: 'clientes', label: 'Clientes' },
]

export default function Management(props) {
  const {
    transactions = [],
    onChangeTransactions,
    clients = [],
    leads = [],
    posts = [],
    projects = [],
    contracts = [],
    receipts = [],
    onChangeReceipts,
    subscriptions = [],
    onChangeSubscriptions,
    timelogs = [],
    onChangeTimelogs,
    management = [],
    onChangeManagement,
  } = props
  const feedback = useFeedback()
  const toast = props.toast || feedback.toast
  void contracts // reservado: contratos entram no relatório numa próxima versão

  const [tab, setTab] = useState('visao')
  const [month, setMonth] = useState(() => currentMonthKey())
  const [accountFilter, setAccountFilter] = useState('todas')
  const [forecastMonths, setForecastMonths] = useState(6)
  const [csvScope, setCsvScope] = useState('mes')
  const [reserveAmount, setReserveAmount] = useState(null)
  const [printReceipt, setPrintReceipt] = useState(null)
  const [now, setNow] = useState(() => new Date())

  const settings = settingsItem(management)
  const hourlyRate = Number(settings?.hourlyRate) || 0
  const goal = goalForMonth(management, month)
  const reserve = reserveItem(management)
  const reserveState = reserveProgress(reserve)
  const progress = useMemo(
    () => goalProgress(goal || { month }, { transactions, posts, leads }),
    [goal, month, transactions, posts, leads],
  )
  const due = useMemo(
    () => dueSoon({ transactions, subscriptions, receipts }, { days: 7 }),
    [transactions, subscriptions, receipts],
  )
  const monthAccounts = useMemo(
    () => accountTotals(transactions, monthRange(currentMonthKey())),
    [transactions],
  )
  const forecast = useMemo(() => {
    const txs =
      accountFilter === 'todas'
        ? transactions
        : transactions.filter(tx => accountOf(tx) === accountFilter)
    const subs =
      accountFilter === 'todas'
        ? subscriptions
        : subscriptions.filter(sub => accountOf(sub) === accountFilter)
    return cashForecast(txs, { months: forecastMonths, subscriptions: subs })
  }, [transactions, subscriptions, accountFilter, forecastMonths])
  const report = useMemo(
    () => monthlyReport(month, { transactions, posts, leads, clients, timelogs, hourlyRate }),
    [month, transactions, posts, leads, clients, timelogs, hourlyRate],
  )
  const runningLog = timelogs.find(isTimerRunning) || null

  // Relógio do cronômetro (1s) só enquanto houver timer rodando.
  useEffect(() => {
    if (!runningLog) return undefined
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [runningLog?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ----- management[]: upsert por kind (goal também por mês) ----- */
  function upsertManagement(kind, patch, matchMonth = null) {
    const existing = management.find(
      item => item.kind === kind && (matchMonth === null || item.month === matchMonth),
    )
    const stamp = new Date().toISOString()
    if (existing) {
      onChangeManagement(
        management.map(item =>
          item.id === existing.id ? { ...item, ...patch, updatedAt: stamp } : item,
        ),
      )
    } else {
      onChangeManagement([
        ...management,
        {
          id: crypto.randomUUID(),
          kind,
          ...(matchMonth ? { month: matchMonth } : {}),
          ...patch,
          createdAt: stamp,
          updatedAt: stamp,
        },
      ])
    }
  }

  const saveGoal = patch => upsertManagement('goal', patch, month)
  const saveReserve = patch => upsertManagement('reserve', patch)
  const saveSettings = patch => upsertManagement('settings', patch)

  function contributeReserve(sign = 1) {
    const amount = Number(reserveAmount) || 0
    if (amount <= 0) return toast('Digita o valor do aporte primeiro.')
    const next = Math.max(0, reserveState.saved + sign * amount)
    saveReserve({ target: reserveState.target, saved: next })
    setReserveAmount(null)
    toast(sign > 0 ? `Aporte de ${formatMoney(amount)} guardado na reserva.` : `Retirada de ${formatMoney(amount)} da reserva.`)
  }

  /* ----- CSV ----- */
  function exportCsv() {
    const range =
      csvScope === 'mes'
        ? monthRange(month)
        : csvScope === 'ano'
          ? periodRange('ano', `${month}-01`)
          : null
    const csv = transactionsToCsv(transactions, {
      range,
      account: accountFilter === 'todas' ? null : accountFilter,
    })
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `financeiro-mb-${csvScope === 'tudo' ? 'tudo' : csvScope === 'ano' ? month.slice(0, 4) : month}${accountFilter === 'todas' ? '' : `-${accountFilter.toLowerCase()}`}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 4000)
    toast('CSV exportado — abre no Excel/Planilhas (separador ;).')
  }

  const forecastMax = Math.max(1, ...forecast.map(bucket => Math.max(bucket.income, bucket.expense)))

  return (
    <motion.div className="mgmt-page" variants={staggerContainer} initial="hidden" animate="show">
      <motion.div className="mgmt-heading" variants={riseItem}>
        <div>
          <div className="eyebrow">GESTÃO · HORAS, METAS E CAIXA FUTURO</div>
          <h1>Gestão.</h1>
          <p>
            O estúdio como negócio: horas por projeto, metas do mês, recibos, assinaturas,
            previsão de caixa e PF × PJ — sem duplicar nada do financeiro.
          </p>
        </div>
        {due.length > 0 && (
          <button type="button" className="mgmt-due-badge" onClick={() => setTab('visao')}>
            ⚠ {due.length} conta(s) vencendo em 7 dias
            {due.some(item => item.overdue) ? ` · ${due.filter(item => item.overdue).length} atrasada(s)` : ''}
          </button>
        )}
      </motion.div>

      <motion.nav className="mgmt-tabs" variants={riseItem} aria-label="Seções da gestão">
        {TABS.map(item => (
          <motion.button
            key={item.id}
            type="button"
            whileTap={tapPress}
            className={tab === item.id ? 'active' : ''}
            aria-pressed={tab === item.id}
            onClick={() => setTab(item.id)}
          >
            {item.label}
            {item.id === 'visao' && due.length > 0 && <span className="mgmt-tab-badge">{due.length}</span>}
            {item.id === 'horas' && runningLog && <span className="mgmt-tab-dot" aria-label="cronômetro rodando" />}
          </motion.button>
        ))}
      </motion.nav>

      {tab === 'visao' && (
        <>
          {/* 10 · contas vencendo */}
          <motion.section className="mgmt-panel" variants={riseItem} aria-label="Contas vencendo">
            <div className="panel-title">VENCENDO NOS PRÓXIMOS 7 DIAS{due.length > 0 ? ` · ${due.length}` : ''}</div>
            {due.length === 0 ? (
              <p className="mgmt-note">Nada vencendo na próxima semana. Caixa respirando. ✓</p>
            ) : (
              <ul className="mgmt-due-list">
                {due.map(item => (
                  <li key={item.id} className={item.overdue ? 'is-overdue' : ''}>
                    <div className="mgmt-row-main">
                      <strong>{item.label}</strong>
                      <small>
                        {item.overdue
                          ? `atrasado há ${Math.abs(item.daysLeft)} dia(s) · ${formatDay(item.date)}`
                          : item.daysLeft === 0
                            ? `vence hoje · ${formatDay(item.date)}`
                            : `vence em ${item.daysLeft} dia(s) · ${formatDay(item.date)}`}
                        {item.source === 'assinatura' ? ' · assinatura' : ''}
                        {item.source === 'recorrencia' ? ' · recorrência projetada' : ''}
                        {item.source === 'recibo' ? ' · recibo' : ''}
                      </small>
                    </div>
                    <AccountChip account={item.account} />
                    <strong className={item.kind === 'receita' ? 'mgmt-in' : 'mgmt-out'}>
                      {item.kind === 'receita' ? '+' : '−'}{formatMoney(item.amount)}
                    </strong>
                  </li>
                ))}
              </ul>
            )}
          </motion.section>

          <div className="mgmt-grid-2">
            {/* 2 · metas do mês */}
            <motion.section className="mgmt-panel" variants={riseItem} aria-label="Metas do mês">
              <div className="mgmt-panel-head">
                <div className="panel-title">METAS DO MÊS</div>
                <input
                  type="month"
                  className="mgmt-input mgmt-month-input"
                  value={month}
                  onChange={event => event.target.value && setMonth(event.target.value)}
                  aria-label="Mês das metas e do relatório"
                />
              </div>
              <p className="mgmt-note">{monthLabel(month)} · edita o alvo e a barra acompanha sozinha.</p>
              <div className="mgmt-goals">
                <div className="mgmt-goal">
                  <div className="mgmt-goal-head">
                    <span>Faturamento recebido</span>
                    <strong>{formatMoney(progress.revenue)}</strong>
                  </div>
                  <ProgressBar percent={progress.revenuePercent} />
                  <label className="mgmt-goal-target">
                    Meta (R$)
                    <MoneyInput
                      value={goal?.revenueTarget ?? null}
                      onValue={value => saveGoal({ revenueTarget: value })}
                      placeholder="Ex.: 8.000"
                      ariaLabel="Meta de faturamento do mês"
                    />
                  </label>
                  <small>
                    {progress.revenuePercent === null
                      ? 'sem meta definida'
                      : `${progress.revenuePercent.toFixed(0)}% da meta`}
                  </small>
                </div>
                <div className="mgmt-goal">
                  <div className="mgmt-goal-head">
                    <span>Posts postados</span>
                    <strong>{progress.postsDone}</strong>
                  </div>
                  <ProgressBar percent={progress.postsPercent} />
                  <label className="mgmt-goal-target">
                    Meta (posts)
                    <input
                      type="number"
                      min="0"
                      className="mgmt-input"
                      value={goal?.postsTarget ?? ''}
                      placeholder="Ex.: 12"
                      onChange={event =>
                        saveGoal({ postsTarget: event.target.value === '' ? null : Number(event.target.value) })
                      }
                      aria-label="Meta de posts do mês"
                    />
                  </label>
                  <small>
                    {progress.postsPercent === null ? 'sem meta definida' : `${progress.postsPercent.toFixed(0)}% da meta`}
                  </small>
                </div>
                <div className="mgmt-goal">
                  <div className="mgmt-goal-head">
                    <span>Leads novos</span>
                    <strong>{progress.leadsIn}</strong>
                  </div>
                  <ProgressBar percent={progress.leadsPercent} />
                  <label className="mgmt-goal-target">
                    Meta (leads)
                    <input
                      type="number"
                      min="0"
                      className="mgmt-input"
                      value={goal?.leadsTarget ?? ''}
                      placeholder="Ex.: 20"
                      onChange={event =>
                        saveGoal({ leadsTarget: event.target.value === '' ? null : Number(event.target.value) })
                      }
                      aria-label="Meta de leads do mês"
                    />
                  </label>
                  <small>
                    {progress.leadsPercent === null
                      ? 'sem meta definida'
                      : `${progress.leadsPercent.toFixed(0)}% da meta`}
                    {progress.leadsClosed > 0 ? ` · ${progress.leadsClosed} fechado(s)` : ''}
                  </small>
                </div>
              </div>
            </motion.section>

            {/* 12 · reserva de emergência */}
            <motion.section className="mgmt-panel" variants={riseItem} aria-label="Reserva de emergência">
              <div className="panel-title">RESERVA DE EMERGÊNCIA</div>
              <div className="mgmt-reserve-head">
                <strong>{<MoneyCountUp value={reserveState.saved} format={formatMoney} />}</strong>
                <span>
                  {reserveState.target > 0
                    ? `de ${formatMoney(reserveState.target)} · faltam ${formatMoney(reserveState.missing)}`
                    : 'define o alvo pra acompanhar'}
                </span>
              </div>
              <ProgressBar percent={reserveState.percent} />
              <small className="mgmt-note">
                {reserveState.percent === null
                  ? 'Sugestão: 3 a 6 meses das despesas fixas do estúdio.'
                  : `${reserveState.percent.toFixed(0)}% do alvo${reserveState.percent >= 100 ? ' — reserva completa. 🎉' : ''}`}
              </small>
              <div className="mgmt-form-grid">
                <label>
                  Alvo (R$)
                  <MoneyInput
                    value={reserve?.target ?? null}
                    onValue={value => saveReserve({ target: value, saved: reserveState.saved })}
                    placeholder="Ex.: 15.000"
                    ariaLabel="Alvo da reserva"
                  />
                </label>
                <label>
                  Guardado (R$)
                  <MoneyInput
                    value={reserve?.saved ?? null}
                    onValue={value => saveReserve({ target: reserveState.target, saved: value })}
                    placeholder="0"
                    ariaLabel="Valor guardado na reserva"
                  />
                </label>
              </div>
              <div className="mgmt-reserve-actions">
                <MoneyInput
                  value={reserveAmount}
                  onValue={setReserveAmount}
                  placeholder="Valor do aporte"
                  ariaLabel="Valor do aporte"
                />
                <motion.button type="button" className="primary-button" whileTap={{ scale: 0.98 }} onClick={() => contributeReserve(1)}>
                  Aportar
                </motion.button>
                <button type="button" className="ghost-button" onClick={() => contributeReserve(-1)}>
                  Retirar
                </button>
              </div>
            </motion.section>
          </div>

          {/* 11 · PF × PJ */}
          <motion.section className="mgmt-panel" variants={riseItem} aria-label="Pessoa física e jurídica">
            <div className="mgmt-panel-head">
              <div className="panel-title">PF × PJ · {monthLabel(currentMonthKey()).toUpperCase()}</div>
              <div className="mgmt-chip-row" role="group" aria-label="Filtrar previsão e CSV por conta">
                {[
                  ['todas', 'Todas'],
                  ['PJ', 'PJ'],
                  ['PF', 'PF'],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={accountFilter === id ? 'active' : ''}
                    aria-pressed={accountFilter === id}
                    onClick={() => setAccountFilter(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <p className="mgmt-note">
              Tag de conta em cada lançamento do Financeiro (antigos sem tag contam como PJ).
              O filtro acima vale pra previsão de caixa e pro CSV.
            </p>
            <div className="mgmt-account-grid">
              {['PJ', 'PF'].map(account => {
                const totals = monthAccounts[account]
                return (
                  <motion.button
                    key={account}
                    type="button"
                    className={`mgmt-account-card spotlight ${accountFilter === account ? 'is-active' : ''}`}
                    onMouseMove={spotlightMove}
                    whileHover={hoverLift}
                    onClick={() => setAccountFilter(accountFilter === account ? 'todas' : account)}
                    aria-pressed={accountFilter === account}
                  >
                    <span className="mgmt-account-title">
                      <AccountChip account={account} />
                      {account === 'PJ' ? 'Estúdio' : 'Pessoa física'}
                    </span>
                    <strong className={totals.profit >= 0 ? 'mgmt-in' : 'mgmt-out'}>
                      {formatMoney(totals.profit)}
                    </strong>
                    <small>
                      recebido {formatMoney(totals.received)} · pago {formatMoney(totals.paid)}
                    </small>
                    <small>
                      a receber {formatMoney(totals.receivable)} · a pagar {formatMoney(totals.payable)}
                    </small>
                  </motion.button>
                )
              })}
            </div>
          </motion.section>

          {/* 6 · previsão de caixa */}
          <motion.section className="mgmt-panel" variants={riseItem} aria-label="Previsão de caixa">
            <div className="mgmt-panel-head">
              <div className="panel-title">PREVISÃO DE CAIXA</div>
              <div className="mgmt-chip-row" role="group" aria-label="Horizonte da previsão">
                {[3, 6, 12].map(months => (
                  <button
                    key={months}
                    type="button"
                    className={forecastMonths === months ? 'active' : ''}
                    aria-pressed={forecastMonths === months}
                    onClick={() => setForecastMonths(months)}
                  >
                    {months} meses
                  </button>
                ))}
              </div>
            </div>
            <p className="mgmt-note">
              Baixado + pendente + projeção de recorrências + assinaturas ativas
              {accountFilter !== 'todas' ? ` · só ${accountFilter}` : ''}. Atrasado de meses
              passados entra no mês atual. Acumulado é relativo ao período, não é saldo do banco.
            </p>
            <div className="mgmt-forecast" role="img" aria-label="Gráfico de previsão de caixa por mês">
              {forecast.map(bucket => (
                <div
                  className="mgmt-forecast-col"
                  key={bucket.key}
                  title={`${monthLabel(bucket.key)}: entra ${formatMoney(bucket.income)} · sai ${formatMoney(bucket.expense)} · líquido ${formatMoney(bucket.net)}`}
                >
                  <div className="mgmt-forecast-pair">
                    <motion.span
                      className="mgmt-bar is-in"
                      initial={{ height: 0 }}
                      animate={{ height: `${Math.max(bucket.income ? 4 : 0, (bucket.income / forecastMax) * 100)}%` }}
                      transition={springSnappy}
                    />
                    <motion.span
                      className="mgmt-bar is-out"
                      initial={{ height: 0 }}
                      animate={{ height: `${Math.max(bucket.expense ? 4 : 0, (bucket.expense / forecastMax) * 100)}%` }}
                      transition={{ ...springSnappy, delay: 0.05 }}
                    />
                  </div>
                  <span className="mgmt-forecast-label">{bucket.label}</span>
                  <strong className={bucket.net >= 0 ? 'mgmt-in' : 'mgmt-out'}>
                    {bucket.net >= 0 ? '+' : '−'}{formatMoney(Math.abs(bucket.net))}
                  </strong>
                  <small>acum. {formatMoney(bucket.cumulative)}</small>
                </div>
              ))}
            </div>
            <div className="mgmt-legend">
              <span><i className="is-in" /> Entra (baixado + a receber + projetado)</span>
              <span><i className="is-out" /> Sai (pago + a pagar + projetado + assinaturas)</span>
            </div>
          </motion.section>

          {/* 3 + 9 · relatório PDF e CSV */}
          <motion.section className="mgmt-panel" variants={riseItem} aria-label="Relatório e exportação">
            <div className="panel-title">RELATÓRIO MENSAL + EXPORTAR</div>
            <p className="mgmt-note">
              Relatório de {monthLabel(month)}: financeiro, PF × PJ, metas, posts postados,
              leads e clientes mais lucrativos — PDF A4 na identidade MB (Salvar como PDF).
            </p>
            <div className="mgmt-export-row">
              <motion.button
                type="button"
                className="primary-button"
                whileTap={{ scale: 0.98 }}
                onClick={() => printWithClass('printing-mgmt-report')}
              >
                Gerar relatório PDF
              </motion.button>
              <select
                className="mgmt-input mgmt-select"
                value={csvScope}
                onChange={event => setCsvScope(event.target.value)}
                aria-label="Período do CSV"
              >
                <option value="mes">CSV · {monthLabel(month)}</option>
                <option value="ano">CSV · ano de {month.slice(0, 4)}</option>
                <option value="tudo">CSV · tudo</option>
              </select>
              <button type="button" className="ghost-button" onClick={exportCsv}>
                Exportar CSV financeiro
              </button>
            </div>
          </motion.section>
        </>
      )}

      {tab === 'horas' && (
        <HoursTab
          timelogs={timelogs}
          onChangeTimelogs={onChangeTimelogs}
          projects={projects}
          clients={clients}
          hourlyRate={hourlyRate}
          onSaveHourlyRate={value => saveSettings({ hourlyRate: value })}
          runningLog={runningLog}
          now={now}
          toast={toast}
        />
      )}

      {tab === 'recibos' && (
        <ReceiptsTab
          receipts={receipts}
          onChangeReceipts={onChangeReceipts}
          transactions={transactions}
          onChangeTransactions={onChangeTransactions}
          clients={clients}
          settings={settings}
          onSaveSettings={saveSettings}
          onPrint={receipt => {
            setPrintReceipt(receipt)
            printWithClass('printing-mgmt-receipt')
          }}
          toast={toast}
        />
      )}

      {tab === 'assinaturas' && (
        <SubscriptionsTab
          subscriptions={subscriptions}
          onChangeSubscriptions={onChangeSubscriptions}
          toast={toast}
        />
      )}

      {tab === 'clientes' && (
        <ClientsTab
          transactions={transactions}
          clients={clients}
          timelogs={timelogs}
          hourlyRate={hourlyRate}
        />
      )}

      {/* documentos de impressão (portal, fora do app) */}
      {createPortal(
        <div className="mgmt-print-root mgmt-print-report" aria-hidden="true">
          <ReportDoc report={report} goal={progress} />
        </div>,
        document.body,
      )}
      {createPortal(
        <div className="mgmt-print-root mgmt-print-receipt" aria-hidden="true">
          <ReceiptDoc receipt={printReceipt || receipts[0] || null} />
        </div>,
        document.body,
      )}
    </motion.div>
  )
}

/* ================= 1 · HORAS POR PROJETO ================= */

function HoursTab({
  timelogs,
  onChangeTimelogs,
  projects,
  clients,
  hourlyRate,
  onSaveHourlyRate,
  runningLog,
  now,
  toast,
}) {
  const [timerProjectId, setTimerProjectId] = useState('')
  const [timerClientId, setTimerClientId] = useState('')
  const [timerDescription, setTimerDescription] = useState('')
  const [manual, setManual] = useState({
    id: '',
    projectId: '',
    clientId: '',
    description: '',
    date: todayKey(),
    hours: '',
    minutes: '',
  })
  const [formError, setFormError] = useState('')

  const totals = useMemo(
    () => timelogTotals(timelogs, { hourlyRate, now }),
    [timelogs, hourlyRate, now],
  )
  const monthLogs = useMemo(
    () => timelogs.filter(log => String(log.date || '').slice(0, 7) === currentMonthKey()),
    [timelogs],
  )
  const monthTotals = useMemo(
    () => timelogTotals(monthLogs, { hourlyRate, now }),
    [monthLogs, hourlyRate, now],
  )
  const recent = useMemo(
    () =>
      [...timelogs]
        .filter(log => !isTimerRunning(log))
        .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.createdAt).localeCompare(String(a.createdAt)))
        .slice(0, 30),
    [timelogs],
  )

  function projectFields(projectId, clientId) {
    const project = projects.find(item => item.id === projectId)
    const effectiveClientId = clientId || project?.clientId || ''
    const client = clients.find(item => item.id === effectiveClientId)
    return {
      projectId: projectId || '',
      projectTitle: project?.title || '',
      clientId: effectiveClientId,
      clientName: client?.name || '',
    }
  }

  function startTimer() {
    if (runningLog) return toast('Já tem um cronômetro rodando — para ele primeiro.')
    if (!timerProjectId && !timerDescription.trim()) {
      return toast('Escolhe um projeto ou descreve o que vai fazer.')
    }
    const log = newTimelog({
      ...projectFields(timerProjectId, timerClientId),
      description: timerDescription.trim(),
      startedAt: new Date().toISOString(),
      minutes: 0,
    })
    onChangeTimelogs([log, ...timelogs])
    toast('Cronômetro rodando. O início fica salvo — pode fechar o app.')
  }

  function stopTimer() {
    if (!runningLog) return
    const elapsedMinutes = Math.max(
      1,
      Math.round((Date.now() - new Date(runningLog.startedAt).getTime()) / 60000),
    )
    onChangeTimelogs(
      timelogs.map(log =>
        log.id === runningLog.id
          ? { ...log, minutes: elapsedMinutes, endedAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
          : log,
      ),
    )
    toast(`Registrado: ${formatDuration(elapsedMinutes)} em ${runningLog.projectTitle || runningLog.description || 'projeto'}.`)
  }

  function discardTimer() {
    if (!runningLog) return
    if (!window.confirm('Descartar o cronômetro rodando sem registrar?')) return
    onChangeTimelogs(timelogs.filter(log => log.id !== runningLog.id))
    toast('Cronômetro descartado.')
  }

  function saveManual(event) {
    event.preventDefault()
    const minutes = (Number(manual.hours) || 0) * 60 + (Number(manual.minutes) || 0)
    if (!manual.projectId && !manual.description.trim()) {
      return setFormError('Escolhe um projeto ou descreve o trabalho.')
    }
    if (minutes <= 0) return setFormError('Informa o tempo (horas e/ou minutos).')
    if (!manual.date) return setFormError('Escolhe a data do registro.')
    const fields = {
      ...projectFields(manual.projectId, manual.clientId),
      description: manual.description.trim(),
      date: manual.date,
      minutes,
      startedAt: null,
      endedAt: null,
    }
    if (manual.id) {
      onChangeTimelogs(
        timelogs.map(log =>
          log.id === manual.id ? { ...log, ...fields, updatedAt: new Date().toISOString() } : log,
        ),
      )
      toast('Registro de horas atualizado.')
    } else {
      onChangeTimelogs([newTimelog(fields), ...timelogs])
      toast(`Registrado: ${formatDuration(minutes)}.`)
    }
    setManual({ id: '', projectId: '', clientId: '', description: '', date: todayKey(), hours: '', minutes: '' })
    setFormError('')
  }

  function editLog(log) {
    setManual({
      id: log.id,
      projectId: log.projectId || '',
      clientId: log.clientId || '',
      description: log.description || '',
      date: log.date || todayKey(),
      hours: Math.floor((log.minutes || 0) / 60) || '',
      minutes: (log.minutes || 0) % 60 || '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function deleteLog(log) {
    if (!window.confirm(`Excluir o registro de ${formatDuration(log.minutes)} (${formatDay(log.date)})?`)) return
    onChangeTimelogs(timelogs.filter(item => item.id !== log.id))
    toast('Registro excluído.')
  }

  const runningSeconds = runningLog
    ? Math.floor((now.getTime() - new Date(runningLog.startedAt).getTime()) / 1000)
    : 0

  return (
    <>
      <motion.section className="mgmt-panel" variants={riseItem} aria-label="Cronômetro">
        <div className="panel-title">CRONÔMETRO</div>
        {runningLog ? (
          <div className="mgmt-timer is-running">
            <div className="mgmt-row-main">
              <strong>{runningLog.projectTitle || runningLog.description || 'Trabalhando'}</strong>
              <small>
                {runningLog.clientName ? `${runningLog.clientName} · ` : ''}
                desde {new Date(runningLog.startedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                {runningLog.description && runningLog.projectTitle ? ` · ${runningLog.description}` : ''}
              </small>
            </div>
            <strong className="mgmt-clock" aria-live="off">{formatClock(runningSeconds)}</strong>
            <div className="mgmt-row-actions">
              <motion.button type="button" className="primary-button" whileTap={{ scale: 0.98 }} onClick={stopTimer}>
                Parar e registrar
              </motion.button>
              <button type="button" className="ghost-button danger" onClick={discardTimer}>
                Descartar
              </button>
            </div>
          </div>
        ) : (
          <div className="mgmt-timer-form">
            <div className="mgmt-form-grid">
              <label>
                Projeto (carrossel)
                <select className="mgmt-input" value={timerProjectId} onChange={event => setTimerProjectId(event.target.value)}>
                  <option value="">Sem projeto / outro trabalho</option>
                  {projects.map(project => (
                    <option key={project.id} value={project.id}>{project.title}</option>
                  ))}
                </select>
              </label>
              <label>
                Cliente
                <select className="mgmt-input" value={timerClientId} onChange={event => setTimerClientId(event.target.value)}>
                  <option value="">Do projeto / sem cliente</option>
                  {clients.map(client => (
                    <option key={client.id} value={client.id}>{client.name}</option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              O que vai fazer (opcional)
              <input
                className="mgmt-input"
                value={timerDescription}
                onChange={event => setTimerDescription(event.target.value)}
                placeholder="Ex.: identidade visual, revisão do carrossel..."
                maxLength={120}
              />
            </label>
            <motion.button type="button" className="primary-button" whileTap={{ scale: 0.98 }} onClick={startTimer}>
              ▶ Iniciar cronômetro
            </motion.button>
          </div>
        )}
        <div className="mgmt-hourly">
          <label>
            Custo da sua hora (R$/h)
            <MoneyInput
              value={hourlyRate || null}
              onValue={onSaveHourlyRate}
              placeholder="Ex.: 80"
              ariaLabel="Custo por hora"
            />
          </label>
          <p className="mgmt-note">
            Usado no custo por projeto/cliente e no ranking de lucratividade.
            {hourlyRate > 0
              ? ` Mês atual: ${formatDuration(monthTotals.totalMinutes)} ≈ ${formatMoney(monthTotals.totalCost)} de tempo.`
              : ' Define pra enxergar quanto seu tempo custa.'}
          </p>
        </div>
      </motion.section>

      <div className="mgmt-grid-2">
        <motion.section className="mgmt-panel" variants={riseItem} aria-label="Horas por projeto">
          <div className="panel-title">HORAS POR PROJETO</div>
          {totals.byProject.length === 0 ? (
            <p className="mgmt-note">Nenhuma hora registrada ainda. Inicia o cronômetro ou lança manual.</p>
          ) : (
            <ul className="mgmt-rank-list">
              {totals.byProject.slice(0, 10).map(group => (
                <li key={group.key}>
                  <div className="mgmt-rank-head">
                    <strong>{group.label}</strong>
                    <span>
                      {formatDuration(group.minutes)}
                      {hourlyRate > 0 ? ` · ${formatMoney(group.cost)}` : ''}
                    </span>
                  </div>
                  <ProgressBar percent={totals.totalMinutes ? (group.minutes / totals.totalMinutes) * 100 : 0} />
                </li>
              ))}
            </ul>
          )}
        </motion.section>
        <motion.section className="mgmt-panel" variants={riseItem} aria-label="Horas por cliente">
          <div className="panel-title">HORAS POR CLIENTE</div>
          {totals.byClient.length === 0 ? (
            <p className="mgmt-note">Sem registros com cliente ainda.</p>
          ) : (
            <ul className="mgmt-rank-list">
              {totals.byClient.slice(0, 10).map(group => (
                <li key={group.key}>
                  <div className="mgmt-rank-head">
                    <strong>{group.label}</strong>
                    <span>
                      {formatDuration(group.minutes)}
                      {hourlyRate > 0 ? ` · ${formatMoney(group.cost)}` : ''}
                    </span>
                  </div>
                  <ProgressBar percent={totals.totalMinutes ? (group.minutes / totals.totalMinutes) * 100 : 0} />
                </li>
              ))}
            </ul>
          )}
          <p className="mgmt-note">
            Total geral: {formatDuration(totals.totalMinutes)}
            {hourlyRate > 0 ? ` ≈ ${formatMoney(totals.totalCost)}` : ''} · mês atual:{' '}
            {formatDuration(monthTotals.totalMinutes)}.
          </p>
        </motion.section>
      </div>

      <motion.section className="mgmt-panel" variants={riseItem} aria-label="Registro manual de horas">
        <div className="panel-title">{manual.id ? 'EDITAR REGISTRO' : 'REGISTRO MANUAL'}</div>
        <form className="mgmt-form" onSubmit={saveManual}>
          <div className="mgmt-form-grid">
            <label>
              Projeto
              <select
                className="mgmt-input"
                value={manual.projectId}
                onChange={event => setManual({ ...manual, projectId: event.target.value })}
              >
                <option value="">Sem projeto</option>
                {projects.map(project => (
                  <option key={project.id} value={project.id}>{project.title}</option>
                ))}
              </select>
            </label>
            <label>
              Cliente
              <select
                className="mgmt-input"
                value={manual.clientId}
                onChange={event => setManual({ ...manual, clientId: event.target.value })}
              >
                <option value="">Do projeto / sem cliente</option>
                {clients.map(client => (
                  <option key={client.id} value={client.id}>{client.name}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Descrição
            <input
              className="mgmt-input"
              value={manual.description}
              onChange={event => setManual({ ...manual, description: event.target.value })}
              placeholder="Ex.: reunião, ajustes, produção do carrossel..."
              maxLength={120}
            />
          </label>
          <div className="mgmt-form-grid mgmt-form-grid-3">
            <label>
              Data
              <input
                type="date"
                className="mgmt-input"
                value={manual.date}
                onChange={event => setManual({ ...manual, date: event.target.value })}
              />
            </label>
            <label>
              Horas
              <input
                type="number"
                min="0"
                className="mgmt-input"
                value={manual.hours}
                onChange={event => setManual({ ...manual, hours: event.target.value })}
                placeholder="2"
              />
            </label>
            <label>
              Minutos
              <input
                type="number"
                min="0"
                max="59"
                className="mgmt-input"
                value={manual.minutes}
                onChange={event => setManual({ ...manual, minutes: event.target.value })}
                placeholder="30"
              />
            </label>
          </div>
          {formError && <div className="mgmt-form-error" role="alert">{formError}</div>}
          <div className="mgmt-form-actions">
            {manual.id && (
              <button
                type="button"
                className="ghost-button"
                onClick={() => setManual({ id: '', projectId: '', clientId: '', description: '', date: todayKey(), hours: '', minutes: '' })}
              >
                Cancelar edição
              </button>
            )}
            <motion.button type="submit" className="primary-button" whileTap={{ scale: 0.98 }}>
              {manual.id ? 'Salvar registro' : 'Registrar horas'}
            </motion.button>
          </div>
        </form>
      </motion.section>

      {recent.length > 0 && (
        <motion.section className="mgmt-panel" variants={riseItem} aria-label="Registros recentes">
          <div className="panel-title">REGISTROS RECENTES</div>
          <ul className="mgmt-row-list">
            {recent.map(log => (
              <li key={log.id}>
                <div className="mgmt-row-main">
                  <strong>{log.projectTitle || log.description || 'Trabalho'}</strong>
                  <small>
                    {formatDay(log.date)}
                    {log.clientName ? ` · ${log.clientName}` : ''}
                    {log.description && log.projectTitle ? ` · ${log.description}` : ''}
                    {hourlyRate > 0 ? ` · ${formatMoney((timelogMinutes(log, now) / 60) * hourlyRate)}` : ''}
                  </small>
                </div>
                <strong className="mgmt-duration">{formatDuration(log.minutes)}</strong>
                <div className="mgmt-row-actions">
                  <button type="button" className="mgmt-action" onClick={() => editLog(log)}>Editar</button>
                  <button type="button" className="mgmt-action is-danger" onClick={() => deleteLog(log)}>Excluir</button>
                </div>
              </li>
            ))}
          </ul>
        </motion.section>
      )}
    </>
  )
}

/* ================= 4 · RECIBOS ================= */

function ReceiptsTab({
  receipts,
  onChangeReceipts,
  transactions,
  onChangeTransactions,
  clients,
  settings,
  onSaveSettings,
  onPrint,
  toast,
}) {
  const [draft, setDraft] = useState(null)
  const [launchTx, setLaunchTx] = useState(true)
  const [formError, setFormError] = useState('')

  const sorted = useMemo(
    () => [...receipts].sort((a, b) => (b.seq || 0) - (a.seq || 0)),
    [receipts],
  )
  const pendingTotal = receipts
    .filter(receipt => receipt.status !== 'pago')
    .reduce((sum, receipt) => sum + receiptTotal(receipt), 0)

  function openNew(mode) {
    setDraft(
      newReceipt(receipts, {
        mode,
        issuerName: settings?.issuerName || 'MB Design e Desenvolvimento',
        issuerDoc: settings?.issuerDoc || '',
      }),
    )
    setLaunchTx(true)
    setFormError('')
  }

  function openEdit(receipt) {
    setDraft(JSON.parse(JSON.stringify(receipt)))
    setLaunchTx(!receipt.transactionId)
    setFormError('')
  }

  /* Mantém a receita vinculada em sincronia (valor/status/data) —
     editar o recibo nunca cria uma segunda receita. */
  function syncLinkedTransaction(receipt, currentTransactions) {
    if (!receipt.transactionId) return currentTransactions
    return currentTransactions.map(tx =>
      tx.id === receipt.transactionId
        ? {
            ...tx,
            description: `Recibo ${receipt.number}${receipt.clientName ? ` — ${receipt.clientName}` : ''}`,
            amount: receiptTotal(receipt),
            date: receipt.dueDate || receipt.issueDate || tx.date,
            clientId: receipt.clientId || '',
            counterpartyName: receipt.clientName || '',
            status: receipt.status === 'pago' ? 'recebido' : 'pendente',
            paymentMethod: receipt.paymentMethod || '',
            account: accountOf(receipt),
            settledAt:
              receipt.status === 'pago' ? tx.settledAt || new Date().toISOString() : null,
            updatedAt: new Date().toISOString(),
          }
        : tx,
    )
  }

  function launchTransaction(receipt, currentTransactions) {
    const linked = currentTransactions.find(tx => tx.id === receipt.transactionId)
    if (linked) return { receipt, transactions: syncLinkedTransaction(receipt, currentTransactions), created: false }
    const transaction = receiptTransaction(receipt)
    return {
      receipt: { ...receipt, transactionId: transaction.id },
      transactions: [transaction, ...currentTransactions],
      created: true,
    }
  }

  function saveReceipt(event) {
    event.preventDefault()
    if (!draft) return
    const items = (draft.items || [])
      .map(item => ({
        ...item,
        description: item.description.trim(),
        qty: Number(item.qty) || 0,
        unitValue: Number(item.unitValue) || 0,
      }))
      .filter(item => item.description || item.unitValue > 0)
    const client = clients.find(item => item.id === draft.clientId)
    let receipt = {
      ...draft,
      clientName: client?.name || draft.clientName.trim(),
      issuerName: draft.issuerName.trim(),
      issuerDoc: draft.issuerDoc.trim(),
      clientDoc: draft.clientDoc.trim(),
      notes: draft.notes.trim(),
      items,
      updatedAt: new Date().toISOString(),
    }
    if (!receipt.clientName) return setFormError('Informa o cliente do recibo.')
    if (items.length === 0 || items.some(item => !item.description)) {
      return setFormError('Cada item precisa de descrição (ex.: Identidade visual completa).')
    }
    if (receiptTotal(receipt) <= 0) return setFormError('O total do recibo precisa ser maior que zero.')
    if (!receipt.issueDate || !receipt.dueDate) return setFormError('Informa emissão e vencimento.')

    let nextTransactions = transactions
    let createdTx = false
    if (launchTx || receipt.transactionId) {
      const result = launchTransaction(receipt, transactions)
      receipt = result.receipt
      nextTransactions = result.transactions
      createdTx = result.created
    }
    const exists = receipts.some(item => item.id === receipt.id)
    onChangeReceipts(
      exists ? receipts.map(item => (item.id === receipt.id ? receipt : item)) : [receipt, ...receipts],
    )
    if (nextTransactions !== transactions) onChangeTransactions(nextTransactions)
    // Emissor vira padrão pros próximos recibos.
    onSaveSettings({ issuerName: receipt.issuerName, issuerDoc: receipt.issuerDoc })
    toast(
      createdTx
        ? `Recibo ${receipt.number} salvo e receita lançada no financeiro (sem duplicar).`
        : `Recibo ${receipt.number} salvo.`,
    )
    setDraft(null)
  }

  function togglePaid(receipt) {
    const next = {
      ...receipt,
      status: receipt.status === 'pago' ? 'pendente' : 'pago',
      updatedAt: new Date().toISOString(),
    }
    onChangeReceipts(receipts.map(item => (item.id === next.id ? next : item)))
    if (next.transactionId) onChangeTransactions(syncLinkedTransaction(next, transactions))
    toast(next.status === 'pago' ? `Recibo ${next.number} marcado como pago. ✓` : `Recibo ${next.number} voltou pra pendente.`)
  }

  function launchFromList(receipt) {
    const result = launchTransaction(receipt, transactions)
    if (!result.created) return toast('Esse recibo já tem receita lançada — não dupliquei.')
    onChangeReceipts(receipts.map(item => (item.id === receipt.id ? result.receipt : item)))
    onChangeTransactions(result.transactions)
    toast(`Receita do recibo ${receipt.number} lançada no financeiro.`)
  }

  function deleteReceipt(receipt) {
    const message = receipt.transactionId
      ? `Excluir o recibo ${receipt.number}? A receita já lançada no financeiro continua lá (exclui ela no Financeiro se quiser).`
      : `Excluir o recibo ${receipt.number}? O número não é reusado.`
    if (!window.confirm(message)) return
    onChangeReceipts(receipts.filter(item => item.id !== receipt.id))
    toast('Recibo excluído.')
  }

  function updateItem(itemId, field, value) {
    setDraft(previous => ({
      ...previous,
      items: previous.items.map(item => (item.id === itemId ? { ...item, [field]: value } : item)),
    }))
  }

  return (
    <>
      <motion.section className="mgmt-panel" variants={riseItem} aria-label="Recibos">
        <div className="mgmt-panel-head">
          <div className="panel-title">NOTAS / RECIBOS</div>
          <div className="mgmt-row-actions">
            <button type="button" className="ghost-button" onClick={() => openNew('simples')}>
              + Recibo simples
            </button>
            <motion.button type="button" className="primary-button" whileTap={{ scale: 0.98 }} onClick={() => openNew('completo')}>
              + Recibo completo
            </motion.button>
          </div>
        </div>
        <p className="mgmt-note">
          Numeração sequencial REC-0001, PDF A4 na identidade MB e receita no financeiro
          sem duplicar (vínculo pelo recibo).
          {pendingTotal > 0 ? ` Pendente em recibos: ${formatMoney(pendingTotal)}.` : ''}
        </p>
        {sorted.length === 0 ? (
          <p className="mgmt-note">Nenhum recibo ainda. O simples é descrição + valor; o completo tem itens, documentos e desconto.</p>
        ) : (
          <ul className="mgmt-row-list">
            {sorted.map(receipt => (
              <li key={receipt.id}>
                <div className="mgmt-row-main">
                  <strong>{receipt.number} · {receipt.clientName || 'Sem cliente'}</strong>
                  <small>
                    {receipt.mode === 'completo' ? 'completo' : 'simples'} · vence {formatDay(receipt.dueDate)}
                    {receipt.paymentMethod ? ` · ${receipt.paymentMethod}` : ''}
                    {receipt.transactionId ? ' · receita lançada ✓' : ' · sem lançamento'}
                  </small>
                </div>
                <span className={`mgmt-status-chip ${receipt.status === 'pago' ? 'is-paid' : 'is-pending'}`}>
                  {receipt.status === 'pago' ? 'Pago' : 'Pendente'}
                </span>
                <AccountChip account={accountOf(receipt)} />
                <strong className="mgmt-amount">{formatMoney(receiptTotal(receipt))}</strong>
                <div className="mgmt-row-actions">
                  <button type="button" className="mgmt-action is-primary" onClick={() => onPrint(receipt)}>PDF</button>
                  <button type="button" className="mgmt-action" onClick={() => togglePaid(receipt)}>
                    {receipt.status === 'pago' ? 'Voltar pendente' : 'Marcar pago'}
                  </button>
                  {!receipt.transactionId && (
                    <button type="button" className="mgmt-action" onClick={() => launchFromList(receipt)}>
                      Lançar receita
                    </button>
                  )}
                  <button type="button" className="mgmt-action" onClick={() => openEdit(receipt)}>Editar</button>
                  <button type="button" className="mgmt-action is-danger" onClick={() => deleteReceipt(receipt)}>Excluir</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </motion.section>

      <AnimatePresence>
        {draft && (
          <motion.div className="mgmt-modal-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDraft(null)}>
            <motion.div
              className="mgmt-modal"
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 340, damping: 32 }}
              onClick={event => event.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label={`Recibo ${draft.number}`}
            >
              <form className="mgmt-form" onSubmit={saveReceipt}>
                <div className="eyebrow">RECIBO {draft.number}</div>
                <h2>{draft.mode === 'completo' ? 'Recibo completo' : 'Recibo simples'}</h2>
                <div className="mgmt-chip-row" role="group" aria-label="Tipo do recibo">
                  {[
                    ['simples', 'Simples'],
                    ['completo', 'Completo'],
                  ].map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      className={draft.mode === mode ? 'active' : ''}
                      aria-pressed={draft.mode === mode}
                      onClick={() => setDraft({ ...draft, mode })}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="mgmt-form-grid">
                  <label>
                    Emissor
                    <input
                      className="mgmt-input"
                      value={draft.issuerName}
                      onChange={event => setDraft({ ...draft, issuerName: event.target.value })}
                      maxLength={80}
                    />
                  </label>
                  {draft.mode === 'completo' && (
                    <label>
                      CPF/CNPJ do emissor
                      <input
                        className="mgmt-input"
                        value={draft.issuerDoc}
                        onChange={event => setDraft({ ...draft, issuerDoc: event.target.value })}
                        placeholder="00.000.000/0001-00"
                        maxLength={30}
                      />
                    </label>
                  )}
                </div>
                <div className="mgmt-form-grid">
                  <label>
                    Cliente cadastrado (opcional)
                    <select
                      className="mgmt-input"
                      value={draft.clientId}
                      onChange={event => {
                        const client = clients.find(item => item.id === event.target.value)
                        setDraft({ ...draft, clientId: event.target.value, clientName: client?.name || draft.clientName })
                      }}
                    >
                      <option value="">Digitar o nome</option>
                      {clients.map(client => (
                        <option key={client.id} value={client.id}>{client.name}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Nome do cliente
                    <input
                      className="mgmt-input"
                      value={draft.clientName}
                      onChange={event => setDraft({ ...draft, clientName: event.target.value })}
                      placeholder="Ex.: Bibip Locações"
                      maxLength={80}
                    />
                  </label>
                </div>
                {draft.mode === 'completo' && (
                  <label>
                    CPF/CNPJ do cliente (opcional)
                    <input
                      className="mgmt-input"
                      value={draft.clientDoc}
                      onChange={event => setDraft({ ...draft, clientDoc: event.target.value })}
                      maxLength={30}
                    />
                  </label>
                )}

                <div className="mgmt-items">
                  <div className="panel-title">{draft.mode === 'completo' ? 'ITENS' : 'SERVIÇO'}</div>
                  {draft.items.map(item => (
                    <div className="mgmt-item-row" key={item.id}>
                      <input
                        className="mgmt-input"
                        value={item.description}
                        onChange={event => updateItem(item.id, 'description', event.target.value)}
                        placeholder="Descrição do serviço"
                        maxLength={120}
                        aria-label="Descrição do item"
                      />
                      {draft.mode === 'completo' && (
                        <input
                          type="number"
                          min="0"
                          step="any"
                          className="mgmt-input mgmt-qty"
                          value={item.qty}
                          onChange={event => updateItem(item.id, 'qty', event.target.value)}
                          aria-label="Quantidade"
                        />
                      )}
                      <MoneyInput
                        value={item.unitValue}
                        onValue={value => updateItem(item.id, 'unitValue', value)}
                        placeholder="Valor"
                        ariaLabel="Valor do item"
                      />
                      {draft.mode === 'completo' && draft.items.length > 1 && (
                        <button
                          type="button"
                          className="mgmt-action is-danger"
                          onClick={() => setDraft({ ...draft, items: draft.items.filter(entry => entry.id !== item.id) })}
                          aria-label="Remover item"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                  {draft.mode === 'completo' && (
                    <button
                      type="button"
                      className="ghost-button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          items: [...draft.items, { id: crypto.randomUUID(), description: '', qty: 1, unitValue: null }],
                        })
                      }
                    >
                      + Adicionar item
                    </button>
                  )}
                </div>

                {draft.mode === 'completo' && (
                  <div className="mgmt-form-grid">
                    <label>
                      Desconto
                      <select
                        className="mgmt-input"
                        value={draft.discountType}
                        onChange={event => setDraft({ ...draft, discountType: event.target.value })}
                      >
                        <option value="none">Sem desconto</option>
                        <option value="fixed">Valor fixo (R$)</option>
                        <option value="percent">Percentual (%)</option>
                      </select>
                    </label>
                    {draft.discountType !== 'none' && (
                      <label>
                        {draft.discountType === 'percent' ? 'Desconto (%)' : 'Desconto (R$)'}
                        {draft.discountType === 'percent' ? (
                          <input
                            type="number"
                            min="0"
                            max="100"
                            className="mgmt-input"
                            value={draft.discountValue ?? ''}
                            onChange={event =>
                              setDraft({ ...draft, discountValue: event.target.value === '' ? null : Number(event.target.value) })
                            }
                          />
                        ) : (
                          <MoneyInput
                            value={draft.discountValue}
                            onValue={value => setDraft({ ...draft, discountValue: value })}
                            placeholder="0"
                            ariaLabel="Valor do desconto"
                          />
                        )}
                      </label>
                    )}
                  </div>
                )}

                <div className="mgmt-form-grid">
                  <label>
                    Emissão
                    <input type="date" className="mgmt-input" value={draft.issueDate} onChange={event => setDraft({ ...draft, issueDate: event.target.value })} />
                  </label>
                  <label>
                    Vencimento
                    <input type="date" className="mgmt-input" value={draft.dueDate} onChange={event => setDraft({ ...draft, dueDate: event.target.value })} />
                  </label>
                </div>
                <div className="mgmt-form-grid mgmt-form-grid-3">
                  <label>
                    Forma de pagamento
                    <input
                      className="mgmt-input"
                      value={draft.paymentMethod}
                      onChange={event => setDraft({ ...draft, paymentMethod: event.target.value })}
                      list="mgmt-payment-methods"
                      maxLength={60}
                    />
                    <datalist id="mgmt-payment-methods">
                      {PAYMENT_METHODS.map(method => (
                        <option key={method} value={method} />
                      ))}
                    </datalist>
                  </label>
                  <label>
                    Status
                    <select className="mgmt-input" value={draft.status} onChange={event => setDraft({ ...draft, status: event.target.value })}>
                      <option value="pendente">Pendente</option>
                      <option value="pago">Pago</option>
                    </select>
                  </label>
                  <label>
                    Conta
                    <select className="mgmt-input" value={accountOf(draft)} onChange={event => setDraft({ ...draft, account: event.target.value })}>
                      <option value="PJ">PJ · estúdio</option>
                      <option value="PF">PF · pessoa física</option>
                    </select>
                  </label>
                </div>
                <label>
                  Observações (opcional)
                  <textarea
                    className="mgmt-input"
                    rows={2}
                    value={draft.notes}
                    onChange={event => setDraft({ ...draft, notes: event.target.value })}
                    maxLength={500}
                    placeholder="Parcela, chave Pix, combinado..."
                  />
                </label>

                <div className="mgmt-receipt-total">
                  <span>
                    Subtotal {formatMoney(receiptSubtotal(draft))}
                    {receiptDiscount(draft) > 0 ? ` · desconto −${formatMoney(receiptDiscount(draft))}` : ''}
                  </span>
                  <strong>Total {formatMoney(receiptTotal(draft))}</strong>
                </div>

                <label className="mgmt-check">
                  <input
                    type="checkbox"
                    checked={launchTx || Boolean(draft.transactionId)}
                    disabled={Boolean(draft.transactionId)}
                    onChange={event => setLaunchTx(event.target.checked)}
                  />
                  <span>
                    {draft.transactionId
                      ? 'Receita já lançada no financeiro (sincroniza ao salvar, sem duplicar)'
                      : 'Lançar receita no financeiro ao salvar'}
                  </span>
                </label>

                {formError && <div className="mgmt-form-error" role="alert">{formError}</div>}
                <div className="mgmt-form-actions">
                  <button type="button" className="ghost-button" onClick={() => setDraft(null)}>Cancelar</button>
                  <motion.button type="submit" className="primary-button" whileTap={{ scale: 0.98 }}>
                    Salvar recibo
                  </motion.button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

/* ================= 5 · ASSINATURAS ================= */

function SubscriptionsTab({ subscriptions, onChangeSubscriptions, toast }) {
  const [draft, setDraft] = useState(null)
  const [formError, setFormError] = useState('')
  const monthlyTotal = subscriptionsMonthlyTotal(subscriptions)
  const sorted = useMemo(
    () =>
      [...subscriptions].sort((a, b) => {
        const dueA = nextSubscriptionDue(a) || '9999-12-31'
        const dueB = nextSubscriptionDue(b) || '9999-12-31'
        return dueA.localeCompare(dueB)
      }),
    [subscriptions],
  )

  function saveSubscription(event) {
    event.preventDefault()
    const name = draft.name.trim()
    const amount = Number(draft.amount)
    if (!name) return setFormError('Dá um nome pra assinatura (ex.: Figma, Adobe, ChatGPT).')
    if (!amount || amount <= 0) return setFormError('Valor precisa ser maior que zero.')
    const saved = {
      ...draft,
      name,
      amount,
      dueDay: Math.min(31, Math.max(1, Number(draft.dueDay) || 1)),
      notes: draft.notes.trim(),
      updatedAt: new Date().toISOString(),
    }
    const exists = subscriptions.some(item => item.id === saved.id)
    onChangeSubscriptions(
      exists ? subscriptions.map(item => (item.id === saved.id ? saved : item)) : [saved, ...subscriptions],
    )
    toast(exists ? 'Assinatura atualizada.' : `Assinatura "${name}" cadastrada.`)
    setDraft(null)
  }

  function toggleActive(subscription) {
    onChangeSubscriptions(
      subscriptions.map(item =>
        item.id === subscription.id
          ? { ...item, active: item.active === false, updatedAt: new Date().toISOString() }
          : item,
      ),
    )
    toast(subscription.active === false ? `"${subscription.name}" reativada.` : `"${subscription.name}" pausada — fora dos totais e da previsão.`)
  }

  function deleteSubscription(subscription) {
    if (!window.confirm(`Excluir a assinatura "${subscription.name}"?`)) return
    onChangeSubscriptions(subscriptions.filter(item => item.id !== subscription.id))
    toast('Assinatura excluída.')
  }

  return (
    <>
      <motion.section className="mgmt-panel" variants={riseItem} aria-label="Assinaturas e ferramentas">
        <div className="mgmt-panel-head">
          <div className="panel-title">ASSINATURAS / FERRAMENTAS</div>
          <motion.button
            type="button"
            className="primary-button"
            whileTap={{ scale: 0.98 }}
            onClick={() => {
              setDraft(newSubscription())
              setFormError('')
            }}
          >
            <span>+</span> Nova assinatura
          </motion.button>
        </div>
        <div className="mgmt-sub-summary">
          <div>
            <span>CUSTO MENSAL EQUIVALENTE</span>
            <strong>{<MoneyCountUp value={monthlyTotal} format={formatMoney} />}</strong>
          </div>
          <div>
            <span>POR ANO</span>
            <strong>{formatMoney(monthlyTotal * 12)}</strong>
          </div>
          <div>
            <span>ATIVAS</span>
            <strong>{subscriptions.filter(sub => sub.active !== false).length}</strong>
          </div>
        </div>
        <p className="mgmt-note">
          Anual/trimestral entram no custo mensal pelo equivalente (÷12, ÷3). Na previsão de
          caixa, cada uma cai no mês da renovação — desliga "entra na previsão" se ela já é
          despesa recorrente no Financeiro, pra não contar duas vezes.
        </p>
        {sorted.length === 0 ? (
          <p className="mgmt-note">Nenhuma assinatura cadastrada. Figma, Adobe, hospedagem, IA — cadastra e enxerga o custo fixo real.</p>
        ) : (
          <ul className="mgmt-row-list">
            {sorted.map(subscription => {
              const due = nextSubscriptionDue(subscription)
              const cycleLabel = SUBSCRIPTION_CYCLES.find(cycle => cycle.id === subscription.cycle)?.label || 'Mensal'
              return (
                <li key={subscription.id} className={subscription.active === false ? 'is-inactive' : ''}>
                  <div className="mgmt-row-main">
                    <strong>{subscription.name}</strong>
                    <small>
                      {cycleLabel.toLowerCase()} · dia {subscription.dueDay}
                      {due ? ` · próxima ${formatDay(due)}` : ' · pausada'}
                      {subscription.cycle !== 'mensal'
                        ? ` · ≈ ${formatMoney(subscriptionMonthlyEquivalent(subscription))}/mês`
                        : ''}
                      {subscription.inForecast === false ? ' · fora da previsão' : ''}
                      {subscription.notes ? ` · ${subscription.notes}` : ''}
                    </small>
                  </div>
                  <AccountChip account={accountOf(subscription)} />
                  <strong className="mgmt-amount">{formatMoney(subscription.amount)}</strong>
                  <div className="mgmt-row-actions">
                    <button type="button" className="mgmt-action" onClick={() => toggleActive(subscription)}>
                      {subscription.active === false ? 'Reativar' : 'Pausar'}
                    </button>
                    <button
                      type="button"
                      className="mgmt-action"
                      onClick={() => {
                        setDraft(JSON.parse(JSON.stringify(subscription)))
                        setFormError('')
                      }}
                    >
                      Editar
                    </button>
                    <button type="button" className="mgmt-action is-danger" onClick={() => deleteSubscription(subscription)}>
                      Excluir
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </motion.section>

      <AnimatePresence>
        {draft && (
          <motion.div className="mgmt-modal-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDraft(null)}>
            <motion.div
              className="mgmt-modal"
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 340, damping: 32 }}
              onClick={event => event.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label="Assinatura"
            >
              <form className="mgmt-form" onSubmit={saveSubscription}>
                <div className="eyebrow">ASSINATURA / FERRAMENTA</div>
                <h2>{draft.name || 'Nova assinatura'}</h2>
                <label>
                  Nome
                  <input
                    className="mgmt-input"
                    value={draft.name}
                    onChange={event => setDraft({ ...draft, name: event.target.value })}
                    placeholder="Ex.: Figma, Adobe, ChatGPT Plus..."
                    maxLength={60}
                  />
                </label>
                <div className="mgmt-form-grid">
                  <label>
                    Valor (R$)
                    <MoneyInput
                      value={draft.amount}
                      onValue={value => setDraft({ ...draft, amount: value })}
                      placeholder="49,90"
                      ariaLabel="Valor da assinatura"
                    />
                  </label>
                  <label>
                    Ciclo
                    <select className="mgmt-input" value={draft.cycle} onChange={event => setDraft({ ...draft, cycle: event.target.value })}>
                      {SUBSCRIPTION_CYCLES.map(cycle => (
                        <option key={cycle.id} value={cycle.id}>{cycle.label}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="mgmt-form-grid">
                  <label>
                    Dia do vencimento
                    <input
                      type="number"
                      min="1"
                      max="31"
                      className="mgmt-input"
                      value={draft.dueDay}
                      onChange={event => setDraft({ ...draft, dueDay: Number(event.target.value) || 1 })}
                    />
                  </label>
                  <label>
                    Próxima renovação (ancora trimestral/anual)
                    <input
                      type="date"
                      className="mgmt-input"
                      value={draft.renewalDate || ''}
                      onChange={event => setDraft({ ...draft, renewalDate: event.target.value })}
                    />
                  </label>
                </div>
                <label>
                  Conta
                  <select className="mgmt-input" value={accountOf(draft)} onChange={event => setDraft({ ...draft, account: event.target.value })}>
                    <option value="PJ">PJ · estúdio</option>
                    <option value="PF">PF · pessoa física</option>
                  </select>
                </label>
                <label className="mgmt-check">
                  <input
                    type="checkbox"
                    checked={draft.inForecast !== false}
                    onChange={event => setDraft({ ...draft, inForecast: event.target.checked })}
                  />
                  <span>Entra na previsão de caixa (desliga se já é despesa recorrente no Financeiro)</span>
                </label>
                <label>
                  Observação (opcional)
                  <input
                    className="mgmt-input"
                    value={draft.notes}
                    onChange={event => setDraft({ ...draft, notes: event.target.value })}
                    maxLength={120}
                    placeholder="Plano, cartão final 1234..."
                  />
                </label>
                {formError && <div className="mgmt-form-error" role="alert">{formError}</div>}
                <div className="mgmt-form-actions">
                  <button type="button" className="ghost-button" onClick={() => setDraft(null)}>Cancelar</button>
                  <motion.button type="submit" className="primary-button" whileTap={{ scale: 0.98 }}>
                    Salvar assinatura
                  </motion.button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

/* ================= 7 + 8 · TICKET E RANKING ================= */

function ClientsTab({ transactions, clients, timelogs, hourlyRate }) {
  const tickets = useMemo(() => clientTickets(transactions, clients), [transactions, clients])
  const ranking = useMemo(
    () => clientProfitRanking(transactions, { clients, timelogs, hourlyRate }),
    [transactions, clients, timelogs, hourlyRate],
  )
  const maxProfit = Math.max(1, ...ranking.map(client => Math.abs(client.profit)))
  const maxTicket = Math.max(1, ...tickets.map(client => client.ticket || 0))

  return (
    <>
      <motion.section className="mgmt-panel" variants={riseItem} aria-label="Ranking de cliente mais lucrativo">
        <div className="panel-title">CLIENTE MAIS LUCRATIVO</div>
        <p className="mgmt-note">
          Lucro = recebido − despesas pagas vinculadas ao cliente − horas registradas ×
          custo/hora{hourlyRate > 0 ? ` (${formatMoney(hourlyRate)}/h)` : ' (define o custo/hora na aba Horas)'}.
          Despesa sem cliente não é rateada.
        </p>
        {ranking.length === 0 ? (
          <p className="mgmt-note">Sem receitas com cliente ainda — lança no Financeiro vinculando o cliente pra ranking nascer.</p>
        ) : (
          <ul className="mgmt-rank-list">
            {ranking.map((client, index) => (
              <li key={client.key}>
                <div className="mgmt-rank-head">
                  <strong>
                    <span className="mgmt-rank-pos">{index + 1}º</span> {client.name}
                  </strong>
                  <span className={client.profit >= 0 ? 'mgmt-in' : 'mgmt-out'}>
                    {formatMoney(client.profit)}
                    {client.margin !== null ? ` · ${client.margin.toFixed(0)}% margem` : ''}
                  </span>
                </div>
                <ProgressBar
                  percent={(Math.abs(client.profit) / maxProfit) * 100}
                  tone={client.profit >= 0 ? '' : 'is-negative'}
                />
                <small className="mgmt-note">
                  recebido {formatMoney(client.received)} ({client.receivedCount}x)
                  {client.receivable > 0 ? ` · a receber ${formatMoney(client.receivable)}` : ''}
                  {client.paidDirect > 0 ? ` · despesas ${formatMoney(client.paidDirect)}` : ''}
                  {client.minutes > 0
                    ? ` · ${formatDuration(client.minutes)} (${formatMoney(client.timeCost)} de tempo)`
                    : ' · sem horas registradas'}
                </small>
              </li>
            ))}
          </ul>
        )}
      </motion.section>

      <motion.section className="mgmt-panel" variants={riseItem} aria-label="Ticket médio por cliente">
        <div className="panel-title">TICKET MÉDIO POR CLIENTE</div>
        <p className="mgmt-note">Recebido ÷ nº de receitas baixadas daquele cliente (histórico todo).</p>
        {tickets.length === 0 ? (
          <p className="mgmt-note">Nenhuma receita com cliente ainda.</p>
        ) : (
          <ul className="mgmt-rank-list">
            {tickets.map(client => (
              <li key={client.key}>
                <div className="mgmt-rank-head">
                  <strong>{client.name}</strong>
                  <span>{client.ticket === null ? '—' : formatMoney(client.ticket)}</span>
                </div>
                <ProgressBar percent={((client.ticket || 0) / maxTicket) * 100} />
                <small className="mgmt-note">
                  {formatMoney(client.received)} em {client.receivedCount} receita(s)
                  {client.receivable > 0 ? ` · a receber ${formatMoney(client.receivable)}` : ''}
                </small>
              </li>
            ))}
          </ul>
        )}
      </motion.section>
    </>
  )
}
