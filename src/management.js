/* ------------------------------------------------------------------ */
/* Gestão (v20) — horas, metas, recibos, assinaturas, previsão de     */
/* caixa, ticket/ranking por cliente, CSV, vencimentos, PF/PJ e      */
/* reserva. Lógica pura, sem React (Management.jsx é a tela).         */
/*                                                                     */
/* Coleções novas (arrays jsonb + RLS, mesmo padrão das outras):      */
/*                                                                     */
/* receipts[] — nota/recibo simples ou completo:                      */
/*   id, seq (1, 2, 3...), number ('REC-0001'), mode: 'simples' |     */
/*   'completo', issuerName, issuerDoc, clientId, clientName,         */
/*   clientDoc, items: [{ id, description, qty, unitValue }],         */
/*   discountType: 'none' | 'fixed' | 'percent', discountValue,       */
/*   paymentMethod, issueDate, dueDate (AAAA-MM-DD),                  */
/*   status: 'pago' | 'pendente', account: 'PF' | 'PJ', notes,        */
/*   transactionId ('' = ainda não lançou receita no financeiro;      */
/*   preenchido = receita já existe, NUNCA duplicar),                  */
/*   createdAt, updatedAt.                                            */
/*                                                                     */
/* subscriptions[] — assinaturas/ferramentas:                         */
/*   id, name, amount, dueDay (1-31), cycle: 'mensal' | 'trimestral'  */
/*   | 'anual' | 'semanal', renewalDate (AAAA-MM-DD, próxima          */
/*   renovação conhecida — ancora trimestral/anual),                  */
/*   account: 'PF' | 'PJ', inForecast (entra na previsão de caixa;    */
/*   desligar se já é despesa recorrente no financeiro, pra não       */
/*   contar duas vezes), active, notes, createdAt, updatedAt.         */
/*                                                                     */
/* timelogs[] — horas por projeto:                                    */
/*   id, projectId, projectTitle (retrato), clientId, clientName      */
/*   (retrato), description, date (AAAA-MM-DD), minutes,              */
/*   startedAt (ISO; cronômetro rodando = startedAt sem endedAt —     */
/*   persiste no registro, sobrevive a fechar/recarregar o app),      */
/*   endedAt (ISO ou null), createdAt, updatedAt.                     */
/*   Registro manual: startedAt/endedAt null, minutes > 0.            */
/*                                                                     */
/* management[] — itens de configuração por kind:                     */
/*   { id, kind: 'goal', month: 'AAAA-MM', revenueTarget,             */
/*     postsTarget, leadsTarget, createdAt, updatedAt }               */
/*   { id, kind: 'reserve', target, saved, createdAt, updatedAt }     */
/*   { id, kind: 'settings', hourlyRate, issuerName, issuerDoc,       */
/*     createdAt, updatedAt }  (custo/hora + emissor padrão do        */
/*     recibo; um único item de cada kind, exceto goal por mês)       */
/*                                                                     */
/* PF/PJ: campo `account: 'PF' | 'PJ'` na transação (finance.js).    */
/* Transação antiga sem o campo = PJ (accountOf).                     */
/*                                                                     */
/* REGRAS DE TOTAL: as mesmas do financeiro — realizado é só baixado  */
/* (recebido/pago); pendente é a receber/a pagar; projeção de         */
/* recorrência é previsão rotulada, nunca caixa. Série (molde) não    */
/* entra em total nenhum.                                             */
/* ------------------------------------------------------------------ */

import {
  addDaysKey,
  effectiveTxStatus,
  isSeries,
  isSettled,
  lastDayOfMonth,
  parseKey,
  projectedOccurrences,
  toKey,
  todayKey,
} from './finance'

export const RECEIPTS_KEY = 'mb-carousel-receipts'
export const SUBSCRIPTIONS_KEY = 'mb-carousel-subscriptions'
export const TIMELOGS_KEY = 'mb-carousel-timelogs'
export const MANAGEMENT_KEY = 'mb-carousel-management'

export const ACCOUNTS = ['PJ', 'PF']
export const SUBSCRIPTION_CYCLES = [
  { id: 'mensal', label: 'Mensal' },
  { id: 'trimestral', label: 'Trimestral' },
  { id: 'anual', label: 'Anual' },
  { id: 'semanal', label: 'Semanal' },
]

