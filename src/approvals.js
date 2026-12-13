/* Portal de aprovação do cliente (v14) — modelo e helpers puros.
   ------------------------------------------------------------------
   SEGURANÇA (resumo; desenho completo no LEIA-ME e no SQL):
   - O link público carrega um token aleatório de 32 bytes (256 bits)
     gerado com crypto.getRandomValues, no fragmento da URL
     (#/aprovar/TOKEN) — fragmento não é enviado ao servidor que
     hospeda a página (GitHub Pages), só existe no navegador.
   - O token PURO nunca é salvo: nem no banco, nem no localStorage,
     nem no backup. Guardamos só o hash SHA-256 (hex) dele, calculado
     aqui com crypto.subtle. Ele só existe no link copiado na hora da
     criação — perdeu o link, gera outro (a tela avisa).
   - O público (anon) NÃO lê a tabela approvals: nenhuma policy anon.
     Só duas funções RPC no banco (get_approval / respond_approval),
     que conferem o hash, expiração e revogação e devolvem o mínimo.
   - Resposta é ÚNICA: aprovou ou pediu ajuste, o link fecha para
     responder (continua mostrando a confirmação até expirar/revogar).
   Formato do registro (coleção do dono, sincroniza como as outras):
   id, projectId, postId ('' = sem post), clientId, title, clientName,
   snapshot { slides, caption, identity, client {name, instagram} }
   (CÓPIA congelada na criação — editar o projeto depois NÃO muda o
   que o cliente está vendo), tokenHash, expiresAt (ISO ou null),
   revoked, status ('aguardando' | 'aprovado' | 'ajuste'),
   response (null | {decision, comment, name, respondedAt}),
   seenAt (quando o Matheus viu a resposta; null = badge aceso),
   processedAt (quando a resposta já virou nota/movimentação no
   Studio — garante que isso acontece uma vez só),
   createdAt, updatedAt. */

import { resolveIdentity } from './identity.js'

export const APPROVALS_KEY = 'mb-carousel-approvals'

export const EXPIRY_OPTIONS = [
  { value: '7', label: 'Expira em 7 dias' },
  { value: '30', label: 'Expira em 30 dias' },
  { value: 'none', label: 'Sem expiração' },
]

export const COMMENT_MAX = 2000
export const NAME_MAX = 80

