/* Calculadora de preço (v21) — catálogo, matemática e pacotes.
   ------------------------------------------------------------------
   A conta, sem mistério:
     base      = Σ (horas do item × quantidade) × valor/hora
     margem    = base × margem%
     desconto  = (base + margem) × desconto%
     sugerido  = base + margem − desconto
     final     = o que o Matheus fechar no campo (editável; vazio =
                 sugerido). Ao mandar pra proposta, os itens são
                 escalados proporcionalmente pro final fechar exato.
   Recorrência é POR ITEM ('unico' | 'mensal'): o pacote pode misturar
   criação única + mensalidade, e os totais saem separados.
   Pacotes salvos sincronizam na coleção `packages` (tabela packages,
   jsonb + RLS own-rows, padrão das outras). O valor/hora mora no
   item settings da Gestão (calcHourlyRate, com fallback pro
   custo/hora) — sincroniza e entra no backup sem coleção nova.
   NADA aqui gera cobrança/link de pagamento: é preço pra proposta. */

export const PACKAGES_KEY = 'mb-carousel-packages'

export function readPackages() {
  try {
    const parsed = JSON.parse(localStorage.getItem(PACKAGES_KEY))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/* Serviços MB pré-cadastrados com horas estimadas editáveis.
   São ponto de partida — cada pacote ajusta as horas do caso real. */
export const CALC_SERVICES = [
  { id: 'website', label: 'Website institucional', hours: 40, recurrence: 'unico' },
  { id: 'landing-page', label: 'Landing page', hours: 16, recurrence: 'unico' },
  { id: 'social-media', label: 'Social media / gestão de conteúdo', hours: 20, recurrence: 'mensal' },
  { id: 'identidade-visual', label: 'Identidade visual / branding', hours: 24, recurrence: 'unico' },
  { id: 'ui-ux', label: 'UI/UX (telas e fluxo)', hours: 30, recurrence: 'unico' },
  { id: 'solucoes-digitais', label: 'Solução digital sob medida', hours: 40, recurrence: 'unico' },
  { id: 'carrossel', label: 'Carrossel avulso (roteiro + design)', hours: 3, recurrence: 'unico' },
  { id: 'consultoria', label: 'Consultoria / diagnóstico', hours: 2, recurrence: 'unico' },
]

export function calcItemFromService(service) {
  return {
    id: crypto.randomUUID(),
    serviceId: service?.id || '',
    description: service?.label || '',
    hours: Number(service?.hours) || 0,
    qty: 1,
    recurrence: service?.recurrence === 'mensal' ? 'mensal' : 'unico',
  }
}

export function emptyCalcItem() {
  return { id: crypto.randomUUID(), serviceId: '', description: '', hours: 0, qty: 1, recurrence: 'unico' }
}

function num(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}

export function itemBase(item, hourlyRate) {
  return num(item?.hours) * (num(item?.qty) || 1) * num(hourlyRate)
}

/* Totais do pacote. finalPrice null/'' = usa o sugerido. */
export function calcTotals({ items = [], hourlyRate = 0, marginPercent = 0, discountPercent = 0, finalPrice = null } = {}) {
  const base = items.reduce((sum, item) => sum + itemBase(item, hourlyRate), 0)
  const baseUnico = items
    .filter(item => item.recurrence !== 'mensal')
    .reduce((sum, item) => sum + itemBase(item, hourlyRate), 0)
  const baseMensal = base - baseUnico
  const margin = (base * num(marginPercent)) / 100
  const discount = ((base + margin) * Math.min(num(discountPercent), 100)) / 100
  const suggested = Math.max(0, base + margin - discount)
  const hasFinal = finalPrice !== null && finalPrice !== undefined && finalPrice !== ''
  const final = hasFinal ? Math.max(0, num(finalPrice)) : suggested
  const factor = suggested > 0 ? final / suggested : 0
  const totalHours = items.reduce((sum, item) => sum + num(item.hours) * (num(item.qty) || 1), 0)
  return {
    base,
    baseUnico,
    baseMensal,
    margin,
    discount,
    suggested,
    final,
    finalUnico: suggested > 0 ? (baseUnico / (base || 1)) * final : 0,
    finalMensal: suggested > 0 ? (baseMensal / (base || 1)) * final : 0,
    factor,
    totalHours,
    effectiveHourly: totalHours > 0 ? final / totalHours : 0,
  }
}

/* Valor de cada item já com margem/desconto/final aplicados (escala
   proporcional). O último item absorve o arredondamento pra soma
   fechar EXATAMENTE no preço final. */
export function scaledItems({ items = [], hourlyRate = 0, marginPercent = 0, discountPercent = 0, finalPrice = null } = {}) {
  const totals = calcTotals({ items, hourlyRate, marginPercent, discountPercent, finalPrice })
  const valid = items.filter(item => String(item.description || '').trim())
  let assigned = 0
  return valid.map((item, index) => {
    const isLast = index === valid.length - 1
    const raw = itemBase(item, hourlyRate) * (totals.base > 0 ? totals.final / totals.base : 0)
    const value = isLast
      ? Math.round((totals.final - assigned) * 100) / 100
      : Math.round(raw * 100) / 100
    assigned += value
    return { ...item, value: Math.max(0, value) }
  })
}

export function newPackage({ name, items, hourlyRate, marginPercent, discountPercent, finalPrice }) {
  const now = new Date().toISOString()
  return {
    id: crypto.randomUUID(),
    name: (name || '').trim() || 'Pacote sem nome',
    items: (items || []).map(item => ({ ...item })),
    hourlyRate: num(hourlyRate),
    marginPercent: num(marginPercent),
    discountPercent: num(discountPercent),
    finalPrice: finalPrice === '' || finalPrice === undefined ? null : finalPrice,
    createdAt: now,
    updatedAt: now,
  }
}

export function sortPackages(packages) {
  return [...(packages || [])].sort((a, b) =>
    String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')),
  )
}

/* Pacote -> rascunho de proposta (seed do Proposals.jsx): itens com
   valor fechado, recorrência escrita no item e nas observações, e
   condição de pagamento coerente. Sem redigitar nada. */
export function proposalSeedFromCalc({ name, items, hourlyRate, marginPercent, discountPercent, finalPrice, client, lead }) {
  const totals = calcTotals({ items, hourlyRate, marginPercent, discountPercent, finalPrice })
  const scaled = scaledItems({ items, hourlyRate, marginPercent, discountPercent, finalPrice })
  const hasMensal = scaled.some(item => item.recurrence === 'mensal')
  const hasUnico = scaled.some(item => item.recurrence !== 'mensal')
  const proposalItems = scaled.map(item => {
    const qty = num(item.qty) || 1
    const parts = [item.description.trim()]
    if (qty > 1) parts.push(`× ${qty}`)
    if (item.recurrence === 'mensal') parts.push('(mensal)')
    return { id: crypto.randomUUID(), description: parts.join(' '), value: item.value }
  })
  const notes = []
  if (hasMensal && hasUnico) {
    notes.push(
      `Investimento: ${totals.finalUnico.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} (criação, único) + ${totals.finalMensal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}/mês (recorrente).`,
    )
  } else if (hasMensal) {
    notes.push('Valor mensal recorrente, sem fidelidade forçada — revisão de escopo a cada ciclo.')
  }
  return {
    leadId: lead?.id || '',
    clientId: client?.id || '',
    clientName: client?.name || lead?.name || '',
    company: lead?.instagram || '',
    title: name?.trim() ? `Proposta — ${name.trim()}` : 'Proposta — pacote de serviços',
    items: proposalItems,
    totalMode: 'items',
    manualTotal: null,
    deliveryTime: hasMensal ? 'Mensal, contínuo (entregas semanais)' : '',
    paymentTerms: hasMensal
      ? 'Mensalidade recorrente via Pix, vencimento todo dia 10'
      : '50% de entrada + 50% na entrega, via Pix',
    notes: notes.join('\n'),
  }
}