function readArray(key) {
  try {
    if (typeof localStorage === 'undefined') return []
    const parsed = JSON.parse(localStorage.getItem(key))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function readReceipts() {
  return readArray(RECEIPTS_KEY)
}

export function readSubscriptions() {
  return readArray(SUBSCRIPTIONS_KEY)
}

export function readTimelogs() {
  return readArray(TIMELOGS_KEY)
}

export function readManagement() {
  return readArray(MANAGEMENT_KEY)
}

/* ---------- PF / PJ ---------- */

/* Antiga sem tag = PJ (o estúdio). Só 'PF' explícito é pessoa física. */
export function accountOf(transaction) {
  return transaction?.account === 'PF' ? 'PF' : 'PJ'
}

function emptyAccountTotals() {
  return {
    received: 0,
    receivedCount: 0,
    paid: 0,
    paidCount: 0,
    profit: 0,
    receivable: 0,
    payable: 0,
    count: 0,
  }
}

/* Totais PF × PJ (opcionalmente num período {start, end}). Série fora. */
export function accountTotals(transactions, range = null, today = todayKey()) {
  const totals = { PF: emptyAccountTotals(), PJ: emptyAccountTotals() }
  for (const tx of transactions || []) {
    if (isSeries(tx)) continue
    if (range && (!tx.date || tx.date < range.start || tx.date > range.end)) continue
    const bucket = totals[accountOf(tx)]
    const amount = Number(tx.amount) || 0
    bucket.count += 1
    if (tx.kind === 'receita' && isSettled(tx)) {
      bucket.received += amount
      bucket.receivedCount += 1
    } else if (tx.kind === 'despesa' && isSettled(tx)) {
      bucket.paid += amount
      bucket.paidCount += 1
    } else if (tx.kind === 'receita') {
      bucket.receivable += amount
    } else if (tx.kind === 'despesa') {
      bucket.payable += amount
    }
    void today
  }
  for (const account of ACCOUNTS) {
    totals[account].profit = totals[account].received - totals[account].paid
  }
  return totals
}

/* ---------- meses ---------- */

export function monthKeyOf(dateKey) {
  return String(dateKey || '').slice(0, 7) // AAAA-MM
}

export function currentMonthKey(now = new Date()) {
  return toKey(now).slice(0, 7)
}

export function monthRange(monthKey) {
  const [year, month] = String(monthKey || '').split('-').map(Number)
  if (!year || !month) return null
  return {
    start: toKey(new Date(year, month - 1, 1)),
    end: toKey(new Date(year, month - 1, lastDayOfMonth(year, month - 1))),
  }
}

export function monthLabel(monthKey) {
  const range = monthRange(monthKey)
  if (!range) return monthKey || '—'
  const label = parseKey(range.start).toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
  })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

function addMonths(monthKey, steps) {
  const [year, month] = monthKey.split('-').map(Number)
  const date = new Date(year, month - 1 + steps, 1)
  return toKey(date).slice(0, 7)
}

/* ---------- assinaturas ---------- */

/* Custo mensal equivalente (anual ÷ 12, trimestral ÷ 3, semanal × 52/12). */
export function subscriptionMonthlyEquivalent(subscription) {
  const amount = Number(subscription?.amount) || 0
  if (subscription?.cycle === 'anual') return amount / 12
  if (subscription?.cycle === 'trimestral') return amount / 3
  if (subscription?.cycle === 'semanal') return (amount * 52) / 12
  return amount
}

export function subscriptionsMonthlyTotal(subscriptions) {
  return (subscriptions || [])
    .filter(sub => sub.active !== false)
    .reduce((sum, sub) => sum + subscriptionMonthlyEquivalent(sub), 0)
}

function clampDay(year, monthIndex, day) {
  return Math.min(Math.max(1, Number(day) || 1), lastDayOfMonth(year, monthIndex))
}

/* A assinatura cai neste mês? Mensal/semanal: todo mês. Trimestral/
   anual: ancorado no mês da renewalDate (sem renewalDate, todo mês
   no trimestral vira aproximação — a tela pede a data). */
export function subscriptionFallsInMonth(subscription, monthKey) {
  if (subscription.active === false) return false
  const cycle = subscription.cycle || 'mensal'
  if (cycle === 'mensal' || cycle === 'semanal') return true
  const anchorMonth = monthKeyOf(subscription.renewalDate)
  if (!anchorMonth) return cycle === 'trimestral'
  const [ay, am] = anchorMonth.split('-').map(Number)
  const [y, m] = monthKey.split('-').map(Number)
  const diff = (y - ay) * 12 + (m - am)
  if (cycle === 'anual') return diff % 12 === 0
  return diff % 3 === 0 // trimestral
}

/* Valor da assinatura dentro de um mês (semanal ≈ por dias do mês). */
export function subscriptionAmountInMonth(subscription, monthKey) {
  if (!subscriptionFallsInMonth(subscription, monthKey)) return 0
  const amount = Number(subscription.amount) || 0
  if (subscription.cycle === 'semanal') {
    const range = monthRange(monthKey)
    const days = Number(range.end.slice(8, 10))
    return (amount * days) / 7
  }
  return amount
}

/* Próximo vencimento a partir de hoje (inclusive). */
export function nextSubscriptionDue(subscription, today = todayKey()) {
  if (subscription.active === false) return null
  const cycle = subscription.cycle || 'mensal'
  if (cycle === 'semanal') {
    // renewalDate ancora o dia da semana; sem ela, daqui a 7 dias.
    const anchor = parseKey(subscription.renewalDate)
    if (!anchor) return addDaysKey(today, 7)
    const todayDate = parseKey(today)
    const diff = (anchor.getDay() - todayDate.getDay() + 7) % 7
    return addDaysKey(today, diff)
  }
  let monthKey = monthKeyOf(today)
  for (let step = 0; step < 24; step += 1) {
    if (subscriptionFallsInMonth(subscription, monthKey)) {
      const [year, month] = monthKey.split('-').map(Number)
      const due = toKey(new Date(year, month - 1, clampDay(year, month - 1, subscription.dueDay)))
      if (due >= today) return due
    }
    monthKey = addMonths(monthKey, 1)
  }
  return null
}

export function newSubscription(seed = {}) {
  const now = new Date()
  return {
    id: crypto.randomUUID(),
    name: seed.name || '',
    amount: seed.amount ?? null,
    dueDay: seed.dueDay || 10,
    cycle: seed.cycle || 'mensal',
    renewalDate: seed.renewalDate || '',
    account: seed.account === 'PF' ? 'PF' : 'PJ',
    inForecast: seed.inForecast !== false,
    active: seed.active !== false,
    notes: seed.notes || '',
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  }
}

/* ---------- previsão de caixa ---------- */

/* Previsão dos próximos N meses (começando no mês atual):
   entrada = receitas baixadas + a receber (pendentes) + projeção de
   recorrência; saída = despesas pagas + a pagar + projeção +
   assinaturas ativas com inForecast. Pendente atrasado de mês
   passado entra no mês atual (é dinheiro que ainda pode cair/sair),
   rotulado em overdueIn/overdueOut. Série (molde) nunca entra —
   quem entra é a projeção dela, sem duplicar ocorrência já
   materializada (projectedOccurrences já resolve isso).
   cumulative = soma dos nets desde o mês atual (relativo, não é
   saldo bancário). */
export function cashForecast(
  transactions,
  { months = 6, from = todayKey(), subscriptions = [] } = {},
) {
  const list = transactions || []
  const startMonth = monthKeyOf(from)
  const seriesById = new Map(list.filter(isSeries).map(tx => [tx.id, tx]))
  const result = []
  let cumulative = 0

  for (let step = 0; step < months; step += 1) {
    const key = addMonths(startMonth, step)
    const range = monthRange(key)
    const bucket = {
      key,
      label: parseKey(range.start)
        .toLocaleDateString('pt-BR', { month: 'short' })
        .replace('.', ''),
      range,
      settledIn: 0,
      settledOut: 0,
      pendingIn: 0,
      pendingOut: 0,
      overdueIn: 0,
      overdueOut: 0,
      projectedIn: 0,
      projectedOut: 0,
      subscriptionOut: 0,
      income: 0,
      expense: 0,
      net: 0,
      cumulative: 0,
    }

    for (const tx of list) {
      if (isSeries(tx) || !tx.date) continue
      const amount = Number(tx.amount) || 0
      const inMonth = tx.date >= range.start && tx.date <= range.end
      // Atrasado de antes do mês atual: cai no primeiro balde.
      const overdueCarry = step === 0 && !isSettled(tx) && tx.date < range.start
      if (!inMonth && !overdueCarry) continue
      if (isSettled(tx)) {
        if (tx.kind === 'receita') bucket.settledIn += amount
        else bucket.settledOut += amount
      } else if (tx.kind === 'receita') {
        bucket.pendingIn += amount
        if (overdueCarry) bucket.overdueIn += amount
      } else {
        bucket.pendingOut += amount
        if (overdueCarry) bucket.overdueOut += amount
      }
    }

    for (const projection of projectedOccurrences(list, range)) {
      // Projeção herda a conta da série (finance.js não carrega account).
      void seriesById.get(projection.seriesId)
      if (projection.kind === 'receita') bucket.projectedIn += projection.amount
      else bucket.projectedOut += projection.amount
    }

    for (const sub of subscriptions || []) {
      if (sub.inForecast === false) continue
      bucket.subscriptionOut += subscriptionAmountInMonth(sub, key)
    }

    bucket.income = bucket.settledIn + bucket.pendingIn + bucket.projectedIn
    bucket.expense =
      bucket.settledOut + bucket.pendingOut + bucket.projectedOut + bucket.subscriptionOut
    bucket.net = bucket.income - bucket.expense
    cumulative += bucket.net
    bucket.cumulative = cumulative
    result.push(bucket)
  }
  return result
}

/* ---------- ticket médio e ranking por cliente ---------- */

function clientKeyOf(tx) {
  if (tx.clientId) return `id:${tx.clientId}`
  const name = (tx.counterpartyName || '').trim()
  return name ? `name:${name.toLowerCase()}` : ''
}

/* Ticket médio por cliente: recebido ÷ nº de receitas baixadas
   daquele cliente (tudo que já entrou, sem recorte de período). */
export function clientTickets(transactions, clients = []) {
  const names = new Map((clients || []).map(client => [client.id, client.name]))
  const groups = new Map()
  for (const tx of transactions || []) {
    if (isSeries(tx) || tx.kind !== 'receita') continue
    const key = clientKeyOf(tx)
    if (!key) continue
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        clientId: tx.clientId || '',
        name: names.get(tx.clientId) || tx.counterpartyName || 'Sem cliente',
        received: 0,
        receivedCount: 0,
        receivable: 0,
        ticket: null,
      })
    }
    const group = groups.get(key)
    const amount = Number(tx.amount) || 0
    if (isSettled(tx)) {
      group.received += amount
      group.receivedCount += 1
    } else {
      group.receivable += amount
    }
  }
  for (const group of groups.values()) {
    group.ticket = group.receivedCount > 0 ? group.received / group.receivedCount : null
  }
  return [...groups.values()].sort((a, b) => (b.ticket || 0) - (a.ticket || 0))
}

