import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import './Finance.css'
import { hoverLift, riseItem, spotlightMove, springSnappy, staggerContainer, tapPress, useFeedback } from './anim'
import { MoneyCountUp } from './feedback'
import { formatMoney } from './leads'
import { moneyInputValue, parseMoneyInput } from './proposals'
import {
  CATEGORY_SUGGESTIONS,
  FINANCE_VIEWS,
  PAYMENT_METHODS,
  applyTxStatus,
  categoryTotals,
  clientTotals,
  comparePeriods,
  effectiveTxStatus,
  financeSuggestions,
  isSeries,
  isSettled,
  materializeOccurrence,
  newTransaction,
  nextOccurrence,
  occurrenceKeyOf,
  periodLabel,
  periodRange,
  projectedOccurrences,
  settledStatus,
  shiftAnchor,
  skipOccurrence,
  sortTransactions,
  statusLabelFor,
  subPeriodBuckets,
  todayKey,
} from './finance'

export function TransactionStatusChip({ transaction }) {
  const status = transaction.projected ? 'projetado' : effectiveTxStatus(transaction)
  return (
    <span className={`tx-chip is-${status}`}>
      {transaction.projected ? 'Projetado' : statusLabelFor(transaction)}
    </span>
  )
}

/* Campo de dinheiro pt-BR (mesmo padrão das propostas). */
function MoneyInput({ value, onValue, placeholder, ariaLabel }) {
  const [text, setText] = useState(() => moneyInputValue(value))
  const [focused, setFocused] = useState(false)
  const shown = focused ? text : moneyInputValue(value)
  return (
    <input
      className="tx-money-input"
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
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function changeLabel(change, { invert = false } = {}) {
  if (change === null || change === undefined) return 'novo no período'
  if (change === 0) return 'igual ao anterior'
  const arrow = change > 0 ? '▲' : '▼'
  const good = invert ? change < 0 : change > 0
  return { text: `${arrow} ${Math.abs(change).toFixed(0)}% vs anterior`, good }
}

function ChangeNote({ change, invert }) {
  const label = changeLabel(change, { invert })
  if (typeof label === 'string') return <small>{label}</small>
  return <small className={label.good ? 'tx-change-good' : 'tx-change-bad'}>{label.text}</small>
}

/* Gráfico de barras recebido (lima) × pago (coral), só realizado. */
function BarsChart({ buckets, view }) {
  const max = Math.max(1, ...buckets.map(bucket => Math.max(bucket.received, bucket.paid)))
  const dense = buckets.length > 14
  return (
    <div className="tx-chart" role="img" aria-label="Gráfico de barras: recebido e pago por sub-período">
      <div className={`tx-bars ${dense ? 'is-dense' : ''}`}>
        {buckets.map(bucket => (
          <div
            className="tx-bar-col"
            key={bucket.key}
            title={`${bucket.label}: recebido ${formatMoney(bucket.received)} · pago ${formatMoney(bucket.paid)}`}
          >
            <div className="tx-bar-pair">
              <motion.span
                className="tx-bar is-received"
                initial={{ height: 0 }}
                animate={{ height: `${Math.max(bucket.received ? 4 : 0, (bucket.received / max) * 100)}%` }}
                transition={{ ...springSnappy, delay: 0.02 }}
              />
              <motion.span
                className="tx-bar is-paid"
                initial={{ height: 0 }}
                animate={{ height: `${Math.max(bucket.paid ? 4 : 0, (bucket.paid / max) * 100)}%` }}
                transition={{ ...springSnappy, delay: 0.05 }}
              />
            </div>
            <span className="tx-bar-label">
              {dense && Number(bucket.label) % 5 !== 1 && bucket.label !== '31' ? '' : bucket.label}
            </span>
          </div>
        ))}
      </div>
      <div className="tx-chart-legend">
        <span><i className="is-received" /> Recebido</span>
        <span><i className="is-paid" /> Pago</span>
        <span className="tx-chart-note">
          {view === 'ano' ? 'por mês' : view === 'mes' ? 'por dia do mês' : view === 'semana' ? 'por dia da semana' : 'no dia'} · só realizado
        </span>
      </div>
    </div>
  )
}

/* Ranking horizontal (categoria / cliente): barra proporcional ao maior. */
function RankingChart({ title, groups, emptyText }) {
  const max = Math.max(
    1,
    ...groups.map(group => Math.max(group.received + group.receivable, group.paid + group.payable)),
  )
  return (
    <div className="tx-panel">
      <div className="panel-title">{title}</div>
      {groups.length === 0 ? (
        <p className="tx-panel-empty">{emptyText}</p>
      ) : (
        <ul className="tx-ranking">
          {groups.slice(0, 8).map(group => (
            <li key={group.label}>
              <div className="tx-ranking-head">
                <strong>{group.label}</strong>
                <span>
                  {group.received > 0 && <em className="is-received">+{formatMoney(group.received)}</em>}
                  {group.receivable > 0 && <em className="is-pending"> a receber {formatMoney(group.receivable)}</em>}
                  {group.paid > 0 && <em className="is-paid"> −{formatMoney(group.paid)}</em>}
                  {group.payable > 0 && <em className="is-pending"> a pagar {formatMoney(group.payable)}</em>}
                </span>
              </div>
              <div className="tx-ranking-track" aria-hidden="true">
                {[
                  ['is-received', group.received],
                  ['is-receivable', group.receivable],
                  ['is-paid', group.paid],
                  ['is-payable', group.payable],
                ].map(([cls, val], i) => (
                  <motion.span
                    key={cls}
                    className={`tx-ranking-bar ${cls}`}
                    initial={{ width: 0 }}
                    animate={{ width: `${(val / max) * 100}%` }}
                    transition={{ ...springSnappy, delay: i * 0.04 }}
                  />
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Finance({
  transactions,
  clients,
  leads,
  proposals,
  onChangeTransactions,
  onDismissSuggestion,
  seed,
  onConsumeSeed,
  focusItem,
}) {
  const { toast, confetti } = useFeedback()
  const [view, setView] = useState('mes')
  const [anchor, setAnchor] = useState(() => todayKey())
  const [search, setSearch] = useState('')
  const [kindFilter, setKindFilter] = useState('todas')
  const [statusFilter, setStatusFilter] = useState('todos')
  const [categoryFilter, setCategoryFilter] = useState('todas')
  const [clientFilter, setClientFilter] = useState('todos')
  const [accountFilter, setAccountFilter] = useState('todas') // PF/PJ (v20); antiga sem tag = PJ
  const [modalOpen, setModalOpen] = useState(false)
  const [draft, setDraft] = useState(null)
  const [formError, setFormError] = useState('')

  const range = periodRange(view, anchor)
  const { current: totals, change } = comparePeriods(transactions, view, anchor)
  const buckets = useMemo(() => subPeriodBuckets(transactions, view, anchor), [transactions, view, anchor])
  const byCategory = useMemo(() => categoryTotals(transactions, range), [transactions, range.start, range.end]) // eslint-disable-line react-hooks/exhaustive-deps
  const byClient = useMemo(() => clientTotals(transactions, range), [transactions, range.start, range.end]) // eslint-disable-line react-hooks/exhaustive-deps
  const suggestions = useMemo(
    () => financeSuggestions({ proposals, leads, transactions }),
    [proposals, leads, transactions],
  )
  const seriesList = useMemo(() => transactions.filter(isSeries), [transactions])

  const categories = useMemo(() => {
    const found = new Set(transactions.map(tx => tx.category).filter(Boolean))
    return [...found].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [transactions])

  /* Lista do período: lançamentos reais + projeções do período,
     misturados por data (projeção tracejada, rotulada). Filtros valem
     pros dois; série (molde) não aparece aqui — mora em Recorrências. */
  const visible = useMemo(() => {
    const real = transactions.filter(
      tx => !isSeries(tx) && tx.date >= range.start && tx.date <= range.end,
    )
    // Projeção herda a conta (PF/PJ) da série — finance.js não carrega account.
    const seriesAccount = new Map(transactions.filter(isSeries).map(tx => [tx.id, tx.account === 'PF' ? 'PF' : 'PJ']))
    const projected = projectedOccurrences(transactions, range).map(item => ({
      ...item,
      account: seriesAccount.get(item.seriesId) || 'PJ',
    }))
    const term = search.trim().toLowerCase()
    return sortTransactions([...real, ...projected]).filter(tx => {
      if (kindFilter !== 'todas' && tx.kind !== kindFilter) return false
      if (categoryFilter !== 'todas' && tx.category !== categoryFilter) return false
      if (clientFilter !== 'todos' && tx.clientId !== clientFilter) return false
      if (accountFilter !== 'todas' && (tx.account === 'PF' ? 'PF' : 'PJ') !== accountFilter) return false
      if (statusFilter !== 'todos') {
        const status = tx.projected ? 'projetado' : effectiveTxStatus(tx)
        if (statusFilter === 'pendente' && !['pendente', 'atrasado'].includes(status)) return false
        if (statusFilter === 'baixado' && !['recebido', 'pago'].includes(status)) return false
        if (statusFilter === 'atrasado' && status !== 'atrasado') return false
        if (statusFilter === 'projetado' && status !== 'projetado') return false
      }
      if (!term) return true
      return `${tx.description} ${tx.category} ${tx.counterpartyName} ${tx.notes} ${tx.paymentMethod} ${tx.account === 'PF' ? 'PF' : 'PJ'}`
        .toLowerCase()
        .includes(term)
    })
  }, [transactions, range.start, range.end, search, kindFilter, statusFilter, categoryFilter, clientFilter, accountFilter]) // eslint-disable-line react-hooks/exhaustive-deps

  function openNew(kind = 'receita', prefill = {}) {
    setDraft(
      {
        ...newTransaction({
          kind,
          category: kind === 'receita' ? 'Projeto' : 'Ferramentas',
          ...prefill,
        }),
        account: prefill.account === 'PF' ? 'PF' : 'PJ',
      },
    )
    setFormError('')
    setModalOpen(true)
  }

  function openEdit(transaction) {
    setDraft(JSON.parse(JSON.stringify(transaction)))
    setFormError('')
    setModalOpen(true)
  }

  // Sugestão vinda de Propostas/Leads (botão "Lançar receita" lá).
  const [handledSeedNonce, setHandledSeedNonce] = useState(null)
  if (seed?.draft && seed.nonce !== handledSeedNonce) {
    setHandledSeedNonce(seed.nonce)
    onConsumeSeed?.()
    openNew('receita', seed.draft)
  }

  // Busca global: abre o lançamento achado (ou a série) no editor.
  const [handledFocusNonce, setHandledFocusNonce] = useState(null)
  if (focusItem?.type === 'transaction' && focusItem.nonce !== handledFocusNonce) {
    setHandledFocusNonce(focusItem.nonce)
    const found = transactions.find(item => item.id === focusItem.id)
    if (found) {
      if (!isSeries(found) && found.date) {
        setView('mes')
        setAnchor(found.date)
      }
      openEdit(found)
    }
  }

  function updateDraft(field, value) {
    setDraft(previous => ({ ...previous, [field]: value }))
  }

  function saveTransaction(event) {
    event.preventDefault()
    if (!draft) return
    const description = draft.description.trim()
    const amount = Number(draft.amount)
    if (!description) return setFormError('Dá uma descrição pro lançamento (ex.: Mensalidade Bibip).')
    if (!amount || amount <= 0) return setFormError('Valor precisa ser maior que zero — ex.: 1.500,50.')
    if (!draft.date) return setFormError('Escolhe a data (vencimento ou recebimento/pagamento).')

    const client = clients.find(item => item.id === draft.clientId)
    const lead = leads.find(item => item.id === draft.leadId)
    const isRecurring = Boolean(draft.recurrence)
    const base = {
      ...draft,
      account: draft.account === 'PF' ? 'PF' : 'PJ',
      description,
      amount,
      category: draft.category.trim(),
      counterpartyName: client?.name || lead?.name || draft.counterpartyName || '',
      paymentMethod: draft.paymentMethod.trim(),
      notes: draft.notes.trim(),
      updatedAt: new Date().toISOString(),
    }

    // Sem duplicar: uma receita por proposta aprovada.
    if (
      base.proposalId &&
      transactions.some(tx => tx.proposalId === base.proposalId && tx.id !== base.id)
    ) {
      return setFormError('Essa proposta já tem receita lançada — não dupliquei. Edita a que já existe na lista.')
    }

    const exists = transactions.some(tx => tx.id === base.id)
    if (isRecurring) {
      const dayOfMonth = Math.min(31, Math.max(1, Number(draft.recurrence.dayOfMonth) || Number(draft.date.slice(8, 10)) || 1))
      const series = {
        ...base,
        // A série é o molde: status/data dela são o início da recorrência.
        status: 'pendente',
        settledAt: null,
        recurrence: {
          dayOfMonth,
          startDate: draft.date,
          endDate: draft.recurrence.endDate || null,
          skipped: draft.recurrence.skipped || [],
        },
      }
      let next = exists
        ? transactions.map(tx => (tx.id === series.id ? series : tx))
        : [series, ...transactions]
      // Criou já baixado: a 1ª ocorrência nasce materializada.
      if (!exists && isSettled(draft)) {
        const firstRange = { start: draft.date, end: shiftAnchor('mes', draft.date, 1) }
        const first = projectedOccurrences(next, firstRange).find(item => item.seriesId === series.id)
        if (first) {
          const { transaction } = materializeOccurrence(next, first, settledStatus(series.kind))
          next = [transaction, ...next]
        }
      }
      onChangeTransactions(next)
      toast(
        exists
          ? 'Recorrência atualizada — só as projeções futuras mudam.'
          : isSettled(draft)
            ? 'Recorrência criada e 1ª ocorrência já baixada. As próximas aparecem como projeção.'
            : 'Recorrência criada. As ocorrências aparecem como projeção — confirma quando cair.',
      )
    } else {
      const saved = {
        ...base,
        recurrence: null,
        settledAt: isSettled(base) ? base.settledAt || new Date().toISOString() : null,
      }
      onChangeTransactions(
        exists
          ? transactions.map(tx => (tx.id === saved.id ? saved : tx))
          : [saved, ...transactions],
      )
      toast(exists ? 'Lançamento atualizado.' : saved.kind === 'receita' ? 'Receita lançada.' : 'Despesa lançada.')
      if (!exists && saved.kind === 'receita' && saved.status === 'recebido') confetti()
    }
    setModalOpen(false)
    setDraft(null)
  }

  function toggleSettled(transaction) {
    const nextStatus = isSettled(transaction) ? 'pendente' : settledStatus(transaction.kind)
    onChangeTransactions(
      transactions.map(tx => (tx.id === transaction.id ? applyTxStatus(tx, nextStatus) : tx)),
    )
    toast(
      nextStatus === 'pendente'
        ? `"${transaction.description}" voltou pra pendente.`
        : transaction.kind === 'receita'
          ? `Recebido ✓ ${formatMoney(transaction.amount)} de ${transaction.counterpartyName || transaction.description}.`
          : `Pago ✓ ${formatMoney(transaction.amount)} — ${transaction.description}.`,
    )
    if (nextStatus === 'recebido') confetti()
  }

  function confirmProjection(projection, status) {
    const materialized = materializeOccurrence(transactions, projection, status)
    const transaction = { ...materialized.transaction, account: projection.account === 'PF' ? 'PF' : 'PJ' }
    const created = materialized.created
    if (!created) {
      toast('Essa ocorrência já estava lançada — não dupliquei.')
      return
    }
    onChangeTransactions([transaction, ...transactions])
    toast(
      status === 'pendente'
        ? `Ocorrência de ${formatDay(projection.date)} confirmada como ${projection.kind === 'receita' ? 'a receber' : 'a pagar'}.`
        : `${projection.kind === 'receita' ? 'Recebido' : 'Pago'} ✓ ${formatMoney(projection.amount)} — ${projection.description}.`,
    )
    if (status === 'recebido') confetti()
  }

  function skipProjection(projection) {
    onChangeTransactions(
      transactions.map(tx =>
        tx.id === projection.seriesId ? skipOccurrence(tx, projection.occurrenceKey) : tx,
      ),
    )
    toast(`Mês pulado: ${projection.description} não projeta em ${formatDay(projection.date).slice(3)}.`)
  }

  function deleteTransaction(transaction) {
    const isOccurrence = Boolean(transaction.seriesId && transaction.occurrenceKey)
    const message = isSeries(transaction)
      ? `Excluir a recorrência "${transaction.description}"? As projeções futuras somem; ocorrências já confirmadas continuam na lista.`
      : isOccurrence
        ? `Excluir esta ocorrência de "${transaction.description}"? Ela não volta como projeção (o mês fica pulado na série).`
        : `Excluir "${transaction.description}" (${formatMoney(transaction.amount)})? Essa ação não tem volta.`
    if (!window.confirm(message)) return
    let next = transactions.filter(tx => tx.id !== transaction.id)
    if (isOccurrence) {
      next = next.map(tx =>
        tx.id === transaction.seriesId ? skipOccurrence(tx, transaction.occurrenceKey) : tx,
      )
    }
    onChangeTransactions(next)
    toast('Lançamento excluído.')
  }

  function toggleSeriesEnd(series) {
    const ended = series.recurrence.endDate && series.recurrence.endDate < todayKey()
    onChangeTransactions(
      transactions.map(tx =>
        tx.id === series.id
          ? {
              ...tx,
              recurrence: {
                ...tx.recurrence,
                endDate: ended ? null : shiftAnchor('dia', todayKey(), -1),
              },
              updatedAt: new Date().toISOString(),
            }
          : tx,
      ),
    )
    toast(
      ended
        ? `Recorrência "${series.description}" reativada.`
        : `Recorrência "${series.description}" encerrada — projeções futuras param, o já lançado fica.`,
    )
  }

  function launchSuggestion(suggestion) {
    openNew('receita', {
      description: suggestion.description,
      amount: suggestion.amount,
      date: suggestion.date,
      category: 'Projeto',
      clientId: suggestion.clientId,
      leadId: suggestion.leadId,
      proposalId: suggestion.type === 'proposal' ? suggestion.id : '',
      counterpartyName: suggestion.counterpartyName,
      notes:
        suggestion.type === 'proposal'
          ? `Proposta aprovada${suggestion.sourceDate ? ` em ${formatDay(suggestion.sourceDate)}` : ''}.`
          : `Lead fechado${suggestion.sourceDate ? ` em ${formatDay(suggestion.sourceDate)}` : ''}.`,
    })
  }

  const draftIsSeries = draft ? isSeries(draft) : false
  const draftIsOccurrence = Boolean(draft?.seriesId && draft?.occurrenceKey)

  return (
    <motion.div className="finance-page" variants={staggerContainer} initial="hidden" animate="show">
      <motion.div className="finance-heading" variants={riseItem}>
        <div>
          <div className="eyebrow">FINANCEIRO · CAIXA DO ESTÚDIO</div>
          <h1>Financeiro.</h1>
          <p>
            O que entrou, o que saiu e o que ainda vai cair. Lucro é só dinheiro baixado —
            pendente mora no a receber/a pagar, projeção de recorrência fica separada.
          </p>
        </div>
        <div className="finance-heading-actions">
          <motion.button type="button" className="ghost-button" onClick={() => openNew('despesa')} whileTap={{ scale: 0.98 }}>
            − Nova despesa
          </motion.button>
          <motion.button type="button" className="primary-button" onClick={() => openNew('receita')} whileTap={{ scale: 0.98 }}>
            <span>+</span> Nova receita
          </motion.button>
        </div>
      </motion.div>

      {suggestions.length > 0 && (
        <motion.section className="tx-suggestions" variants={riseItem} aria-label="Sugestões de lançamento">
          <div className="eyebrow">DINHEIRO NA MESA</div>
          {suggestions.map(suggestion => (
            <div className="tx-suggestion" key={`${suggestion.type}-${suggestion.id}`}>
              <span>
                {suggestion.type === 'proposal' ? 'Proposta aprovada' : 'Lead fechado'}:{' '}
                <strong>{suggestion.counterpartyName || suggestion.description}</strong>
                {suggestion.amount ? <> · {formatMoney(suggestion.amount)}</> : null}
                {suggestion.sourceDate ? <> · {formatDay(suggestion.sourceDate)}</> : null}
                {' '}— lançar a receita?
              </span>
              <div className="tx-suggestion-actions">
                <button type="button" className="tx-action is-primary" onClick={() => launchSuggestion(suggestion)}>
                  Lançar receita
                </button>
                <button
                  type="button"
                  className="tx-action"
                  onClick={() => onDismissSuggestion(suggestion.type, suggestion.id)}
                >
                  Agora não
                </button>
              </div>
            </div>
          ))}
        </motion.section>
      )}

      <motion.section className="tx-period" variants={riseItem}>
        <div className="tx-view-tabs" role="group" aria-label="Visão do período">
          {FINANCE_VIEWS.map(item => (
            <motion.button
              key={item.id}
              type="button"
              whileTap={tapPress}
              className={view === item.id ? 'active' : ''}
              aria-pressed={view === item.id}
              onClick={() => setView(item.id)}
            >
              {item.label}
            </motion.button>
          ))}
        </div>
        <div className="tx-period-nav">
          <button type="button" aria-label="Período anterior" onClick={() => setAnchor(shiftAnchor(view, anchor, -1))}>
            ←
          </button>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.strong
              key={`${view}-${anchor}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              {periodLabel(view, anchor)}
            </motion.strong>
          </AnimatePresence>
          <button type="button" aria-label="Próximo período" onClick={() => setAnchor(shiftAnchor(view, anchor, 1))}>
            →
          </button>
          <button type="button" className="tx-today" onClick={() => setAnchor(todayKey())}>
            Hoje
          </button>
        </div>
      </motion.section>

      <motion.section className="tx-overview" variants={staggerContainer}>
        <motion.div className="tx-metric spotlight" variants={riseItem} onMouseMove={spotlightMove} whileHover={hoverLift}>
          <span>FATURAMENTO (RECEBIDO)</span>
          <strong className="is-received">{<MoneyCountUp value={totals.received} format={formatMoney} />}</strong>
          <small>{totals.receivedCount} receita(s) baixada(s)</small>
          <ChangeNote change={change.received} />
        </motion.div>
        <motion.div className="tx-metric spotlight" variants={riseItem} onMouseMove={spotlightMove} whileHover={hoverLift}>
          <span>DESPESAS PAGAS</span>
          <strong className="is-paid">{<MoneyCountUp value={totals.paid} format={formatMoney} />}</strong>
          <small>{totals.paidCount} despesa(s) baixada(s)</small>
          <ChangeNote change={change.paid} invert />
        </motion.div>
        <motion.div className="tx-metric spotlight is-profit" variants={riseItem} onMouseMove={spotlightMove} whileHover={hoverLift}>
          <span>LUCRO REALIZADO</span>
          <strong className={totals.profit >= 0 ? 'is-received' : 'is-paid'}>{<MoneyCountUp value={totals.profit} format={formatMoney} />}</strong>
          <small>recebido − pago · pendente fora</small>
          <ChangeNote change={change.profit} />
        </motion.div>
        <motion.div className="tx-metric spotlight" variants={riseItem} onMouseMove={spotlightMove} whileHover={hoverLift}>
          <span>A RECEBER</span>
          <strong>{<MoneyCountUp value={totals.receivable} format={formatMoney} />}</strong>
          <small>
            {totals.receivableCount} pendente(s)
            {totals.overdueReceivable > 0 ? ` · ${formatMoney(totals.overdueReceivable)} atrasado` : ''}
          </small>
          <ChangeNote change={change.receivable} />
        </motion.div>
        <motion.div className="tx-metric spotlight" variants={riseItem} onMouseMove={spotlightMove} whileHover={hoverLift}>
          <span>A PAGAR</span>
          <strong>{<MoneyCountUp value={totals.payable} format={formatMoney} />}</strong>
          <small>
            {totals.payableCount} pendente(s)
            {totals.overduePayable > 0 ? ` · ${formatMoney(totals.overduePayable)} atrasado` : ''}
          </small>
          <ChangeNote change={change.payable} invert />
        </motion.div>
        <motion.div className="tx-metric spotlight" variants={riseItem} onMouseMove={spotlightMove} whileHover={hoverLift}>
          <span>TICKET MÉDIO</span>
          <strong>{totals.ticket === null ? '—' : <MoneyCountUp value={totals.ticket} format={formatMoney} />}</strong>
          <small>recebido ÷ receitas baixadas</small>
          <ChangeNote change={change.ticket} />
        </motion.div>
        <motion.div className="tx-metric is-projected" variants={riseItem}>
          <span>PROJEÇÃO RECORRENTE</span>
          <strong>{formatMoney(totals.projectedReceivable - totals.projectedPayable)}</strong>
          <small>
            +{formatMoney(totals.projectedReceivable)} a receber · −{formatMoney(totals.projectedPayable)} a pagar
            projetado(s), ainda não confirmado(s)
          </small>
          <small>se tudo cair: {formatMoney(totals.forecast)} de saldo no período</small>
        </motion.div>
      </motion.section>

      <motion.section className="tx-panel" variants={riseItem}>
        <div className="panel-title">FLUXO DO PERÍODO</div>
        <BarsChart buckets={buckets} view={view} />
      </motion.section>

      <motion.section className="tx-rankings" variants={riseItem}>
        <RankingChart title="POR CATEGORIA" groups={byCategory} emptyText="Nada lançado neste período ainda." />
        <RankingChart title="POR CLIENTE" groups={byClient} emptyText="Nenhuma receita/despesa com cliente neste período." />
      </motion.section>

      <motion.section className="tx-toolbar" variants={riseItem}>
        <input
          className="tx-search"
          placeholder="Buscar descrição, categoria, cliente..."
          value={search}
          onChange={event => setSearch(event.target.value)}
          aria-label="Buscar lançamentos"
        />
        <div className="tx-filters">
          <select value={kindFilter} onChange={event => setKindFilter(event.target.value)} aria-label="Filtrar por tipo">
            <option value="todas">Receitas e despesas</option>
            <option value="receita">Só receitas</option>
            <option value="despesa">Só despesas</option>
          </select>
          <select value={statusFilter} onChange={event => setStatusFilter(event.target.value)} aria-label="Filtrar por status">
            <option value="todos">Todos os status</option>
            <option value="baixado">Baixados (recebido/pago)</option>
            <option value="pendente">Pendentes (incl. atrasados)</option>
            <option value="atrasado">Só atrasados</option>
            <option value="projetado">Só projetados</option>
          </select>
          <select value={categoryFilter} onChange={event => setCategoryFilter(event.target.value)} aria-label="Filtrar por categoria">
            <option value="todas">Todas as categorias</option>
            {categories.map(category => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
          <select value={accountFilter} onChange={event => setAccountFilter(event.target.value)} aria-label="Filtrar por conta PF ou PJ">
            <option value="todas">PF + PJ</option>
            <option value="PJ">Só PJ (estúdio)</option>
            <option value="PF">Só PF (pessoa física)</option>
          </select>
          <select value={clientFilter} onChange={event => setClientFilter(event.target.value)} aria-label="Filtrar por cliente">
            <option value="todos">Todos os clientes</option>
            {clients.map(client => (
              <option key={client.id} value={client.id}>{client.name}</option>
            ))}
          </select>
        </div>
      </motion.section>

      <motion.section className="tx-list" variants={riseItem} aria-label="Lançamentos do período">
        {visible.length === 0 ? (
          <div className="tx-empty">
            <h3>Nada neste período.</h3>
            <p>
              Lança a primeira receita ou despesa — ou navega pra outro período. Recorrência
              (mensalidade, assinatura) projeta sozinha todo mês.
            </p>
            <button type="button" className="primary-button" onClick={() => openNew('receita')}>
              <span>+</span> Lançar receita
            </button>
          </div>
        ) : (
          <AnimatePresence initial={false}>
          {visible.map((tx, txIndex) => (
            <motion.article
              key={tx.id}
              layout
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ delay: Math.min(txIndex * 0.03, 0.3), type: 'spring', stiffness: 360, damping: 32 }}
              whileHover={{ x: 3 }}
              className={`tx-row ${tx.projected ? 'is-projected' : ''} ${effectiveTxStatus(tx) === 'atrasado' ? 'is-overdue' : ''}`}
            >
              <div className="tx-row-main">
                <strong>{tx.description}</strong>
                <small>
                  {formatDay(tx.date)}
                  {tx.category ? ` · ${tx.category}` : ''}
                  {tx.counterpartyName ? ` · ${tx.counterpartyName}` : ''}
                  {tx.paymentMethod ? ` · ${tx.paymentMethod}` : ''}
                  {tx.seriesId ? ' · recorrente' : ''}
                  {tx.proposalId ? ' · proposta aprovada' : ''}
                </small>
                {tx.notes && <small className="tx-row-notes">{tx.notes}</small>}
              </div>
              <span className={`tx-account-chip ${tx.account === 'PF' ? 'is-pf' : 'is-pj'}`}>
                {tx.account === 'PF' ? 'PF' : 'PJ'}
              </span>
              <TransactionStatusChip transaction={tx} />
              <strong className={`tx-amount ${tx.kind === 'receita' ? 'is-received' : 'is-paid'}`}>
                {tx.kind === 'receita' ? '+' : '−'}{formatMoney(tx.amount)}
              </strong>
              <div className="tx-row-actions">
                {tx.projected ? (
                  <>
                    <button
                      type="button"
                      className="tx-action is-primary"
                      onClick={() => confirmProjection(tx, settledStatus(tx.kind))}
                    >
                      {tx.kind === 'receita' ? 'Marcar recebido' : 'Marcar pago'}
                    </button>
                    <button type="button" className="tx-action" onClick={() => confirmProjection(tx, 'pendente')}>
                      Confirmar lançamento
                    </button>
                    <button type="button" className="tx-action" onClick={() => skipProjection(tx)}>
                      Pular este mês
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className="tx-action is-primary" onClick={() => toggleSettled(tx)}>
                      {isSettled(tx)
                        ? 'Voltar pra pendente'
                        : tx.kind === 'receita'
                          ? 'Marcar recebido'
                          : 'Marcar pago'}
                    </button>
                    <button type="button" className="tx-action" onClick={() => openEdit(tx)}>
                      Editar
                    </button>
                    <button type="button" className="tx-action is-danger" onClick={() => deleteTransaction(tx)}>
                      Excluir
                    </button>
                  </>
                )}
              </div>
            </motion.article>
          ))}
          </AnimatePresence>
        )}
      </motion.section>

      {seriesList.length > 0 && (
        <motion.section className="tx-panel" variants={riseItem} aria-label="Recorrências">
          <div className="panel-title">RECORRÊNCIAS MENSAIS</div>
          <p className="tx-panel-note">
            A série projeta todo mês; confirmar ou baixar materializa a ocorrência daquele mês
            (sem duplicar). Editar a série só muda projeções futuras.
          </p>
          <ul className="tx-series-list">
            {seriesList.map(series => {
              const next = nextOccurrence(transactions, series)
              const ended = series.recurrence.endDate && series.recurrence.endDate < todayKey()
              return (
                <li key={series.id} className={ended ? 'is-ended' : ''}>
                  <div className="tx-row-main">
                    <strong>{series.description}</strong>
                    <small>
                      {series.kind === 'receita' ? '+' : '−'}{formatMoney(series.amount)} · todo dia{' '}
                      {series.recurrence.dayOfMonth}
                      {series.counterpartyName ? ` · ${series.counterpartyName}` : ''}
                      {ended
                        ? ' · encerrada'
                        : next
                          ? ` · próxima projeção ${formatDay(next.date)}`
                          : ' · sem projeção futura'}
                    </small>
                  </div>
                  <div className="tx-row-actions">
                    <button type="button" className="tx-action" onClick={() => openEdit(series)}>
                      Editar série
                    </button>
                    <button type="button" className="tx-action" onClick={() => toggleSeriesEnd(series)}>
                      {ended ? 'Reativar' : 'Encerrar'}
                    </button>
                    <button type="button" className="tx-action is-danger" onClick={() => deleteTransaction(series)}>
                      Excluir
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </motion.section>
      )}

      <AnimatePresence>
        {modalOpen && draft && (
          <motion.div
            className="tx-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setModalOpen(false)}
          >
            <motion.div
              className="tx-modal"
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 340, damping: 32 }}
              onClick={event => event.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label={draftIsSeries ? 'Editar recorrência' : 'Lançamento financeiro'}
            >
              <form className="tx-form" onSubmit={saveTransaction}>
                <div className="eyebrow">
                  {draftIsSeries ? 'RECORRÊNCIA MENSAL' : draftIsOccurrence ? 'OCORRÊNCIA DE RECORRÊNCIA' : 'LANÇAMENTO'}
                </div>
                <h2>{draft.kind === 'receita' ? 'Receita' : 'Despesa'}</h2>

                <div className="tx-kind-tabs" role="group" aria-label="Tipo do lançamento">
                  {['receita', 'despesa'].map(kind => (
                    <button
                      key={kind}
                      type="button"
                      className={draft.kind === kind ? 'active' : ''}
                      aria-pressed={draft.kind === kind}
                      onClick={() =>
                        setDraft(previous => ({
                          ...previous,
                          kind,
                          status: isSettled(previous) ? settledStatus(kind) : previous.status,
                        }))
                      }
                    >
                      {kind === 'receita' ? 'Receita' : 'Despesa'}
                    </button>
                  ))}
                </div>

                <label>
                  Descrição
                  <input
                    value={draft.description}
                    onChange={event => updateDraft('description', event.target.value)}
                    placeholder={draft.kind === 'receita' ? 'Ex.: Mensalidade Bibip' : 'Ex.: Assinatura Figma'}
                    maxLength={120}
                  />
                </label>

                <div className="tx-form-grid">
                  <label>
                    Valor (R$)
                    <MoneyInput
                      value={draft.amount}
                      onValue={value => updateDraft('amount', value)}
                      placeholder="1.500,50"
                      ariaLabel="Valor em reais"
                    />
                  </label>
                  <label>
                    {draftIsSeries || draft.recurrence ? 'Começa em' : 'Data (vencimento / baixa)'}
                    <input
                      type="date"
                      value={draft.date}
                      onChange={event => updateDraft('date', event.target.value)}
                    />
                  </label>
                </div>

                <div className="tx-form-grid">
                  <label>
                    Categoria
                    <input
                      value={draft.category}
                      onChange={event => updateDraft('category', event.target.value)}
                      placeholder="Escolhe ou escreve a sua"
                      list="tx-categories"
                      maxLength={60}
                    />
                    <datalist id="tx-categories">
                      {CATEGORY_SUGGESTIONS[draft.kind].map(category => (
                        <option key={category} value={category} />
                      ))}
                    </datalist>
                  </label>
                  <label>
                    Status
                    <select
                      value={isSettled(draft) ? settledStatus(draft.kind) : 'pendente'}
                      onChange={event => updateDraft('status', event.target.value)}
                    >
                      <option value="pendente">
                        {draft.kind === 'receita' ? 'A receber (pendente)' : 'A pagar (pendente)'}
                      </option>
                      <option value={settledStatus(draft.kind)}>
                        {draft.kind === 'receita' ? 'Recebido' : 'Pago'}
                      </option>
                    </select>
                  </label>
                </div>

                <div className="tx-form-grid">
                  <label>
                    Cliente (opcional)
                    <select value={draft.clientId} onChange={event => updateDraft('clientId', event.target.value)}>
                      <option value="">Sem cliente</option>
                      {clients.map(client => (
                        <option key={client.id} value={client.id}>{client.name}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Lead (opcional)
                    <select value={draft.leadId} onChange={event => updateDraft('leadId', event.target.value)}>
                      <option value="">Sem lead</option>
                      {leads.map(lead => (
                        <option key={lead.id} value={lead.id}>{lead.name} · {lead.stage}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="tx-form-grid">
                <label>
                  Conta
                  <select
                    value={draft.account === 'PF' ? 'PF' : 'PJ'}
                    onChange={event => updateDraft('account', event.target.value)}
                    aria-label="Conta PF ou PJ"
                  >
                    <option value="PJ">PJ · estúdio</option>
                    <option value="PF">PF · pessoa física</option>
                  </select>
                </label>
                <label>
                  Forma de pagamento (opcional)
                  <input
                    value={draft.paymentMethod}
                    onChange={event => updateDraft('paymentMethod', event.target.value)}
                    placeholder="Pix, cartão..."
                    list="tx-payment-methods"
                    maxLength={60}
                  />
                  <datalist id="tx-payment-methods">
                    {PAYMENT_METHODS.map(method => (
                      <option key={method} value={method} />
                    ))}
                  </datalist>
                </label>
                </div>

                {!draftIsOccurrence && (
                  <div className="tx-recurrence">
                    <label className="tx-recurrence-toggle">
                      <input
                        type="checkbox"
                        checked={Boolean(draft.recurrence)}
                        onChange={event =>
                          updateDraft(
                            'recurrence',
                            event.target.checked
                              ? {
                                  dayOfMonth: Number(draft.date.slice(8, 10)) || 1,
                                  startDate: draft.date,
                                  endDate: null,
                                  skipped: [],
                                }
                              : null,
                          )
                        }
                      />
                      <span>Repete todo mês (mensalidade, assinatura...)</span>
                    </label>
                    {draft.recurrence && (
                      <>
                        <div className="tx-form-grid">
                          <label>
                            Dia do mês
                            <input
                              type="number"
                              min="1"
                              max="31"
                              value={draft.recurrence.dayOfMonth}
                              onChange={event =>
                                updateDraft('recurrence', {
                                  ...draft.recurrence,
                                  dayOfMonth: Number(event.target.value) || 1,
                                })
                              }
                            />
                          </label>
                          <label>
                            Termina em (opcional)
                            <input
                              type="date"
                              value={draft.recurrence.endDate || ''}
                              onChange={event =>
                                updateDraft('recurrence', {
                                  ...draft.recurrence,
                                  endDate: event.target.value || null,
                                })
                              }
                            />
                          </label>
                        </div>
                        <p className="tx-form-hint">
                          As próximas ocorrências aparecem como <strong>projeção</strong> (fora do
                          lucro e do a receber/a pagar). Quando cair, marca recebido/pago na
                          projeção e ela vira lançamento de verdade — sem duplicar. Dia 31 em mês
                          curto cai no último dia.
                          {isSettled(draft) ? ' Como você marcou baixado, a 1ª ocorrência já nasce baixada.' : ''}
                        </p>
                      </>
                    )}
                  </div>
                )}
                {draftIsOccurrence && (
                  <p className="tx-form-hint">
                    Esta é a ocorrência de {occurrenceKeyOf(draft.date)} de uma recorrência. Editar
                    aqui muda só este mês — a série continua projetando os próximos.
                  </p>
                )}

                <label>
                  Observação (opcional)
                  <textarea
                    value={draft.notes}
                    onChange={event => updateDraft('notes', event.target.value)}
                    rows={2}
                    maxLength={500}
                    placeholder="Parcela 1 de 2, nota fiscal, combinado com o cliente..."
                  />
                </label>

                {formError && (
                  <div className="tx-form-error" role="alert">{formError}</div>
                )}

                <div className="tx-form-actions">
                  <button type="button" className="ghost-button" onClick={() => setModalOpen(false)}>
                    Cancelar
                  </button>
                  <motion.button type="submit" className="primary-button" whileTap={{ scale: 0.98 }}>
                    Salvar lançamento
                  </motion.button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

export default Finance
