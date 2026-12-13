/* ------------------------------------------------------------------ */
/* Gerador de proposta (v15) — constantes e regras compartilhadas      */
/* (App: dashboard · Propostas: lista/editor/prévia · Settings: backup)*/
/*                                                                     */
/* Formato de cada proposta (tabela `proposals`, jsonb + RLS):         */
/*   id, leadId, clientId, clientName, company, title,                 */
/*   items: [{ id, description, value|null }],                         */
/*   totalMode: 'items' | 'manual', manualTotal,                       */
/*   discountType: 'none' | 'percent' | 'fixed', discountValue,        */
/*   deliveryTime, paymentTerms, validityDays, validUntil (AAAA-MM-DD),*/
/*   notes, status, createdAt, updatedAt, sentAt, decidedAt,           */
/*   approvedAt, approvedValue  <- gancho do financeiro (v16):         */
/*   proposta aprovada guarda QUANTO e QUANDO foi aprovada.            */
/* ------------------------------------------------------------------ */

import { addDaysKey, formatMoney, todayKey } from './leads.js'

export const PROPOSALS_KEY = 'mb-carousel-proposals'

export const PROPOSAL_STATUSES = ['rascunho', 'enviada', 'aprovada', 'recusada', 'expirada']

export const PROPOSAL_STATUS_LABELS = {
  rascunho: 'Rascunho',
  enviada: 'Enviada',
  aprovada: 'Aprovada',
  recusada: 'Recusada',
  expirada: 'Expirada',
}

/* Condições de pagamento comuns — clicar preenche o texto, que
   continua editável (o texto final é sempre o que está no campo). */
export const PAYMENT_PRESETS = [
  '50% de entrada + 50% na entrega, via Pix',
  '100% na aprovação, via Pix',
  '50% de entrada + 50% em 30 dias',
  '3x sem juros no cartão de crédito',
  'Mensalidade recorrente via Pix, vencimento todo dia 10',
  'A combinar',
]

export const DELIVERY_PRESETS = [
  '7 dias úteis após a aprovação',
  '15 dias úteis após a aprovação',
  '30 dias após a aprovação',
  'Mensal, contínuo (entregas semanais)',
]