/* Ranking de cliente mais lucrativo:
   lucro = recebido do cliente − despesas pagas vinculadas a ele
   − horas registradas pra ele × custo/hora.
   Despesa sem clientId não é rateada (não inventa custo). */
export function clientProfitRanking(
  transactions,
  { clients = [], timelogs = [], hourlyRate = 0, now = new Date() } = {},
) {
  const names = new Map((clients || []).map(client => [client.id, client.name]))
  const groups = new Map()
  const ensure = (key, clientId, name) => {
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        clientId: clientId || '',
        name: name || 'Sem cliente',
        received: 0,
        receivedCount: 0,
        receivable: 0,
        paidDirect: 0,
        minutes: 0,
        hours: 0,
        timeCost: 0,
        profit: 0,
        margin: null,
      })
    }
    return groups.get(key)
  }

  for (const tx of transactions || []) {
    if (isSeries(tx)) continue
    const key = clientKeyOf(tx)
    if (!key) continue
    const group = ensure(key, tx.clientId, names.get(tx.clientId) || tx.counterpartyName)
    const amount = Number(tx.amount) || 0
    if (tx.kind === 'receita' && isSettled(tx)) {
      group.received += amount
      group.receivedCount += 1
    } else if (tx.kind === 'receita') {
      group.receivable += amount
    } else if (tx.kind === 'despesa' && isSettled(tx)) {
      group.paidDirect += amount
    }
  }

  for (const log of timelogs || []) {
    const key = log.clientId
      ? `id:${log.clientId}`
      : log.clientName
        ? `name:${log.clientName.trim().toLowerCase()}`
        : ''
    if (!key) continue
    const group = ensure(key, log.clientId, names.get(log.clientId) || log.clientName)
    group.minutes += timelogMinutes(log, now)
  }

  const rate = Number(hourlyRate) || 0
  for (const group of groups.values()) {
    group.hours = group.minutes / 60
    group.timeCost = group.hours * rate
    group.profit = group.received - group.paidDirect - group.timeCost
    group.margin = group.received > 0 ? (group.profit / group.received) * 100 : null
  }
  return [...groups.values()].sort((a, b) => b.profit - a.profit)
}

