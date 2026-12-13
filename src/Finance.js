/* ------------------------------------------------------------------ */
/* Financeiro (v16) — constantes e regras compartilhadas               */
/* (App: dashboard · Finance: tela · Leads/Proposals: sugestões ·      */
/*  Settings: backup). Lógica pura, sem React.                         */
/*                                                                     */
/* Formato de cada lançamento (tabela `transactions`, jsonb + RLS):    */
/*   id, kind: 'receita' | 'despesa', description, amount (> 0),       */
/*   date (AAAA-MM-DD — vencimento se pendente; recebimento/pagamento  */
/*   se baixado: é a data que atribui o lançamento ao período),        */
/*   category, clientId, leadId, proposalId, counterpartyName          */
/*   (retrato do nome do cliente/lead, pra gráfico não quebrar se o    */
/*   cadastro mudar), status: 'pendente' | 'recebido' | 'pago',        */
/*   paymentMethod, notes, createdAt, updatedAt, settledAt,            */
/*   recurrence, seriesId, occurrenceKey.                              */
/*                                                                     */
/* RECORRÊNCIA MENSAL — o modelo (sem duplicar, sem gerar anos de      */
/* linhas):                                                           */
/*   • Um lançamento recorrente é uma SÉRIE: um único registro com     */
/*     recurrence { dayOfMonth, startDate, endDate, skipped: [] }.     */
/*     A série em si NÃO entra em nenhum total — ela é o molde.        */
/*   • As ocorrências futuras são PROJEÇÃO: calculadas na hora, só     */
/*     pro período que está na tela (dia/semana/mês/ano). Projetado    */
/*     fica FORA do lucro realizado e FORA do a receber/a pagar —      */
/*     aparece rotulado "projetado", em total próprio.                 */
/*   • Confirmar uma ocorrência (ou marcar recebido/pago) MATERIALIZA: */
/*     cria um lançamento normal com seriesId + occurrenceKey          */
/*     ('AAAA-MM'). A partir daí a projeção daquele mês some (a        */
/*     ocorrência real ocupa o lugar) — nunca conta duas vezes.        */
/*   • Pular um mês grava a occurrenceKey em recurrence.skipped;       */
/*     excluir uma ocorrência materializada também grava em skipped,  */
/*     pra projeção não ressuscitar. Editar a série só muda as         */
/*     projeções futuras; ocorrência materializada nunca é tocada.     */
/*   • Dia 31 em mês curto cai no último dia (31 → 28/02, 29/02 em     */
/*     ano bissexto). Encerrar a série grava endDate: projeções        */
/*     depois dele param; o que já foi materializado fica.             */
/*                                                                     */
/* REGRAS DE TOTAL (iguais em todas as visões):                        */
/*   faturamento = receitas RECEBIDAS no período; despesas = despesas  */
/*   PAGAS; lucro realizado = faturamento − despesas pagas. Pendente   */
/*   (incl. atrasado automático) NUNCA entra no lucro: mora no         */
/*   a receber / a pagar. Ticket médio = faturamento ÷ nº de receitas */
/*   recebidas.                                                        */
/* ------------------------------------------------------------------ */

export const TRANSACTIONS_KEY = 'mb-carousel-transactions'

export const TRANSACTION_KINDS = ['receita', 'despesa']

export const CATEGORY_SUGGESTIONS = {
  receita: ['Mensalidade', 'Projeto', 'Identidade visual', 'Site', 'Consultoria', 'Outros'],
  despesa: ['Ferramentas', 'Assinaturas', 'Anúncios', 'Impostos', 'Outros'],
}

export const PAYMENT_METHODS = ['Pix', 'Cartão de crédito', 'Boleto', 'Transferência', 'Dinheiro', 'Outro']

export const FINANCE_VIEWS = [
  { id: 'dia', label: 'Dia' },
  { id: 'semana', label: 'Semana' },
  { id: 'mes', label: 'Mês' },
  { id: 'ano', label: 'Ano' },
]

