/* Notificações (v21) — geração a partir dos dados existentes.
   ------------------------------------------------------------------
   Sem tabela nova e sem servidor: as notificações são DERIVADAS dos
   dados que o Studio já tem (leads, posts, financeiro, assinaturas,
   briefings, aprovações, contratos). Cada uma tem id ESTÁVEL
   (tipo + registro + data do evento), então marcar lida/dispensar
   persiste no aparelho e o item dispensado não ressuscita — só volta
   se o evento mudar de verdade (ex.: follow-up remarcado = id novo).
   Estado local: 'mb-carousel-notifications'
   { read: [ids], dismissed: [ids], notified: [ids já avisados na
   Notification API] } — entra no backup v10, não sincroniza na nuvem
   (lido no celular não precisa marcar lido no PC).
   Notification API: só dispara com permissão concedida pelo botão,
   só para ids novos nunca avisados, e no máximo um aviso resumido
   quando são vários — sem spam. No iPhone, notificação web só
   funciona com o Studio instalado na tela de início (iOS 16.4+). */

import { followUpState, formatMoney, OPEN_STAGES, todayKey as leadsTodayKey, addDaysKey } from './leads.js'
import { dueSoon } from './management.js'
import { unseenBriefings } from './briefings.js'
import { unseenResponses } from './approvals.js'

export const NOTIFICATIONS_KEY = 'mb-carousel-notifications'
const MAX_IDS = 400

export function readNotificationState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(NOTIFICATIONS_KEY))
    return {
      read: Array.isArray(parsed?.read) ? parsed.read : [],
      dismissed: Array.isArray(parsed?.dismissed) ? parsed.dismissed : [],
      notified: Array.isArray(parsed?.notified) ? parsed.notified : [],
    }
  } catch {
    return { read: [], dismissed: [], notified: [] }
  }
}

export function saveNotificationState(state) {
  try {
    localStorage.setItem(
      NOTIFICATIONS_KEY,
      JSON.stringify({
        read: (state.read || []).slice(-MAX_IDS),
        dismissed: (state.dismissed || []).slice(-MAX_IDS),
        notified: (state.notified || []).slice(-MAX_IDS),
      }),
    )
  } catch {
    /* sem storage: vale só nesta sessão */
  }
}

function daysBetween(fromKey, toKey) {
  const [y1, m1, d1] = fromKey.split('-').map(Number)
  const [y2, m2, d2] = toKey.split('-').map(Number)
  return Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / 86400000)
}

/* Gera a lista completa (antes de filtrar lidas/dispensadas).
   Cada item: { id, kind, title, body, page, urgency, date }
   urgency: 0 = hoje/atrasado, 1 = amanhã/resposta nova, 2 = semana. */