export function readProposals() {
  try {
    const parsed = JSON.parse(localStorage.getItem(PROPOSALS_KEY))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/* ---------- dinheiro (entrada pt-BR: "1.500,50", "1500", "R$ 900") ---------- */

export function parseMoneyInput(text) {
  if (text === null || text === undefined || text === '') return null
  if (typeof text === 'number') return Number.isNaN(text) ? null : text
  const cleaned = String(text).replace(/R\$\s*/gi, '').replace(/\s/g, '')
  if (!cleaned) return null
  // Com vírgula, ponto é separador de milhar: 1.500,50 -> 1500.50
  const normalized = cleaned.includes(',')
    ? cleaned.replace(/\./g, '').replace(',', '.')
    : cleaned
  const number = Number(normalized)
  return Number.isNaN(number) ? null : number
}

/* Valor exibido no campo enquanto edita: mantém o que a pessoa digitou,
   mas número salvo volta formatado pt-BR sem "R$" (1.500,50). */
export function moneyInputValue(value) {
  if (value === null || value === undefined || value === '') return ''
  const number = Number(value)
  if (Number.isNaN(number)) return String(value)
  return number.toLocaleString('pt-BR', {
    minimumFractionDigits: number % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })
}

/* ---------- totais ---------- */

export function proposalSubtotal(proposal) {
  if (proposal?.totalMode === 'manual') return Number(proposal.manualTotal) || 0
  return (proposal?.items || []).reduce((sum, item) => sum + (Number(item.value) || 0), 0)
}

export function proposalDiscount(proposal) {
  const subtotal = proposalSubtotal(proposal)
  const value = Number(proposal?.discountValue) || 0
  if (!value || proposal?.discountType === 'none' || !proposal?.discountType) return 0
  const raw = proposal.discountType === 'percent' ? (subtotal * value) / 100 : value
  return Math.min(Math.max(raw, 0), subtotal)
}

export function proposalTotal(proposal) {
  return Math.max(0, proposalSubtotal(proposal) - proposalDiscount(proposal))
}

/* ---------- status / validade ---------- */

/* Expirada é AUTOMÁTICA: rascunho/enviada cuja validade já passou
   aparece como expirada em tudo (lista, dashboard, filtros), sem
   precisar gravar nada. Aprovada/recusada nunca "expiram" depois. */
export function effectiveStatus(proposal, today = todayKey()) {
  const status = proposal?.status || 'rascunho'
  if (
    (status === 'rascunho' || status === 'enviada') &&
    proposal?.validUntil &&
    proposal.validUntil < today
  ) {
    return 'expirada'
  }
  return status
}

export function daysUntilValid(proposal, today = todayKey()) {
  if (!proposal?.validUntil) return null
  const [y1, m1, d1] = today.split('-').map(Number)
  const [y2, m2, d2] = proposal.validUntil.split('-').map(Number)
  if (!y2 || !m2 || !d2) return null
  return Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / 86400000)
}

/* Trocar o status carimba as datas que importam:
   - enviada: sentAt (1ª vez)
   - aprovada: approvedAt + approvedValue (gancho financeiro v16)
   - recusada: decidedAt. Voltar pra rascunho limpa a decisão. */
export function applyProposalStatus(proposal, status, now = new Date()) {
  const next = { ...proposal, status, updatedAt: now.toISOString() }
  if (status === 'enviada') {
    next.sentAt = proposal.sentAt || now.toISOString()
    next.decidedAt = null
    next.approvedAt = null
    next.approvedValue = null
  } else if (status === 'aprovada') {
    next.approvedAt =
      proposal.status === 'aprovada' && proposal.approvedAt
        ? proposal.approvedAt
        : now.toISOString()
    next.approvedValue = proposalTotal(proposal)
    next.decidedAt = next.approvedAt
    next.sentAt = proposal.sentAt || now.toISOString()
  } else if (status === 'recusada') {
    next.decidedAt = now.toISOString()
    next.approvedAt = null
    next.approvedValue = null
  } else if (status === 'rascunho') {
    next.decidedAt = null
    next.approvedAt = null
    next.approvedValue = null
  }
  return next
}

/* ---------- criação (avulsa ou a partir de lead) ---------- */

export function emptyProposalItem(description = '', value = null) {
  return { id: crypto.randomUUID(), description, value }
}

export function newProposal(seed = {}) {
  const now = new Date()
  const validityDays = seed.validityDays ?? 15
  return {
    id: crypto.randomUUID(),
    leadId: seed.leadId || '',
    clientId: seed.clientId || '',
    clientName: seed.clientName || '',
    company: seed.company || '',
    title: seed.title || '',
    items: seed.items?.length ? seed.items : [emptyProposalItem()],
    totalMode: seed.totalMode || 'items',
    manualTotal: seed.manualTotal ?? null,
    discountType: 'none',
    discountValue: null,
    deliveryTime: seed.deliveryTime || '',
    paymentTerms: seed.paymentTerms || PAYMENT_PRESETS[0],
    validityDays,
    validUntil: addDaysKey(validityDays, now),
    notes: seed.notes || '',
    status: 'rascunho',
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    sentAt: null,
    decidedAt: null,
    approvedAt: null,
    approvedValue: null,
    conversionDismissed: false,
  }
}

/* Do lead: nome, @/empresa, serviço vira título + 1º item do escopo
   e o valor estimado entra no item (editável depois, claro). */
export function proposalFromLead(lead) {
  const service = (lead?.service || '').trim()
  const value = lead?.value === null || lead?.value === undefined || lead?.value === ''
    ? null
    : Number(lead.value)
  return newProposal({
    leadId: lead?.id || '',
    clientName: lead?.name || '',
    company: lead?.instagram || '',
    title: service ? `Proposta — ${service}` : '',
    items: [emptyProposalItem(service, Number.isNaN(value) ? null : value)],
  })
}

/* ---------- métricas (dashboard + lista) ---------- */

export function approvedInPeriod(proposals, period = 'mes', now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), 1)
  if (period === 'trimestre') start.setMonth(start.getMonth() - 2)
  if (period === 'ano') start.setMonth(0)
  const approved = (proposals || []).filter(proposal => {
    if (effectiveStatus(proposal) !== 'aprovada' || !proposal.approvedAt) return false
    return period === 'tudo' || new Date(proposal.approvedAt) >= start
  })
  return {
    count: approved.length,
    // approvedValue é o valor congelado na aprovação (v16); propostas
    // antigas sem ele caem no total atual.
    total: approved.reduce(
      (sum, proposal) => sum + (Number(proposal.approvedValue ?? proposalTotal(proposal)) || 0),
      0,
    ),
  }
}

