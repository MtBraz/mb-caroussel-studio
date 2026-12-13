/* ------------------------------------------------------------------ */
/* CRM de leads — constantes e regras compartilhadas                   */
/* (App: badge + dashboard · Leads: pipeline · Settings: backup)       */
/*                                                                     */
/* Formato de cada lead (pensado pra virar tabela `leads` um dia):     */
/*   id, name, whatsapp, instagram, origin, service, value, notes,     */
/*   stage, createdAt, nextFollowUp (AAAA-MM-DD ou ''),                */
/*   lastContactAt, contactCount, closedAt, convertedClientId          */
/* ------------------------------------------------------------------ */

export const LEADS_KEY = 'mb-carousel-leads'
export const CLIENTS_KEY = 'mb-carousel-clients'

export const STAGES = ['Novo', 'Conversando', 'Proposta enviada', 'Fechado', 'Perdido']
export const OPEN_STAGES = ['Novo', 'Conversando', 'Proposta enviada']

export const ORIGINS = ['SINAIS', 'IDEIA', '2027', 'GUIA', 'Direct', 'Indicação', 'Outro']

export function readLeads() {
  try {
    const parsed = JSON.parse(localStorage.getItem(LEADS_KEY))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/* ---------- datas (sempre no fuso local, formato AAAA-MM-DD) ---------- */

export function toDateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function todayKey() {
  return toDateKey(new Date())
}

export function addDaysKey(days, from = new Date()) {
  const date = new Date(from)
  date.setDate(date.getDate() + days)
  return toDateKey(date)
}

export function formatDateKey(key) {
  if (!key) return '—'
  const [year, month, day] = key.split('-').map(Number)
  if (!year || !month || !day) return '—'
  return new Date(year, month - 1, day).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
  })
}

/* Situação do follow-up: 'overdue' | 'today' | 'future' | 'none'.
   Lead Fechado/Perdido nunca cobra follow-up. */
export function followUpState(lead) {
  if (!lead?.nextFollowUp || !OPEN_STAGES.includes(lead.stage)) return 'none'
  const today = todayKey()
  if (lead.nextFollowUp < today) return 'overdue'
  if (lead.nextFollowUp === today) return 'today'
  return 'future'
}

export function isDue(lead) {
  const state = followUpState(lead)
  return state === 'overdue' || state === 'today'
}

export function dueLeads(leads) {
  return leads
    .filter(isDue)
    .sort((a, b) => (a.nextFollowUp || '').localeCompare(b.nextFollowUp || ''))
}

export function overdueDays(lead) {
  if (!lead?.nextFollowUp) return 0
  const [year, month, day] = lead.nextFollowUp.split('-').map(Number)
  const due = new Date(year, month - 1, day)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.max(0, Math.round((today - due) / 86400000))
}

/* ---------- dinheiro ---------- */

export function formatMoney(value) {
  const number = Number(value)
  if (!value && value !== 0) return '—'
  if (Number.isNaN(number)) return '—'
  return number.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: number % 1 === 0 ? 0 : 2,
  })
}

/* ---------- métricas do dashboard ---------- */

export function leadMetrics(leads) {
  const now = new Date()
  const inFunnel = leads.filter(lead => OPEN_STAGES.includes(lead.stage))
  const pipelineValue = inFunnel.reduce((sum, lead) => sum + (Number(lead.value) || 0), 0)
  const createdThisMonth = leads.filter(lead => {
    const date = new Date(lead.createdAt)
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth()
  }).length
  const closedThisMonth = leads.filter(lead => {
    if (lead.stage !== 'Fechado' || !lead.closedAt) return false
    const date = new Date(lead.closedAt)
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth()
  }).length
  return {
    inFunnel: inFunnel.length,
    pipelineValue,
    dueToday: dueLeads(leads).length,
    createdThisMonth,
    closedThisMonth,
    conversion:
      createdThisMonth === 0 ? null : Math.round((closedThisMonth / createdThisMonth) * 100),
  }
}

/* ---------- WhatsApp (mensagem pronta, envio manual) ---------- */

function firstName(name) {
  return (name || '').trim().split(/\s+/)[0] || ''
}