export function buildNotifications(data = {}, now = new Date()) {
  const {
    leads = [],
    posts = [],
    transactions = [],
    subscriptions = [],
    receipts = [],
    briefings = [],
    approvals = [],
    contracts = [],
    clients = [],
  } = data
  const today = leadsTodayKey()
  const tomorrow = addDaysKey(1, now)
  const items = []
  const clientName = id => clients.find(client => client.id === id)?.name || ''

  // Follow-up do CRM vencido ou vencendo hoje/amanhã (dia 2/5 do funil).
  for (const lead of leads) {
    if (!OPEN_STAGES.includes(lead.stage) || !lead.nextFollowUp) continue
    const state = followUpState(lead)
    const isTomorrow = lead.nextFollowUp === tomorrow
    if (state !== 'overdue' && state !== 'today' && !isTomorrow) continue
    const overdue = state === 'overdue' ? daysBetween(lead.nextFollowUp, today) : 0
    items.push({
      id: `followup:${lead.id}:${lead.nextFollowUp}`,
      kind: 'followup',
      title: state === 'overdue'
        ? `Follow-up vencido há ${overdue} ${overdue === 1 ? 'dia' : 'dias'} — ${lead.name}`
        : isTomorrow
          ? `Follow-up amanhã — ${lead.name}`
          : `Follow-up hoje — ${lead.name}`,
      body: [lead.stage, lead.service, lead.value ? formatMoney(lead.value) : ''].filter(Boolean).join(' · '),
      page: 'Leads',
      urgency: isTomorrow ? 1 : 0,
      date: lead.nextFollowUp,
    })
  }

  // Captação (v22): respondeu, subiu pra Conversando e ficou sem
  // próximo passo definido — sem próxima ação não é pipeline.
  for (const lead of leads) {
    if (lead.stage !== 'Conversando' || !lead.captacao?.respondeuEm) continue
    if (lead.captacao.proximaAcao) continue
    items.push({
      id: `respondeu-sem-acao:${lead.id}:${lead.captacao.respondeuEm}`,
      kind: 'captacao',
      title: `Respondeu e tá sem próximo passo — ${lead.name}`,
      body: 'Abre o card em Leads e define: prévia, proposta ou retomada.',
      page: 'Leads',
      urgency: 1,
      date: lead.captacao.respondeuEm,
    })
  }

  // Post de hoje/amanhã que ainda não foi postado.
  for (const post of posts) {
    if (post.status === 'Postado') continue
    if (post.date !== today && post.date !== tomorrow) continue
    items.push({
      id: `post:${post.id}:${post.date}`,
      kind: 'post',
      title: `${post.date === today ? 'Post de hoje' : 'Post de amanhã'} — ${post.title || 'Sem título'}`,
      body: [post.format, clientName(post.clientId), post.status, post.time].filter(Boolean).join(' · '),
      page: 'Calendário',
      urgency: post.date === today ? 0 : 1,
      date: post.date,
    })
  }

  // Contas/assinaturas/recibos vencendo em até 7 dias (ou vencidos).
  for (const due of dueSoon({ transactions, subscriptions, receipts }, { days: 7, today })) {
    items.push({
      id: `due:${due.id}:${due.date}`,
      kind: 'due',
      title: due.overdue
        ? `Vencido — ${due.label}`
        : due.daysLeft === 0
          ? `Vence hoje — ${due.label}`
          : `Vence em ${due.daysLeft} ${due.daysLeft === 1 ? 'dia' : 'dias'} — ${due.label}`,
      body: `${formatMoney(due.amount)} · ${due.kind === 'receita' ? 'a receber' : 'a pagar'} · ${due.account}`,
      page: due.source === 'assinatura' || due.source === 'recibo' ? 'Gestão' : 'Financeiro',
      urgency: due.overdue || due.daysLeft === 0 ? 0 : due.daysLeft <= 2 ? 1 : 2,
      date: due.date,
    })
  }

  // Briefing respondido e ainda não visto.
  for (const briefing of unseenBriefings(briefings)) {
    items.push({
      id: `briefing:${briefing.id}`,
      kind: 'briefing',
      title: `Briefing respondido — ${briefing.clientName}`,
      body: `${briefing.serviceLabel} · resposta virou nota do cliente`,
      page: 'Briefings',
      urgency: 1,
      date: (briefing.response?.respondedAt || briefing.updatedAt || '').slice(0, 10),
    })
  }

  // Aprovação respondida e ainda não vista.
  for (const approval of unseenResponses(approvals)) {
    items.push({
      id: `approval:${approval.id}`,
      kind: 'approval',
      title: approval.status === 'aprovado'
        ? `Carrossel aprovado ✓ — ${approval.title}`
        : `Ajuste pedido — ${approval.title}`,
      body: approval.clientName || '',
      page: 'Aprovações',
      urgency: 1,
      date: (approval.response?.respondedAt || approval.updatedAt || '').slice(0, 10),
    })
  }

  // Contrato enviado aguardando assinatura há 2+ dias.
  for (const contract of contracts) {
    if (contract.status !== 'enviado' || !contract.sentAt) continue
    const sentKey = String(contract.sentAt).slice(0, 10)
    const days = daysBetween(sentKey, today)
    if (days < 2) continue
    items.push({
      id: `contract:${contract.id}:${sentKey}`,
      kind: 'contract',
      title: `Contrato aguardando assinatura há ${days} dias`,
      body: [contract.client?.name, contract.serviceTitle].filter(Boolean).join(' · '),
      page: 'Contratos',
      urgency: days >= 5 ? 1 : 2,
      date: sentKey,
    })
  }

  return items.sort(
    (a, b) => a.urgency - b.urgency || String(a.date).localeCompare(String(b.date)) || a.title.localeCompare(b.title),
  )
}

/* Aplica lidas/dispensadas: dispensada some, lida fica sem badge. */
export function visibleNotifications(notifications, state) {
  const dismissed = new Set(state?.dismissed || [])
  const read = new Set(state?.read || [])
  return (notifications || [])
    .filter(item => !dismissed.has(item.id))
    .map(item => ({ ...item, read: read.has(item.id) }))
}

export function unreadCount(notifications, state) {
  return visibleNotifications(notifications, state).filter(item => !item.read).length
}

export function markRead(state, id) {
  return { ...state, read: [...new Set([...(state.read || []), id])] }
}

export function markAllRead(state, notifications) {
  return {
    ...state,
    read: [...new Set([...(state.read || []), ...(notifications || []).map(item => item.id)])],
  }
}

export function dismiss(state, id) {
  return {
    ...state,
    dismissed: [...new Set([...(state.dismissed || []), id])],
    read: [...new Set([...(state.read || []), id])],
  }
}

/* ---------- Notification API (navegador) ---------- */

export function notificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
  return Notification.permission // 'default' | 'granted' | 'denied'
}

export async function requestNotificationPermission() {
  if (!('Notification' in window)) return 'unsupported'
  try {
    return await Notification.requestPermission()
  } catch {
    return Notification.permission
  }
}

/* Dispara só para ids nunca avisados e não lidos/dispensados.
   Vários de uma vez viram UM aviso resumido. Retorna o novo estado
   (com os ids marcados como avisados) — quem chama salva. */
export function fireBrowserNotifications(notifications, state) {
  const visible = visibleNotifications(notifications, state).filter(item => !item.read)
  const notified = new Set(state?.notified || [])
  const fresh = visible.filter(item => !notified.has(item.id))
  if (fresh.length === 0) return state
  const nextState = {
    ...state,
    notified: [...new Set([...(state.notified || []), ...fresh.map(item => item.id)])],
  }
  if (notificationPermission() !== 'granted') return nextState
  try {
    if (fresh.length === 1) {
      new Notification(fresh[0].title, { body: fresh[0].body, tag: fresh[0].id })
    } else {
      new Notification(`${fresh.length} novidades no MB Studio`, {
        body: fresh.slice(0, 3).map(item => item.title).join('\n'),
        tag: 'mb-studio-resumo',
      })
    }
  } catch {
    /* navegador recusou (ex.: iOS sem PWA instalado): central interna segue valendo */
  }
  return nextState
}