export function proposalMetrics(proposals, now = new Date()) {
  const list = proposals || []
  const negotiating = list.filter(proposal => effectiveStatus(proposal) === 'enviada')
  const drafts = list.filter(proposal => effectiveStatus(proposal) === 'rascunho')
  const expiringSoon = negotiating.filter(proposal => {
    const days = daysUntilValid(proposal)
    return days !== null && days >= 0 && days <= 7
  })
  return {
    negotiatingCount: negotiating.length,
    negotiatingTotal: negotiating.reduce((sum, p) => sum + proposalTotal(p), 0),
    draftCount: drafts.length,
    expiringSoonCount: expiringSoon.length,
    approvedThisMonth: approvedInPeriod(list, 'mes', now),
  }
}

export function sortProposals(proposals) {
  return [...(proposals || [])].sort(
    (a, b) =>
      String(b.updatedAt || b.createdAt || '').localeCompare(
        String(a.updatedAt || a.createdAt || ''),
      ),
  )
}

/* ---------- texto pra WhatsApp ---------- */

export function formatValidUntil(proposal) {
  if (!proposal?.validUntil) return ''
  const [year, month, day] = proposal.validUntil.split('-').map(Number)
  if (!year || !month || !day) return ''
  return new Date(year, month - 1, day).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

/* Resumo formatado pro WhatsApp (*negrito*): escopo, investimento,
   prazo, pagamento e validade — pronto pra colar na conversa. */
export function proposalWhatsAppText(proposal) {
  const firstName = String(proposal.clientName || '').trim().split(/\s+/)[0]
  const lines = []
  lines.push(firstName ? `Fala, ${firstName}! Tudo bem?` : 'Olá! Tudo bem?')
  lines.push('')
  lines.push(`Segue a proposta${proposal.title ? `: *${proposal.title.replace(/^Proposta\s*—\s*/i, '')}*` : ''}`)
  const items = (proposal.items || []).filter(item => item.description?.trim())
  if (items.length > 0) {
    lines.push('')
    lines.push('*O que está incluso:*')
    for (const item of items) {
      const value =
        proposal.totalMode !== 'manual' && item.value !== null && item.value !== undefined && item.value !== ''
          ? ` — ${formatMoney(item.value)}`
          : ''
      lines.push(`• ${item.description.trim()}${value}`)
    }
  }
  lines.push('')
  const discount = proposalDiscount(proposal)
  if (discount > 0) {
    lines.push(`Subtotal: ${formatMoney(proposalSubtotal(proposal))}`)
    lines.push(`Desconto: −${formatMoney(discount)}`)
  }
  lines.push(`*Investimento: ${formatMoney(proposalTotal(proposal))}*`)
  if (proposal.deliveryTime?.trim()) lines.push(`Prazo de entrega: ${proposal.deliveryTime.trim()}`)
  if (proposal.paymentTerms?.trim()) lines.push(`Pagamento: ${proposal.paymentTerms.trim()}`)
  const validUntil = formatValidUntil(proposal)
  if (validUntil) lines.push(`Validade da proposta: até ${validUntil}`)
  if (proposal.notes?.trim()) {
    lines.push('')
    lines.push(proposal.notes.trim())
  }
  lines.push('')
  lines.push('Se fizer sentido pra você, me confirma aqui que a gente já reserva o começo do projeto.')
  lines.push('')
  lines.push('— MB Design e Desenvolvimento')
  // O formatador de moeda usa espaço não-quebrável (R$ 2.500);
  // no WhatsApp, espaço comum cola e quebra linha melhor.
  return lines.join('\n').replace(/\u00a0/g, ' ')
}