const WHATSAPP_MESSAGES = {
  Novo: lead =>
    `Opa, ${firstName(lead.name)}! Aqui é o Matheus, da MB Design. Vi que você chegou pelo Instagram — me conta rapidinho: o que você tá querendo tirar do papel pra sua marca?`,
  Conversando: lead =>
    `E aí, ${firstName(lead.name)}! Passando pra continuar nossa conversa${lead.service ? ` sobre ${lead.service}` : ''}. Quer que eu te mostre como ficaria o próximo passo?`,
  'Proposta enviada': lead =>
    `Opa, ${firstName(lead.name)}! Conseguiu olhar a proposta que te mandei? Se fizer sentido, a gente já reserva o começo do projeto. Qualquer dúvida, me chama aqui.`,
  Fechado: lead =>
    `Fala, ${firstName(lead.name)}! Bora alinhar os próximos passos do projeto?`,
  Perdido: lead =>
    `Opa, ${firstName(lead.name)}! Tudo bem por aí? Se em algum momento fizer sentido retomar${lead.service ? ` o ${lead.service}` : ' o projeto'}, é só me chamar.`,
}

export function whatsappNumber(lead) {
  const digits = String(lead?.whatsapp || '').replace(/\D/g, '')
  if (digits.length < 10) return ''
  return digits.startsWith('55') ? digits : `55${digits}`
}

export function whatsappLink(lead) {
  const number = whatsappNumber(lead)
  if (!number) return ''
  const message = (WHATSAPP_MESSAGES[lead.stage] || WHATSAPP_MESSAGES.Novo)(lead)
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`
}

/* ---------- regras de follow-up ----------
   - Lead novo nasce com follow-up sugerido em +2 dias (editável).
   - Mover pra Conversando/Proposta sem follow-up futuro: sugere +2 dias.
   - "Registrar contato": 1ª vez reagenda +3 dias (o dia 5 da régua),
     nas próximas +7 dias. Sempre editável na mão no cadastro. */

export function applyStageChange(lead, stage) {
  const next = { ...lead, stage }
  if (stage === 'Fechado') {
    next.closedAt = lead.stage === 'Fechado' && lead.closedAt ? lead.closedAt : new Date().toISOString()
    next.nextFollowUp = ''
  } else if (stage === 'Perdido') {
    next.nextFollowUp = ''
  } else {
    if (stage !== 'Fechado') next.closedAt = lead.closedAt || null
    if (
      (stage === 'Conversando' || stage === 'Proposta enviada') &&
      (!next.nextFollowUp || next.nextFollowUp < todayKey())
    ) {
      next.nextFollowUp = addDaysKey(2)
    }
  }
  return next
}

export function registerContact(lead) {
  const count = (lead.contactCount || 0) + 1
  return {
    ...lead,
    contactCount: count,
    lastContactAt: new Date().toISOString(),
    nextFollowUp: addDaysKey(count === 1 ? 3 : 7),
  }
}

/* ---------- lead -> cliente (CRM v6, reaproveitado na proposta v15) ----------
   Acha o cliente já cadastrado (nome ou @ iguais) pra nunca duplicar,
   ou monta o cadastro novo a partir do lead. */
function normalizeIdentity(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/^@/, '')
}

export function findClientForLead(clients, lead) {
  if (!lead) return null
  return (
    (clients || []).find(
      client =>
        normalizeIdentity(client.name) === normalizeIdentity(lead.name) ||
        (lead.instagram &&
          client.instagram &&
          normalizeIdentity(client.instagram) === normalizeIdentity(lead.instagram)),
    ) || null
  )
}

export function clientFromLead(lead) {
  return {
    id: crypto.randomUUID(),
    name: lead.name,
    instagram: lead.instagram || '',
    niche: '',
    primaryColor: '#D8FF3E',
    secondaryColor: '#0A0A0A',
    font: 'Syne',
    tone: '',
    audience: '',
    notes: `Virou cliente pelo CRM (origem: ${lead.origin || '—'}${lead.service ? ` · serviço: ${lead.service}` : ''}). Ajuste cores e identidade aqui.`,
    logo: '',
    createdAt: new Date().toISOString(),
  }
}