export function readTransactions() {
  try {
    const parsed = JSON.parse(localStorage.getItem(TRANSACTIONS_KEY))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/* ---------- datas (fuso local, AAAA-MM-DD; string compara certo) ---------- */

export function toKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function todayKey(now = new Date()) {
  return toKey(now)
}

export function parseKey(key) {
  const [year, month, day] = String(key || '').split('-').map(Number)
  if (!year || !month || !day) return null
  return new Date(year, month - 1, day)
}

export function addDaysKey(key, days) {
  const date = parseKey(key) || new Date()
  date.setDate(date.getDate() + days)
  return toKey(date)
}

export function lastDayOfMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate()
}

/* ---------- status ---------- */

export function isSeries(transaction) {
  return Boolean(transaction?.recurrence)
}

export function settledStatus(kind) {
  return kind === 'despesa' ? 'pago' : 'recebido'
}

export function isSettled(transaction) {
  return transaction?.status === 'recebido' || transaction?.status === 'pago'
}

/* Atrasado é AUTOMÁTICO (mesma ideia da proposta expirada): pendente
   cuja data já passou aparece como atrasado em tudo, sem gravar nada.
   Baixado nunca atrasa; série (molde) não tem status próprio. */
export function effectiveTxStatus(transaction, today = todayKey()) {
  if (isSeries(transaction)) return 'recorrente'
  if (isSettled(transaction)) return transaction.status
  if (transaction?.date && transaction.date < today) return 'atrasado'
  return 'pendente'
}

export const TX_STATUS_LABELS = {
  pendente: 'Pendente',
  atrasado: 'Atrasado',
  recebido: 'Recebido',
  pago: 'Pago',
  projetado: 'Projetado',
  recorrente: 'Recorrente',
}

export function statusLabelFor(transaction, today = todayKey()) {
  const status = effectiveTxStatus(transaction, today)
  if (status === 'pendente') return transaction.kind === 'despesa' ? 'A pagar' : 'A receber'
  return TX_STATUS_LABELS[status] || status
}

/* Baixar (recebido/pago) carimba settledAt; voltar pra pendente limpa.
   A data do lançamento não muda sozinha: quem atribui ao período é
   ela, e o usuário edita se o dinheiro caiu em outro dia. */
export function applyTxStatus(transaction, status, now = new Date()) {
  const next = { ...transaction, status, updatedAt: now.toISOString() }
  next.settledAt = status === 'pendente' ? null : now.toISOString()
  return next
}

/* ---------- períodos ---------- */

/* Semana de segunda a domingo (semana de trabalho do estúdio). */
export function periodRange(view, anchorKey = todayKey()) {
  const anchor = parseKey(anchorKey) || new Date()
  const year = anchor.getFullYear()
  const month = anchor.getMonth()
  if (view === 'dia') return { start: toKey(anchor), end: toKey(anchor) }
  if (view === 'semana') {
    const monday = new Date(anchor)
    const offset = (anchor.getDay() + 6) % 7 // seg=0 ... dom=6
    monday.setDate(anchor.getDate() - offset)
    const sunday = new Date(monday)
    sunday.setDate(monday.getDate() + 6)
    return { start: toKey(monday), end: toKey(sunday) }
  }
  if (view === 'ano') return { start: `${year}-01-01`, end: `${year}-12-31` }
  // mes (padrão)
  return {
    start: toKey(new Date(year, month, 1)),
    end: toKey(new Date(year, month, lastDayOfMonth(year, month))),
  }
}

/* Âncora do período anterior/seguinte (mesma visão, um passo). */
export function shiftAnchor(view, anchorKey, steps) {
  const anchor = parseKey(anchorKey) || new Date()
  if (view === 'dia') anchor.setDate(anchor.getDate() + steps)
  else if (view === 'semana') anchor.setDate(anchor.getDate() + steps * 7)
  else if (view === 'ano') anchor.setFullYear(anchor.getFullYear() + steps)
  else {
    // Mês: ancora no dia 1 pra 31/01 + 1 mês não pular fevereiro.
    anchor.setDate(1)
    anchor.setMonth(anchor.getMonth() + steps)
  }
  return toKey(anchor)
}

export function previousRange(view, anchorKey = todayKey()) {
  return periodRange(view, shiftAnchor(view, anchorKey, -1))
}

export function periodLabel(view, anchorKey = todayKey()) {
  const anchor = parseKey(anchorKey) || new Date()
  const range = periodRange(view, anchorKey)
  const fmt = (key, options) => parseKey(key).toLocaleDateString('pt-BR', options)
  if (view === 'dia') {
    return fmt(range.start, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  }
  if (view === 'semana') {
    const sameMonth = range.start.slice(0, 7) === range.end.slice(0, 7)
    const startLabel = sameMonth
      ? fmt(range.start, { day: 'numeric' })
      : fmt(range.start, { day: 'numeric', month: 'short' })
    return `${startLabel} – ${fmt(range.end, { day: 'numeric', month: 'short', year: 'numeric' })}`
  }
  if (view === 'ano') return String(anchor.getFullYear())
  const label = fmt(range.start, { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

function inRange(key, range) {
  return Boolean(key) && key >= range.start && key <= range.end
}

/* ---------- recorrência: projeção e materialização ---------- */

export function occurrenceKeyOf(dateKey) {
  return String(dateKey || '').slice(0, 7) // AAAA-MM
}

/* Data da ocorrência de um mês: dia da série, preso ao fim do mês. */
export function occurrenceDate(series, year, monthIndex) {
  const day = Math.min(
    Math.max(1, Number(series.recurrence?.dayOfMonth) || 1),
    lastDayOfMonth(year, monthIndex),
  )
  return toKey(new Date(year, monthIndex, day))
}

/* Ocorrências projetadas de TODAS as séries dentro do período.
   Some a ocorrência se: já materializada (seriesId+occurrenceKey),
   pulada (skipped), antes do início ou depois do fim da série.
   Cada projeção é um objeto virtual (projected: true) — não é
   gravada em lugar nenhum. */
export function projectedOccurrences(transactions, range) {
  const list = transactions || []
  const materialized = new Set(
    list
      .filter(tx => tx.seriesId && tx.occurrenceKey)
      .map(tx => `${tx.seriesId}|${tx.occurrenceKey}`),
  )
  const projections = []
  for (const series of list) {
    if (!isSeries(series)) continue
    const { startDate, endDate, skipped = [] } = series.recurrence
    const skippedSet = new Set(skipped)
    const start = parseKey(range.start)
    const end = parseKey(range.end)
    let cursor = new Date(start.getFullYear(), start.getMonth(), 1)
    while (cursor <= end) {
      const date = occurrenceDate(series, cursor.getFullYear(), cursor.getMonth())
      const key = occurrenceKeyOf(date)
      if (
        inRange(date, range) &&
        (!startDate || date >= startDate) &&
        (!endDate || date <= endDate) &&
        !skippedSet.has(key) &&
        !materialized.has(`${series.id}|${key}`)
      ) {
        projections.push({
          id: `proj-${series.id}-${key}`,
          projected: true,
          seriesId: series.id,
          occurrenceKey: key,
          kind: series.kind,
          description: series.description,
          amount: Number(series.amount) || 0,
          date,
          category: series.category || '',
          clientId: series.clientId || '',
          leadId: series.leadId || '',
          proposalId: '',
          counterpartyName: series.counterpartyName || '',
          paymentMethod: series.paymentMethod || '',
          notes: series.notes || '',
          status: 'pendente',
        })
      }
      cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)
    }
  }
  return projections.sort((a, b) => a.date.localeCompare(b.date))
}

/* Materializa uma projeção: vira lançamento de verdade (pendente ao
   confirmar, baixado ao marcar recebido/pago). Idempotente por
   construção: se já existe lançamento daquela ocorrência, devolve
   ele em vez de criar outro. */
export function materializeOccurrence(transactions, projection, status, now = new Date()) {
  const existing = (transactions || []).find(
    tx => tx.seriesId === projection.seriesId && tx.occurrenceKey === projection.occurrenceKey,
  )
  if (existing) return { transaction: existing, created: false }
  const transaction = {
    id: crypto.randomUUID(),
    kind: projection.kind,
    description: projection.description,
    amount: Number(projection.amount) || 0,
    date: projection.date,
    category: projection.category || '',
    clientId: projection.clientId || '',
    leadId: projection.leadId || '',
    proposalId: '',
    counterpartyName: projection.counterpartyName || '',
    status,
    paymentMethod: projection.paymentMethod || '',
    notes: projection.notes || '',
    recurrence: null,
    seriesId: projection.seriesId,
    occurrenceKey: projection.occurrenceKey,
    settledAt: status === 'pendente' ? null : now.toISOString(),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  }
  return { transaction, created: true }
}

/* Marca uma ocorrência como pulada na série (projeção não volta). */
export function skipOccurrence(series, occurrenceKey) {
  const skipped = series.recurrence?.skipped || []
  if (skipped.includes(occurrenceKey)) return series
  return {
    ...series,
    recurrence: { ...series.recurrence, skipped: [...skipped, occurrenceKey] },
    updatedAt: new Date().toISOString(),
  }
}

/* Próxima ocorrência projetada a partir de hoje (pra lista de séries). */
export function nextOccurrence(transactions, series, today = todayKey()) {
  const horizon = { start: today, end: addDaysKey(today, 400) }
  return (
    projectedOccurrences(transactions, horizon).find(item => item.seriesId === series.id) || null
  )
}

/* ---------- totais do período ---------- */

function emptyTotals() {
  return {
    received: 0,
    receivedCount: 0,
    paid: 0,
    paidCount: 0,
    profit: 0,
    receivable: 0,
    receivableCount: 0,
    payable: 0,
    payableCount: 0,
    overdueReceivable: 0,
    overduePayable: 0,
    ticket: null,
    projectedReceivable: 0,
    projectedPayable: 0,
    projectedCount: 0,
    forecast: 0,
  }
}

/* Totais de um período. Só lançamentos reais entram no realizado e no
   a receber/pagar; projeção de recorrência vai em campos próprios.
   forecast = lucro realizado + a receber − a pagar + projeção líquida
   ("se tudo cair"), sempre rotulado como previsão na tela. */
export function summarize(transactions, range, today = todayKey()) {
  const totals = emptyTotals()
  for (const tx of transactions || []) {
    if (isSeries(tx) || !inRange(tx.date, range)) continue
    const amount = Number(tx.amount) || 0
    const status = effectiveTxStatus(tx, today)
    if (tx.kind === 'receita' && status === 'recebido') {
      totals.received += amount
      totals.receivedCount += 1
    } else if (tx.kind === 'despesa' && status === 'pago') {
      totals.paid += amount
      totals.paidCount += 1
    } else if (tx.kind === 'receita') {
      totals.receivable += amount
      totals.receivableCount += 1
      if (status === 'atrasado') totals.overdueReceivable += amount
    } else if (tx.kind === 'despesa') {
      totals.payable += amount
      totals.payableCount += 1
      if (status === 'atrasado') totals.overduePayable += amount
    }
  }
  for (const projection of projectedOccurrences(transactions, range)) {
    if (projection.kind === 'receita') totals.projectedReceivable += projection.amount
    else totals.projectedPayable += projection.amount
    totals.projectedCount += 1
  }
  totals.profit = totals.received - totals.paid
  totals.ticket = totals.receivedCount > 0 ? totals.received / totals.receivedCount : null
  totals.forecast =
    totals.profit +
    totals.receivable -
    totals.payable +
    totals.projectedReceivable -
    totals.projectedPayable
  return totals
}

/* Variação % vs período anterior. Anterior zero: null ("novo") se
   agora tem valor; 0 se os dois são zero. */
export function percentChange(current, previous) {
  if (!previous) return current ? null : 0
  return ((current - previous) / Math.abs(previous)) * 100
}

export function comparePeriods(transactions, view, anchorKey = todayKey(), today = todayKey()) {
  const current = summarize(transactions, periodRange(view, anchorKey), today)
  const previous = summarize(transactions, previousRange(view, anchorKey), today)
  return {
    current,
    previous,
    change: {
      received: percentChange(current.received, previous.received),
      paid: percentChange(current.paid, previous.paid),
      profit: percentChange(current.profit, previous.profit),
      receivable: percentChange(current.receivable, previous.receivable),
      payable: percentChange(current.payable, previous.payable),
      ticket:
        current.ticket === null || previous.ticket === null
          ? null
          : percentChange(current.ticket, previous.ticket),
    },
  }
}

/* ---------- gráficos ---------- */

/* Baldes do gráfico de barras: dia = o dia; semana = 7 dias;
   mês = cada dia do mês; ano = 12 meses. Só realizado (recebido ×
   pago) — pendente e projeção não fingem ser caixa. */
export function subPeriodBuckets(transactions, view, anchorKey = todayKey()) {
  const range = periodRange(view, anchorKey)
  const buckets = []
  if (view === 'ano') {
    const year = Number(range.start.slice(0, 4))
    for (let month = 0; month < 12; month += 1) {
      const start = toKey(new Date(year, month, 1))
      const end = toKey(new Date(year, month, lastDayOfMonth(year, month)))
      buckets.push({
        key: start.slice(0, 7),
        label: new Date(year, month, 1)
          .toLocaleDateString('pt-BR', { month: 'short' })
          .replace('.', ''),
        range: { start, end },
        received: 0,
        paid: 0,
      })
    }
  } else {
    let cursor = range.start
    while (cursor <= range.end) {
      const date = parseKey(cursor)
      buckets.push({
        key: cursor,
        label:
          view === 'semana'
            ? date.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')
            : String(date.getDate()),
        range: { start: cursor, end: cursor },
        received: 0,
        paid: 0,
      })
      cursor = addDaysKey(cursor, 1)
    }
  }
  for (const tx of transactions || []) {
    if (isSeries(tx) || !isSettled(tx) || !inRange(tx.date, range)) continue
    const bucket = buckets.find(item => inRange(tx.date, item.range))
    if (!bucket) continue
    if (tx.kind === 'receita') bucket.received += Number(tx.amount) || 0
    else bucket.paid += Number(tx.amount) || 0
  }
  return buckets
}

/* Agrupa realizado (+ pendente, separado) por categoria ou cliente.
   keyOf decide o balde; rótulo vazio vira "Sem categoria/cliente". */
export function groupTotals(transactions, range, keyOf, fallbackLabel) {
  const groups = new Map()
  for (const tx of transactions || []) {
    if (isSeries(tx) || !inRange(tx.date, range)) continue
    const label = (keyOf(tx) || '').trim() || fallbackLabel
    if (!groups.has(label)) {
      groups.set(label, { label, received: 0, paid: 0, receivable: 0, payable: 0, count: 0 })
    }
    const group = groups.get(label)
    const amount = Number(tx.amount) || 0
    group.count += 1
    if (tx.kind === 'receita' && isSettled(tx)) group.received += amount
    else if (tx.kind === 'despesa' && isSettled(tx)) group.paid += amount
    else if (tx.kind === 'receita') group.receivable += amount
    else group.payable += amount
  }
  return [...groups.values()].sort(
    (a, b) => b.received + b.paid + b.receivable + b.payable - (a.received + a.paid + a.receivable + a.payable),
  )
}

export function categoryTotals(transactions, range) {
  return groupTotals(transactions, range, tx => tx.category, 'Sem categoria')
}

export function clientTotals(transactions, range) {
  return groupTotals(transactions, range, tx => tx.counterpartyName, 'Sem cliente')
}

/* ---------- criação / sugestões de integração ---------- */

export function newTransaction(seed = {}) {
  const now = new Date()
  return {
    id: crypto.randomUUID(),
    kind: seed.kind || 'receita',
    description: seed.description || '',
    amount: seed.amount ?? null,
    date: seed.date || todayKey(now),
    category: seed.category || '',
    clientId: seed.clientId || '',
    leadId: seed.leadId || '',
    proposalId: seed.proposalId || '',
    counterpartyName: seed.counterpartyName || '',
    status: seed.status || 'pendente',
    paymentMethod: seed.paymentMethod || '',
    notes: seed.notes || '',
    recurrence: seed.recurrence || null,
    seriesId: seed.seriesId || '',
    occurrenceKey: seed.occurrenceKey || '',
    settledAt: null,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  }
}

/* Já existe receita lançada pra esta proposta / este lead? É o que
   impede a sugestão de duplicar (vínculo proposalId/leadId). */
export function hasTransactionForProposal(transactions, proposalId) {
  return Boolean(proposalId) && (transactions || []).some(tx => tx.proposalId === proposalId)
}

export function hasTransactionForLead(transactions, leadId) {
  return Boolean(leadId) && (transactions || []).some(tx => tx.leadId === leadId && !isSeries(tx))
}

/* Sugestões "lançar receita": proposta aprovada sem receita vinculada
   e lead fechado sem receita vinculada. Se o lead fechado tem proposta
   aprovada, só a proposta sugere (valor exato, sem duplicar convite).
   Dispensar grava financeSuggestionDismissed no registro de origem. */
export function financeSuggestions({ proposals = [], leads = [], transactions = [] }) {
  const suggestions = []
  const approvedLeadIds = new Set()
  for (const proposal of proposals) {
    if (proposal.status !== 'aprovada') continue
    if (proposal.leadId) approvedLeadIds.add(proposal.leadId)
    if (proposal.financeSuggestionDismissed) continue
    if (hasTransactionForProposal(transactions, proposal.id)) continue
    suggestions.push({
      type: 'proposal',
      id: proposal.id,
      proposal,
      amount: Number(proposal.approvedValue) || null,
      clientId: proposal.clientId || '',
      leadId: proposal.leadId || '',
      counterpartyName: proposal.clientName || '',
      description: proposal.title
        ? proposal.title.replace(/^Proposta\s*—\s*/i, '')
        : `Proposta aprovada — ${proposal.clientName || 'cliente'}`,
      // Vencimento sugerido = hoje (editável): usar a data da aprovação
      // faria a receita nascer atrasada sem o cliente ter atrasado nada.
      date: todayKey(),
      sourceDate: proposal.approvedAt ? toKey(new Date(proposal.approvedAt)) : '',
    })
  }
  for (const lead of leads) {
    if (lead.stage !== 'Fechado' || lead.financeSuggestionDismissed) continue
    if (approvedLeadIds.has(lead.id)) continue
    if (hasTransactionForLead(transactions, lead.id)) continue
    suggestions.push({
      type: 'lead',
      id: lead.id,
      lead,
      amount: lead.value === null || lead.value === undefined || lead.value === '' ? null : Number(lead.value),
      clientId: lead.convertedClientId || '',
      leadId: lead.id,
      counterpartyName: lead.name || '',
      description: lead.service ? `${lead.service} — ${lead.name}` : `Projeto fechado — ${lead.name}`,
      date: todayKey(),
      sourceDate: lead.closedAt ? toKey(new Date(lead.closedAt)) : '',
    })
  }
  return suggestions
}

export function sortTransactions(transactions) {
  return [...(transactions || [])].sort(
    (a, b) =>
      String(b.date || '').localeCompare(String(a.date || '')) ||
      String(b.createdAt || '').localeCompare(String(a.createdAt || '')),
  )
}