/* ---------- horas ---------- */

export function isTimerRunning(log) {
  return Boolean(log?.startedAt && !log?.endedAt)
}

/* Minutos do registro; cronômetro rodando conta até `now`. */
export function timelogMinutes(log, now = new Date()) {
  if (isTimerRunning(log)) {
    const started = new Date(log.startedAt).getTime()
    if (Number.isNaN(started)) return 0
    return Math.max(0, Math.floor((now.getTime() - started) / 60000))
  }
  return Math.max(0, Number(log?.minutes) || 0)
}

export function formatDuration(totalMinutes) {
  const minutes = Math.max(0, Math.round(Number(totalMinutes) || 0))
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest}min`
  return rest === 0 ? `${hours}h` : `${hours}h ${String(rest).padStart(2, '0')}min`
}

export function formatClock(totalSeconds) {
  const seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0))
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  const pad = value => String(value).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

/* Totais de horas por projeto e por cliente (+ custo pelo custo/hora). */
export function timelogTotals(timelogs, { hourlyRate = 0, now = new Date() } = {}) {
  const rate = Number(hourlyRate) || 0
  const byProject = new Map()
  const byClient = new Map()
  let totalMinutes = 0

  const add = (map, key, label, minutes) => {
    if (!map.has(key)) map.set(key, { key, label, minutes: 0, hours: 0, cost: 0, count: 0 })
    const group = map.get(key)
    group.minutes += minutes
    group.count += 1
  }

  for (const log of timelogs || []) {
    const minutes = timelogMinutes(log, now)
    totalMinutes += minutes
    add(
      byProject,
      log.projectId || `title:${(log.projectTitle || log.description || 'Sem projeto').toLowerCase()}`,
      log.projectTitle || log.description || 'Sem projeto',
      minutes,
    )
    add(
      byClient,
      log.clientId || `name:${(log.clientName || 'Sem cliente').toLowerCase()}`,
      log.clientName || 'Sem cliente',
      minutes,
    )
  }

  const finish = map =>
    [...map.values()]
      .map(group => ({ ...group, hours: group.minutes / 60, cost: (group.minutes / 60) * rate }))
      .sort((a, b) => b.minutes - a.minutes)

  return {
    totalMinutes,
    totalHours: totalMinutes / 60,
    totalCost: (totalMinutes / 60) * rate,
    byProject: finish(byProject),
    byClient: finish(byClient),
  }
}

export function newTimelog(seed = {}) {
  const now = new Date()
  return {
    id: crypto.randomUUID(),
    projectId: seed.projectId || '',
    projectTitle: seed.projectTitle || '',
    clientId: seed.clientId || '',
    clientName: seed.clientName || '',
    description: seed.description || '',
    date: seed.date || todayKey(now),
    minutes: seed.minutes ?? 0,
    startedAt: seed.startedAt || null,
    endedAt: seed.endedAt || null,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  }
}

/* ---------- recibos ---------- */

export function receiptSubtotal(receipt) {
  return (receipt?.items || []).reduce(
    (sum, item) => sum + (Number(item.qty) || 0) * (Number(item.unitValue) || 0),
    0,
  )
}

export function receiptDiscount(receipt) {
  const subtotal = receiptSubtotal(receipt)
  const value = Number(receipt?.discountValue) || 0
  if (!value || !receipt?.discountType || receipt.discountType === 'none') return 0
  const raw = receipt.discountType === 'percent' ? (subtotal * value) / 100 : value
  return Math.min(Math.max(raw, 0), subtotal)
}

export function receiptTotal(receipt) {
  return Math.max(0, receiptSubtotal(receipt) - receiptDiscount(receipt))
}

/* Próximo número sequencial: maior seq (ou número REC-####) + 1.
   Excluir recibo do meio não reusa número. */
export function nextReceiptNumber(receipts) {
  let max = 0
  for (const receipt of receipts || []) {
    const fromSeq = Number(receipt.seq) || 0
    const match = String(receipt.number || '').match(/(\d+)\s*$/)
    const fromNumber = match ? Number(match[1]) : 0
    max = Math.max(max, fromSeq, fromNumber)
  }
  const seq = max + 1
  return { seq, number: `REC-${String(seq).padStart(4, '0')}` }
}

export function newReceipt(receipts = [], seed = {}) {
  const now = new Date()
  const { seq, number } = nextReceiptNumber(receipts)
  return {
    id: crypto.randomUUID(),
    seq,
    number,
    mode: seed.mode || 'simples',
    issuerName: seed.issuerName || 'MB Design e Desenvolvimento',
    issuerDoc: seed.issuerDoc || '',
    clientId: seed.clientId || '',
    clientName: seed.clientName || '',
    clientDoc: seed.clientDoc || '',
    items: seed.items || [{ id: crypto.randomUUID(), description: '', qty: 1, unitValue: null }],
    discountType: seed.discountType || 'none',
    discountValue: seed.discountValue ?? null,
    paymentMethod: seed.paymentMethod || 'Pix',
    issueDate: seed.issueDate || todayKey(now),
    dueDate: seed.dueDate || todayKey(now),
    status: seed.status || 'pendente',
    account: seed.account === 'PF' ? 'PF' : 'PJ',
    notes: seed.notes || '',
    transactionId: seed.transactionId || '',
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  }
}

/* Receita do financeiro gerada pelo recibo. Quem chama grava o id
   devolvido em receipt.transactionId — é isso que impede duplicar
   (segundo clique encontra o vínculo e não cria outra). */
export function receiptTransaction(receipt, now = new Date()) {
  const settled = receipt.status === 'pago'
  return {
    id: crypto.randomUUID(),
    kind: 'receita',
    description: `Recibo ${receipt.number}${receipt.clientName ? ` — ${receipt.clientName}` : ''}`,
    amount: receiptTotal(receipt),
    date: receipt.dueDate || receipt.issueDate || todayKey(now),
    category: 'Projeto',
    clientId: receipt.clientId || '',
    leadId: '',
    proposalId: '',
    counterpartyName: receipt.clientName || '',
    status: settled ? 'recebido' : 'pendente',
    paymentMethod: receipt.paymentMethod || '',
    notes: `Gerada pelo recibo ${receipt.number} (Gestão).`,
    account: accountOf(receipt),
    receiptId: receipt.id,
    recurrence: null,
    seriesId: '',
    occurrenceKey: '',
    settledAt: settled ? now.toISOString() : null,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  }
}

/* ---------- metas e reserva ---------- */

export function goalForMonth(management, monthKey) {
  return (management || []).find(item => item.kind === 'goal' && item.month === monthKey) || null
}

export function reserveItem(management) {
  return (management || []).find(item => item.kind === 'reserve') || null
}

export function settingsItem(management) {
  return (management || []).find(item => item.kind === 'settings') || null
}

/* Progresso das metas do mês: faturamento RECEBIDO no mês, posts
   postados no mês (status 'Postado', data do post) e leads que
   entraram no mês (createdAt). Percentual null sem meta definida. */
export function goalProgress(goal, { transactions = [], posts = [], leads = [] } = {}) {
  const monthKey = goal?.month || currentMonthKey()
  const range = monthRange(monthKey)
  const inMonth = key => Boolean(range && key && key >= range.start && key <= range.end)

  let revenue = 0
  for (const tx of transactions) {
    if (isSeries(tx) || tx.kind !== 'receita' || !isSettled(tx)) continue
    if (inMonth(tx.date)) revenue += Number(tx.amount) || 0
  }
  const postsDone = posts.filter(post => post.status === 'Postado' && inMonth(post.date)).length
  const leadsIn = leads.filter(lead => inMonth(String(lead.createdAt || '').slice(0, 10))).length
  const leadsClosed = leads.filter(
    lead => lead.stage === 'Fechado' && inMonth(String(lead.closedAt || '').slice(0, 10)),
  ).length

  const percent = (value, target) =>
    target && Number(target) > 0 ? Math.min(999, (value / Number(target)) * 100) : null

  return {
    month: monthKey,
    revenue,
    revenueTarget: Number(goal?.revenueTarget) || 0,
    revenuePercent: percent(revenue, goal?.revenueTarget),
    postsDone,
    postsTarget: Number(goal?.postsTarget) || 0,
    postsPercent: percent(postsDone, goal?.postsTarget),
    leadsIn,
    leadsClosed,
    leadsTarget: Number(goal?.leadsTarget) || 0,
    leadsPercent: percent(leadsIn, goal?.leadsTarget),
  }
}

export function reserveProgress(reserve) {
  const target = Number(reserve?.target) || 0
  const saved = Number(reserve?.saved) || 0
  return {
    target,
    saved,
    missing: Math.max(0, target - saved),
    percent: target > 0 ? Math.min(999, (saved / target) * 100) : null,
  }
}

/* ---------- contas vencendo ---------- */

/* O que vence nos próximos `days` dias (inclui atrasado):
   lançamentos pendentes, projeções de recorrência, assinaturas e
   recibos pendentes sem receita vinculada (com vínculo, quem
   representa é a transação — sem duplicar o lembrete). */
export function dueSoon(
  { transactions = [], subscriptions = [], receipts = [] } = {},
  { days = 7, today = todayKey() } = {},
) {
  const limit = addDaysKey(today, days)
  const items = []
  const push = item => {
    items.push({
      ...item,
      overdue: item.date < today,
      daysLeft: Math.round((parseKey(item.date) - parseKey(today)) / 86400000),
    })
  }

  for (const tx of transactions) {
    if (isSeries(tx) || isSettled(tx) || !tx.date || tx.date > limit) continue
    push({
      id: `tx-${tx.id}`,
      source: 'transacao',
      label: tx.description,
      amount: Number(tx.amount) || 0,
      date: tx.date,
      kind: tx.kind,
      account: accountOf(tx),
      status: effectiveTxStatus(tx, today),
    })
  }

  for (const projection of projectedOccurrences(transactions, { start: today, end: limit })) {
    push({
      id: `proj-${projection.id}`,
      source: 'recorrencia',
      label: projection.description,
      amount: projection.amount,
      date: projection.date,
      kind: projection.kind,
      account: accountOf(
        (transactions || []).find(tx => tx.id === projection.seriesId) || projection,
      ),
      status: 'projetado',
    })
  }

  for (const sub of subscriptions) {
    const due = nextSubscriptionDue(sub, today)
    if (!due || due > limit) continue
    push({
      id: `sub-${sub.id}`,
      source: 'assinatura',
      label: sub.name,
      amount: Number(sub.amount) || 0,
      date: due,
      kind: 'despesa',
      account: accountOf(sub),
      status: 'pendente',
    })
  }

  for (const receipt of receipts) {
    if (receipt.status === 'pago' || receipt.transactionId) continue
    const date = receipt.dueDate || receipt.issueDate
    if (!date || date > limit) continue
    push({
      id: `rec-${receipt.id}`,
      source: 'recibo',
      label: `Recibo ${receipt.number}${receipt.clientName ? ` — ${receipt.clientName}` : ''}`,
      amount: receiptTotal(receipt),
      date,
      kind: 'receita',
      account: accountOf(receipt),
      status: effectiveTxStatus({ date, status: 'pendente', kind: 'receita' }, today),
    })
  }

  return items.sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount)
}

/* ---------- CSV ---------- */

function csvCell(value) {
  const text = String(value ?? '')
  return /[";\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/* CSV pt-BR (separador ;, decimal com vírgula — abre certo no Excel).
   Série entra rotulada como molde recorrente, não como lançamento.
   Filtros opcionais: período {start,end} e conta 'PF'|'PJ'. */
export function transactionsToCsv(transactions, { range = null, account = null } = {}) {
  const header = [
    'Data',
    'Tipo',
    'Descrição',
    'Categoria',
    'Cliente/Contraparte',
    'Valor (R$)',
    'Status',
    'Conta',
    'Forma de pagamento',
    'Observações',
  ]
  const statusLabels = {
    pendente: 'Pendente',
    atrasado: 'Atrasado',
    recebido: 'Recebido',
    pago: 'Pago',
    recorrente: 'Recorrente (molde mensal)',
  }
  const rows = [...(transactions || [])]
    .filter(tx => !range || (tx.date && tx.date >= range.start && tx.date <= range.end))
    .filter(tx => !account || accountOf(tx) === account)
    .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')))
    .map(tx => {
      const amount = (Number(tx.amount) || 0) * (tx.kind === 'despesa' ? -1 : 1)
      return [
        tx.date || '',
        tx.kind === 'despesa' ? 'Despesa' : 'Receita',
        tx.description || '',
        tx.category || '',
        tx.counterpartyName || '',
        amount.toFixed(2).replace('.', ','),
        statusLabels[effectiveTxStatus(tx)] || tx.status || '',
        accountOf(tx),
        tx.paymentMethod || '',
        tx.notes || '',
      ]
        .map(csvCell)
        .join(';')
    })
  return [header.join(';'), ...rows].join('\n')
}

/* ---------- relatório mensal (dados do PDF) ---------- */

/* Números do relatório de um mês: financeiro, PF/PJ, posts, leads,
   horas e top clientes. A tela só formata (print A4). */
export function monthlyReport(
  monthKey,
  { transactions = [], posts = [], leads = [], clients = [], timelogs = [], hourlyRate = 0 } = {},
) {
  const range = monthRange(monthKey)
  const inMonth = key => Boolean(range && key && key >= range.start && key <= range.end)
  const monthTx = transactions.filter(tx => !isSeries(tx) && inMonth(tx.date))

  let received = 0
  let paid = 0
  let receivable = 0
  let payable = 0
  let receivedCount = 0
  for (const tx of monthTx) {
    const amount = Number(tx.amount) || 0
    if (tx.kind === 'receita' && isSettled(tx)) {
      received += amount
      receivedCount += 1
    } else if (tx.kind === 'despesa' && isSettled(tx)) {
      paid += amount
    } else if (tx.kind === 'receita') {
      receivable += amount
    } else {
      payable += amount
    }
  }

  const postedPosts = posts
    .filter(post => post.status === 'Postado' && inMonth(post.date))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
  const leadsIn = leads.filter(lead => inMonth(String(lead.createdAt || '').slice(0, 10)))
  const leadsClosed = leads.filter(
    lead => lead.stage === 'Fechado' && inMonth(String(lead.closedAt || '').slice(0, 10)),
  )
  const monthLogs = timelogs.filter(log => inMonth(log.date))
  const hours = timelogTotals(monthLogs, { hourlyRate })
  const ranking = clientProfitRanking(monthTx, {
    clients,
    timelogs: monthLogs,
    hourlyRate,
  }).slice(0, 5)

  return {
    month: monthKey,
    label: monthLabel(monthKey),
    received,
    receivedCount,
    paid,
    profit: received - paid,
    receivable,
    payable,
    ticket: receivedCount > 0 ? received / receivedCount : null,
    accounts: accountTotals(transactions, range),
    postedPosts,
    postsCount: postedPosts.length,
    leadsInCount: leadsIn.length,
    leadsClosedCount: leadsClosed.length,
    totalMinutes: hours.totalMinutes,
    hoursCost: hours.totalCost,
    topClients: ranking,
    transactionsCount: monthTx.length,
  }
}
