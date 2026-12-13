/* Busca global (v12, +templates na v13, +propostas na v15) — lógica pura, sem React.
   Busca em clientes, leads, posts, notas, projetos, templates, propostas e lançamentos do financeiro por título/nome,
   tags e campos de contexto, ignorando acento e caixa. Resultado:
   grupos por tipo, cada item { type, id, title, subtitle, score }. */

import { SYSTEM_TEMPLATES } from './templates.js'

export const SEARCH_GROUPS = [
  { type: 'post', label: 'Posts' },
  { type: 'project', label: 'Carrosséis' },
  { type: 'template', label: 'Templates' },
  { type: 'note', label: 'Notas' },
  { type: 'client', label: 'Clientes' },
  { type: 'lead', label: 'Leads' },
  { type: 'proposal', label: 'Propostas' },
  { type: 'transaction', label: 'Financeiro' },
]

const MAX_PER_GROUP = 6

export function normalizeSearch(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

/* Pontuação: título começando com o termo > título contendo >
   campo de contexto contendo. Sem match = -1. */
function scoreMatch(title, context, term) {
  const normalizedTitle = normalizeSearch(title)
  if (normalizedTitle.startsWith(term)) return 3
  if (normalizedTitle.includes(term)) return 2
  if (normalizeSearch(context).includes(term)) return 1
  return -1
}

function formatPostDate(key) {
  const [year, month, day] = String(key || '').split('-').map(Number)
  if (!year || !month || !day) return ''
  return new Date(year, month - 1, day).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function searchAll(data, query) {
  const term = normalizeSearch(query)
  if (!term) return []
  const clients = data?.clients || []
  const leads = data?.leads || []
  const posts = data?.posts || []
  const notes = data?.notes || []
  const projects = data?.projects || []
  const clientName = id => clients.find(client => client.id === id)?.name || ''

  const byType = { post: [], project: [], template: [], note: [], client: [], lead: [], proposal: [], transaction: [] }

  for (const post of posts) {
    const score = scoreMatch(
      post.title,
      `${post.cta || ''} ${post.format || ''} ${post.status || ''} ${post.notes || ''} ${clientName(post.clientId)}`,
      term,
    )
    if (score < 0) continue
    byType.post.push({
      type: 'post',
      id: post.id,
      title: post.title || 'Sem título',
      subtitle: [formatPostDate(post.date), post.time, post.format, post.status, post.cta ? `CTA ${post.cta}` : '']
        .filter(Boolean)
        .join(' · '),
      score,
      sortKey: post.date || '',
    })
  }

  for (const project of projects) {
    const slideText = (project.slides || [])
      .map(slide => `${slide.title || ''} ${slide.kicker || ''}`)
      .join(' ')
    const score = scoreMatch(
      project.title,
      `${project.caption || ''} ${project.status || ''} ${clientName(project.clientId)} ${slideText}`,
      term,
    )
    if (score < 0) continue
    byType.project.push({
      type: 'project',
      id: project.id,
      title: project.title || 'Sem título',
      subtitle: [clientName(project.clientId) || 'Sem cliente', project.status, `${project.slides?.length || 0} slides`]
        .filter(Boolean)
        .join(' · '),
      score,
      sortKey: project.updatedAt || '',
    })
  }

  for (const template of [...(data?.templates || []), ...SYSTEM_TEMPLATES]) {
    const slideText = (template.slides || []).map(slide => slide.title || '').join(' ')
    const score = scoreMatch(
      template.name,
      `${template.description || ''} ${template.category || ''} ${slideText}`,
      term,
    )
    if (score < 0) continue
    byType.template.push({
      type: 'template',
      id: template.id,
      title: template.name || 'Template sem nome',
      subtitle: [
        template.system ? 'Template do sistema' : 'Meu template',
        `${template.slides?.length || 0} slides`,
      ].join(' · '),
      score,
      sortKey: template.updatedAt || '',
    })
  }

  for (const note of notes) {
    const score = scoreMatch(
      note.title,
      `${note.body || ''} ${(note.tags || []).join(' ')} ${note.type || ''} ${clientName(note.clientId)}`,
      term,
    )
    if (score < 0) continue
    byType.note.push({
      type: 'note',
      id: note.id,
      title: note.title || 'Sem título',
      subtitle: [note.type, clientName(note.clientId) || 'Sem cliente', ...(note.tags || []).slice(0, 3).map(tag => `#${tag}`)]
        .filter(Boolean)
        .join(' · '),
      score,
      sortKey: note.updatedAt || note.createdAt || '',
    })
  }

  for (const client of clients) {
    const score = scoreMatch(
      client.name,
      `${client.instagram || ''} ${client.niche || ''} ${client.tone || ''} ${client.audience || ''}`,
      term,
    )
    if (score < 0) continue
    byType.client.push({
      type: 'client',
      id: client.id,
      title: client.name || 'Sem nome',
      subtitle: [client.instagram, client.niche].filter(Boolean).join(' · ') || 'Cliente',
      score,
      sortKey: client.name || '',
    })
  }

  for (const lead of leads) {
    const score = scoreMatch(
      lead.name,
      `${lead.instagram || ''} ${lead.service || ''} ${lead.origin || ''} ${lead.stage || ''} ${lead.notes || ''}`,
      term,
    )
    if (score < 0) continue
    byType.lead.push({
      type: 'lead',
      id: lead.id,
      title: lead.name || 'Sem nome',
      subtitle: [lead.stage, lead.service, lead.instagram].filter(Boolean).join(' · ') || 'Lead',
      score,
      sortKey: lead.createdAt || '',
    })
  }

  for (const proposal of data?.proposals || []) {
    const itemsText = (proposal.items || []).map(item => item.description || '').join(' ')
    const score = scoreMatch(
      proposal.title || proposal.clientName,
      `${proposal.clientName || ''} ${proposal.company || ''} ${proposal.status || ''} ${itemsText}`,
      term,
    )
    if (score < 0) continue
    byType.proposal.push({
      type: 'proposal',
      id: proposal.id,
      title: proposal.title || 'Proposta sem título',
      subtitle: [proposal.clientName, proposal.company, proposal.status]
        .filter(Boolean)
        .join(' · ') || 'Proposta',
      score,
      sortKey: proposal.updatedAt || proposal.createdAt || '',
    })
  }

  for (const transaction of data?.transactions || []) {
    const score = scoreMatch(
      transaction.description,
      `${transaction.category || ''} ${transaction.counterpartyName || ''} ${transaction.kind || ''} ${transaction.status || ''} ${transaction.notes || ''} ${clientName(transaction.clientId)}`,
      term,
    )
    if (score < 0) continue
    byType.transaction.push({
      type: 'transaction',
      id: transaction.id,
      title: transaction.description || 'Lançamento sem descrição',
      subtitle: [
        transaction.kind === 'despesa' ? 'Despesa' : 'Receita',
        transaction.category,
        transaction.counterpartyName,
        transaction.recurrence ? 'recorrente' : formatPostDate(transaction.date),
      ]
        .filter(Boolean)
        .join(' · '),
      score,
      sortKey: transaction.date || '',
    })
  }

  return SEARCH_GROUPS.map(group => ({
    ...group,
    items: byType[group.type]
      .sort((a, b) => b.score - a.score || String(b.sortKey).localeCompare(String(a.sortKey)))
      .slice(0, MAX_PER_GROUP),
  })).filter(group => group.items.length > 0)
}

/* Sem termo: próximos posts + notas recentes, pra abrir e já navegar. */
export function searchSuggestions(data) {
  const posts = [...(data?.posts || [])]
    .filter(post => post.status !== 'Postado')
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .slice(0, 5)
    .map(post => ({
      type: 'post',
      id: post.id,
      title: post.title || 'Sem título',
      subtitle: [formatPostDate(post.date), post.format, post.status].filter(Boolean).join(' · '),
    }))
  const notes = [...(data?.notes || [])]
    .sort(
      (a, b) =>
        Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
        String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')),
    )
    .slice(0, 4)
    .map(note => ({
      type: 'note',
      id: note.id,
      title: note.title || 'Sem título',
      subtitle: [note.type, ...(note.tags || []).slice(0, 2).map(tag => `#${tag}`)].filter(Boolean).join(' · '),
    }))
  return [
    { type: 'post', label: 'Próximos posts', items: posts },
    { type: 'note', label: 'Notas recentes', items: notes },
  ].filter(group => group.items.length > 0)
}