export function readApprovals() {
  try {
    const parsed = JSON.parse(localStorage.getItem(APPROVALS_KEY))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/* Token: 32 bytes aleatórios do navegador -> base64url (43 caracteres).
   Sem crypto seguro, NÃO gera (nada de Math.random como reserva). */
export function generateToken() {
  if (!globalThis.crypto?.getRandomValues) {
    throw new Error('Este navegador não tem gerador seguro de aleatoriedade. Abre o Studio num navegador atual (Chrome, Edge, Firefox ou Safari recente) para gerar o link.')
  }
  const bytes = new Uint8Array(32)
  globalThis.crypto.getRandomValues(bytes)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/* Hash SHA-256 em hex — o mesmo que a função RPC calcula no banco
   (encode(sha256(convert_to(token, 'UTF8')), 'hex')). Exige contexto
   seguro (https ou localhost), que é onde o Studio roda. */
export async function hashToken(token) {
  if (!globalThis.crypto?.subtle?.digest) {
    throw new Error('Este navegador não permite calcular o hash seguro do link (precisa de https ou localhost). Abre o Studio pelo endereço publicado e tenta de novo.')
  }
  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(String(token)),
  )
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')
}

/* Link público a partir do endereço atual: funciona no GitHub Pages
   (subcaminho), no preview do Codespaces e em localhost, sem router.
   O token vai no fragmento (#), que não viaja para o servidor. */
export function approvalLink(token, location = globalThis.location) {
  const base = `${location.origin}${location.pathname}`
  return `${base}#/aprovar/${token}`
}

/* Detecta o token na URL antes de qualquer login: formato oficial
   #/aprovar/TOKEN e, por compatibilidade, ?aprovar=TOKEN.
   Só aceita o formato que nós geramos (base64url, 40–64 chars) —
   qualquer outra coisa é tratada como "sem token". */
export function tokenFromLocation(location = globalThis.location) {
  if (!location) return ''
  const hashMatch = String(location.hash || '').match(/^#\/aprovar\/([A-Za-z0-9_-]{40,64})$/)
  if (hashMatch) return hashMatch[1]
  try {
    const query = new URLSearchParams(location.search || '').get('aprovar') || ''
    if (/^[A-Za-z0-9_-]{40,64}$/.test(query)) return query
  } catch {
    /* URL estranha: sem token */
  }
  return ''
}

export function expiryFromOption(option, now = new Date()) {
  if (option === '7' || option === '30') {
    return new Date(now.getTime() + Number(option) * 24 * 60 * 60 * 1000).toISOString()
  }
  return null
}

/* Snapshot congelado: cópia profunda dos slides + identidade resolvida
   do cliente + legenda. Nada aqui aponta para o projeto vivo. */
export function snapshotFromProject(project, client) {
  const identity = resolveIdentity(client)
  return {
    slides: JSON.parse(JSON.stringify(project?.slides || [])),
    caption: project?.caption || '',
    identity: {
      accent: identity.accent,
      background: identity.background,
      text: identity.text,
      titleFont: identity.titleFont,
      bodyFont: identity.bodyFont,
      logo: identity.logo || '',
    },
    client: {
      name: client?.name || '',
      instagram: client?.instagram || '',
    },
  }
}

export function buildApproval({ project, client, postId = '', tokenHash, expiresAt }) {
  const now = new Date().toISOString()
  return {
    id: crypto.randomUUID(),
    projectId: project?.id || '',
    postId: postId || '',
    clientId: project?.clientId || client?.id || '',
    title: project?.title || 'Sem título',
    clientName: client?.name || 'Sem cliente',
    snapshot: snapshotFromProject(project, client),
    tokenHash,
    expiresAt: expiresAt || null,
    revoked: false,
    status: 'aguardando',
    response: null,
    seenAt: null,
    processedAt: null,
    createdAt: now,
    updatedAt: now,
  }
}

/* Status que a tela mostra: resposta manda; senão revogado/expirado
   vencem o "aguardando". */
export function approvalDisplayStatus(approval, now = new Date()) {
  if (!approval) return 'aguardando'
  if (approval.status === 'aprovado') return 'aprovado'
  if (approval.status === 'ajuste') return 'ajuste'
  if (approval.revoked) return 'revogado'
  if (approval.expiresAt && new Date(approval.expiresAt).getTime() <= now.getTime()) {
    return 'expirado'
  }
  return 'aguardando'
}

export const APPROVAL_STATUS_LABELS = {
  aguardando: 'Aguardando resposta',
  aprovado: 'Aprovado ✓',
  ajuste: 'Ajuste pedido',
  expirado: 'Expirado',
  revogado: 'Revogado',
}

/* Respostas novas = respondidas e ainda não vistas pelo Matheus. */
export function unseenResponses(approvals) {
  return (approvals || []).filter(
    approval =>
      (approval.status === 'aprovado' || approval.status === 'ajuste') && !approval.seenAt,
  )
}

export function sortApprovals(approvals) {
  return [...(approvals || [])].sort((a, b) =>
    String(b.createdAt || '').localeCompare(String(a.createdAt || '')),
  )
}

export function approvalsForProject(approvals, projectId) {
  return sortApprovals((approvals || []).filter(approval => approval.projectId === projectId))
}

/* Último status de aprovação de um projeto/post, para o selo nas listas. */
export function latestApprovalFor(approvals, { projectId = '', postId = '' } = {}) {
  const matches = sortApprovals(
    (approvals || []).filter(
      approval =>
        (postId && approval.postId === postId) ||
        (projectId && approval.projectId === projectId),
    ),
  )
  return matches[0] || null
}

/* O que acontece no Studio quando uma resposta nova chega (decisão
   conservadora, documentada no LEIA-ME):
   - aprovado: NÃO move o post sozinho; marca a resposta, cria nota e
     a tela sugere mover para "Pronto" (botão de um clique).
   - ajuste pedido: post vinculado que estava em Aprovação volta para
     Design (é retrabalho certo); outros estágios não são tocados.
   Retorna { approvals, posts, notes, processed } já atualizados, ou
   null se não há nada novo para processar. Puro e testável. */
export function processApprovalResponses({ approvals, posts, notes }) {
  const pending = (approvals || []).filter(
    approval =>
      (approval.status === 'aprovado' || approval.status === 'ajuste') &&
      approval.response &&
      !approval.processedAt,
  )
  if (pending.length === 0) return null

  const now = new Date().toISOString()
  let nextPosts = posts || []
  let nextNotes = notes || []
  const processedIds = new Set(pending.map(approval => approval.id))

  for (const approval of pending) {
    const { decision, comment, name, respondedAt } = approval.response
    const when = respondedAt
      ? new Date(respondedAt).toLocaleString('pt-BR')
      : new Date(now).toLocaleString('pt-BR')
    const who = name?.trim() ? ` por ${name.trim()}` : ''
    const note = {
      id: crypto.randomUUID(),
      title:
        decision === 'aprovado'
          ? `Aprovado pelo cliente — ${approval.title}`
          : `Ajuste pedido pelo cliente — ${approval.title}`,
      body: [
        decision === 'aprovado'
          ? `**Aprovado**${who} em ${when}, pelo link de aprovação.`
          : `**Ajuste pedido**${who} em ${when}, pelo link de aprovação.`,
        '',
        comment?.trim() ? `Comentário do cliente:\n${comment.trim()}` : 'Sem comentário.',
        '',
        `Carrossel: ${approval.title} · Cliente: ${approval.clientName}`,
      ].join('\n'),
      clientId: approval.clientId || '',
      type: 'Geral',
      tags: ['aprovacao'],
      pinned: false,
      postId: approval.postId || '',
      createdAt: now,
      updatedAt: now,
    }
    nextNotes = [note, ...nextNotes]

    if (decision === 'ajuste' && approval.postId) {
      nextPosts = nextPosts.map(post =>
        post.id === approval.postId && post.status === 'Aprovação'
          ? { ...post, status: 'Design', updatedAt: now }
          : post,
      )
    }
  }

  return {
    approvals: (approvals || []).map(approval =>
      processedIds.has(approval.id)
        ? { ...approval, processedAt: now, updatedAt: now }
        : approval,
    ),
    posts: nextPosts,
    notes: nextNotes,
    processed: pending,
  }
}
