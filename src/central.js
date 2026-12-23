/* MB Studio v30 (base v25/v25.1) — Central de comando + placar manual
   + resumo do mês + pauta visual/editor de capa/funil/radar/prova
   (lógica em centralV30.js, telas em CentralV30.jsx).
   Tudo derivado de dado que a v23 já tem (CRM, propostas, calendário,
   captação) ou digitado por ele no placar. Nada de número inventado:
   sem dado, estado vazio dito com todas as letras.
   Pauta/banco/reaproveitamento moram em management[] kind 'central',
   mesmo padrão da captação (v22): sincroniza com RLS, entra no backup,
   SEM SQL novo. Placar mora no próprio post (post.placar), igual ao kit. */
import { dueLeads, followUpState, overdueDays, todayKey, formatMoney } from './leads'
import { effectiveStatus, daysUntilValid, proposalTotal } from './proposals'
import { resumoCaptacao } from './captacao'
import { toKey, addDays } from './posts'

export const CENTRAL_KIND = 'central'

export const PILARES = ['IA aplicada', 'Branding', 'Bastidor e venda', 'Nicho da fila']
export const ANGULOS = ['Dor do dono', 'Bastidor real', 'Passo a passo', 'Prova / antes e depois']

/* ---------- estado salvo (banco de ideias + reaproveitamento) ---------- */

/* v30: o item kind 'central' guarda TAMBÉM pauta visual, contexto,
   referências, rascunhos de capa, fotos do funil e radar. Regra de
   compatibilidade: centralState devolve todos os campos salvos
   (inclusive campos futuros/desconhecidos) e upsertCentral faz merge
   sobre o item anterior — salvar um campo NUNCA apaga os outros,
   nem ideas/reuseDone da v25. */
export const CENTRAL_ARRAY_FIELDS = [
  'ideas',
  'reuseDone',
  'pautaCards',
  'references',
  'coverDrafts',
  'funnelSnapshots',
  'radarItems',
]

export function centralState(management) {
  const item = (management || []).find(entry => entry.kind === CENTRAL_KIND) || {}
  const state = { ...item }
  for (const field of CENTRAL_ARRAY_FIELDS) {
    state[field] = Array.isArray(item[field]) ? item[field] : []
  }
  state.context =
    item.context && typeof item.context === 'object' && !Array.isArray(item.context)
      ? item.context
      : {}
  return state
}

export function upsertCentral(management, patch) {
  const anterior = (management || []).find(entry => entry.kind === CENTRAL_KIND)
  const atual = centralState(management)
  const item = {
    ...anterior,
    ...atual,
    ...(patch || {}),
    id: anterior?.id || crypto.randomUUID(),
    kind: CENTRAL_KIND,
    createdAt: anterior?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
  return [...(management || []).filter(entry => entry.kind !== CENTRAL_KIND), item]
}

export function novaIdeia(text, extra = {}) {
  return {
    id: crypto.randomUUID(),
    text: String(text || '').trim(),
    pillar: extra.pillar || PILARES[0],
    angle: extra.angle || '',
    format: extra.format || 'Carrossel',
    cta: extra.cta || '',
    source: extra.source || 'banco',
    createdAt: new Date().toISOString(),
  }
}

/* ---------- placar manual ---------- */

export const PLACAR_FIELDS = [
  { key: 'reach', label: 'Alcance' },
  { key: 'keywordComments', label: 'Comentários da palavra-chave' },
  { key: 'saves', label: 'Salvamentos' },
  { key: 'directs', label: 'Directs recebidos' },
  { key: 'diagnostics', label: 'Diagnósticos pedidos' },
]

export function placarDe(post) {
  const placar = post?.placar || {}
  const out = {}
  for (const field of PLACAR_FIELDS) {
    const value = Number(placar[field.key])
    out[field.key] = placar[field.key] === '' || placar[field.key] == null || Number.isNaN(value) ? null : value
  }
  out.updatedAt = placar.updatedAt || null
  return out
}

export function temPlacar(post) {
  const placar = placarDe(post)
  return PLACAR_FIELDS.some(field => placar[field.key] !== null)
}

export function postsComPlacar(posts) {
  return (posts || []).filter(post => post.status === 'Postado' && temPlacar(post))
}

/* ---------- precisa de você: fila de decisão de um toque ---------- */

function kitPronto(post) {
  return Boolean(String(post?.caption || '').trim())
}

export function precisaDeVoce({ leads = [], proposals = [], posts = [], ideas = [] } = {}, now = new Date()) {
  const today = todayKey()
  const tomorrow = toKey(addDays(now, 1))
  const items = []

  for (const lead of dueLeads(leads)) {
    const atrasado = followUpState(lead) === 'overdue'
    items.push({
      id: `followup-${lead.id}`,
      kind: 'followup',
      urgency: atrasado ? 0 : 1,
      title: `Follow-up: ${lead.name || 'lead sem nome'}`,
      detail: atrasado
        ? `Venceu há ${overdueDays(lead)} dia(s) · ${lead.stage}`
        : `Vence hoje · ${lead.stage}`,
      actionLabel: 'Abrir lead',
      target: { page: 'Leads', focusType: 'lead', focusId: lead.id },
    })
  }

  for (const proposal of proposals) {
    if (effectiveStatus(proposal) !== 'enviada') continue
    const days = daysUntilValid(proposal)
    if (days === null || days > 3) continue
    items.push({
      id: `proposta-${proposal.id}`,
      kind: 'proposta',
      urgency: days <= 0 ? 0 : 1,
      title: `Proposta vencendo: ${proposal.clientName || proposal.title || 'sem nome'}`,
      detail: `${days <= 0 ? 'Validade é hoje' : `Validade em ${days} dia(s)`} · ${formatMoney(proposalTotal(proposal))}`,
      actionLabel: 'Abrir proposta',
      target: { page: 'Propostas', focusType: 'proposal', focusId: proposal.id },
    })
  }

  for (const post of posts) {
    if (post.status === 'Postado') {
      if (!temPlacar(post)) {
        items.push({
          id: `placar-${post.id}`,
          kind: 'placar',
          urgency: 2,
          title: `Placar de 30s: ${post.title || 'post sem título'}`,
          detail: 'Postado e sem placar — alcance, palavra-chave, salvamentos, Directs',
          actionLabel: 'Preencher',
          target: { page: 'Calendário', focusType: 'post', focusId: post.id },
        })
      }
      continue
    }
    if (post.date < today) {
      items.push({
        id: `atrasado-${post.id}`,
        kind: 'post-atrasado',
        urgency: 1,
        title: `Post atrasado: ${post.title || 'sem título'}`,
        detail: `Era ${post.date.split('-').reverse().join('/')} · status ${post.status}`,
        actionLabel: 'Abrir post',
        target: { page: 'Calendário', focusType: 'post', focusId: post.id },
      })
    } else if ((post.date === today || post.date === tomorrow) && !kitPronto(post)) {
      items.push({
        id: `sem-kit-${post.id}`,
        kind: 'sem-kit',
        urgency: post.date === today ? 1 : 2,
        title: `Post ${post.date === today ? 'de hoje' : 'de amanhã'} sem kit: ${post.title || 'sem título'}`,
        detail: 'Sem legenda colada no card — cola uma vez, copia na hora de postar',
        actionLabel: 'Colar kit',
        target: { page: 'Calendário', focusType: 'post', focusId: post.id },
      })
    }
  }

  for (const lead of leads) {
    if (lead.stage !== 'Conversando') continue
    const semAcao = !lead.captacao?.proximaAcao && !lead.nextFollowUp
    if (!semAcao) continue
    items.push({
      id: `sem-acao-${lead.id}`,
      kind: 'sem-acao',
      urgency: 2,
      title: `Respondeu e parou: ${lead.name || 'lead sem nome'}`,
      detail: 'Conversando sem próximo passo nem follow-up marcado',
      actionLabel: 'Abrir lead',
      target: { page: 'Leads', focusType: 'lead', focusId: lead.id },
    })
  }

  const captacao = resumoCaptacao(leads)
  if (captacao.praAbordar > 0) {
    items.push({
      id: 'captacao-fila',
      kind: 'captacao',
      urgency: 2,
      title: `${captacao.praAbordar} na fila de captação esperando áudio`,
      detail: 'Roteiro pronto no card de cada um — a voz é tua',
      actionLabel: 'Abrir captação',
      target: { page: 'Captação' },
    })
  }

  const semAngulo = ideas.filter(idea => !idea.angle)
  if (semAngulo.length > 0) {
    items.push({
      id: 'ideias-sem-angulo',
      kind: 'ideias',
      urgency: 3,
      title: `${semAngulo.length} ideia(s) no banco esperando ângulo`,
      detail: 'Escolhe o ângulo e ela vira pauta',
      actionLabel: 'Ver pauta',
      target: { page: 'Pauta' },
    })
  }

  return items.sort((a, b) => a.urgency - b.urgency || a.title.localeCompare(b.title))
}

/* ---------- resumo do dia + estado da capivara ---------- */

export function estadoDoDia({ leads = [], posts = [], precisa = [] } = {}) {
  const today = todayKey()
  const fechouHoje = leads.some(
    lead => lead.stage === 'Fechado' && String(lead.closedAt || '').slice(0, 10) === today,
  )
  const postHoje = posts.filter(post => post.date === today && post.status !== 'Postado')
  if (fechouHoje) return { pose: 'fechou', label: 'Fechou hoje. A capivara tá comemorando.' }
  if (precisa.some(item => item.urgency === 0)) {
    return { pose: 'de-olho', label: 'Tem coisa vencida te esperando. De olho.' }
  }
  if (precisa.length > 0) return { pose: 'apontando', label: 'Fila de decisão aberta. Um toque por item.' }
  if (postHoje.length > 0) return { pose: 'apontando', label: 'Dia limpo de pendência, com post pra sair.' }
  return { pose: 'joia', label: 'Nada esperando você. Dia limpo, joia.' }
}

export function resumoDoDia({ leads = [], proposals = [], posts = [], precisa = [] } = {}) {
  const today = todayKey()
  const followUps = dueLeads(leads).length
  const abertas = proposals.filter(p => effectiveStatus(p) === 'enviada')
  const postHoje = posts.filter(post => post.date === today && post.status !== 'Postado')
  const partes = []
  if (precisa.length === 0) partes.push('Nada esperando você agora')
  else partes.push(`${precisa.length} ${precisa.length === 1 ? 'decisão esperando' : 'decisões esperando'} você`)
  if (followUps > 0) partes.push(`${followUps} follow-up(s) vencendo`)
  if (abertas.length > 0) {
    const total = abertas.reduce((sum, p) => sum + proposalTotal(p), 0)
    partes.push(`${abertas.length} proposta(s) aberta(s), ${formatMoney(total)} em negociação`)
  }
  if (postHoje.length > 0) {
    partes.push(`post de hoje: “${postHoje[0].title || 'sem título'}”${kitPronto(postHoje[0]) ? ' com kit pronto' : ' ainda sem kit'}`)
  } else {
    partes.push('nenhum post marcado pra hoje')
  }
  return `${partes.join(' · ')}.`
}

export function saudacao(now = new Date()) {
  const hour = now.getHours()
  if (hour < 6) return 'Boa madrugada'
  if (hour < 12) return 'Bom dia'
  if (hour < 18) return 'Boa tarde'
  return 'Boa noite'
}

/* ---------- pauta de hoje (sugestão dos pilares, nunca dado fingido) ---------- */

const PAUTA_BASE = [
  {
    pillar: 'IA aplicada',
    hook: 'O comando que eu digito pra IA antes de montar qualquer post',
    format: 'Carrossel',
    cta: 'IDEIA',
  },
  {
    pillar: 'Branding',
    hook: 'Sinais de que tua marca tá afastando cliente sem tu perceber',
    format: 'Carrossel',
    cta: 'SINAIS',
  },
  {
    pillar: 'Bastidor e venda',
    hook: 'Montei a prévia antes de mandar a proposta. Olha o que muda',
    format: 'Reel',
    cta: 'CLIENTE',
  },
  {
    pillar: 'Nicho da fila',
    hook: 'Se eu fosse o dono desse negócio, esse seria o primeiro post',
    format: 'Carrossel',
    cta: 'ANALISE',
  },
]

export function pautaDeHoje({ posts = [], ideas = [] } = {}, now = new Date()) {
  /* Gira pelos pilares conforme o dia da semana; ideia do banco com
     ângulo entra na frente, sugestão da casa completa — sempre rotulada. */
  const doBanco = ideas
    .filter(idea => idea.angle)
    .slice(0, 2)
    .map(idea => ({
      id: `banco-${idea.id}`,
      origem: 'Do teu banco',
      pillar: idea.pillar,
      hook: idea.text,
      angle: idea.angle,
      format: idea.format || 'Carrossel',
      cta: idea.cta || '',
      ideaId: idea.id,
    }))
  const start = now.getDay() % PAUTA_BASE.length
  const sugestoes = [0, 1, 2].map(offset => {
    const base = PAUTA_BASE[(start + offset) % PAUTA_BASE.length]
    return { id: `sugestao-${base.pillar}`, origem: 'Sugestão dos pilares', angle: '', ...base }
  })
  const jaAgendado = new Set(
    posts.filter(p => p.status !== 'Postado').map(p => String(p.title || '').toLowerCase()),
  )
  return [...doBanco, ...sugestoes]
    .filter(item => !jaAgendado.has(item.hook.toLowerCase()))
    .slice(0, 4)
}

/* ---------- novo post: roteiro por regra, portão de aprovação ---------- */

export function gerarRoteiro({ tema = '', format = 'Carrossel', cta = '', pillar = '', angle = '' } = {}) {
  const assunto = String(tema || '').trim()
  const palavra = String(cta || '').trim().toUpperCase()
  const linhas =
    format === 'Reel'
      ? [
          `GANCHO (0–2s): ${assunto} — fala a tensão primeiro, sem logo.`,
          'PROVA: mostra a tela/resultado real, sem número inventado.',
          'PASSO: um comando ou decisão por vez, na ordem que tu faz.',
          palavra
            ? `CTA: comenta “${palavra}” que eu te mando o material no Direct.`
            : 'CTA: um só, no final. Sem palavra-chave definida ainda.',
        ]
      : format === 'Stories'
        ? [
            `ABERTURA: enquete ou pergunta sobre ${assunto}.`,
            'MEIO: bastidor real em 2–3 telas, texto grande e respiro.',
            palavra
              ? `FECHO: responde aqui ou comenta “${palavra}” no post de hoje.`
              : 'FECHO: uma pergunta só, fácil de responder.',
          ]
        : [
            `CAPA: palavra dominante + ${assunto}. Personagem grande, olho pra câmera.`,
            'SLIDE 2: a dor em uma frase. Sem repetir a palavra da capa.',
            'SLIDES 3–6: um ponto por slide, com prova ou passo utilizável.',
            'PENÚLTIMO: rotina/resumo que a pessoa salva.',
            palavra
              ? `ÚLTIMO: comenta “${palavra}” e recebe o material no Direct.`
              : 'ÚLTIMO: CTA de uma ação só. Define a palavra-chave antes de postar.',
          ]
  return {
    title: assunto,
    format,
    cta: palavra,
    pillar,
    angle,
    roteiro: linhas.join('\n'),
    caption: palavra
      ? `${assunto}.\n\nSalva pra usar depois e comenta “${palavra}” que eu te mando o material completo no Direct.`
      : `${assunto}.\n\nSalva pra usar depois.`,
    pinnedComment: palavra
      ? `Comenta “${palavra}” aqui que eu te mando o material no Direct 👇`
      : '',
    directScript: palavra
      ? `Opa! Aqui tá o material do “${palavra}”: [cola o link/PDF]\nMe conta teu nicho que eu te mostro como adaptar o primeiro passo.`
      : '',
  }
}

/* ---------- cada número vira um post novo ---------- */

function mediana(values) {
  const sorted = [...values].sort((a, b) => a - b)
  if (!sorted.length) return null
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

export function cardsDeAcao(posts, reuseDone = []) {
  const comPlacar = postsComPlacar(posts)
  if (!comPlacar.length) return []
  const cards = []
  const done = new Set(reuseDone)

  const porConversa = [...comPlacar].sort(
    (a, b) =>
      (placarDe(b).directs || 0) + (placarDe(b).keywordComments || 0) -
      ((placarDe(a).directs || 0) + (placarDe(a).keywordComments || 0)),
  )
  const conversa = porConversa[0]
  const conversaTotal = (placarDe(conversa).directs || 0) + (placarDe(conversa).keywordComments || 0)
  if (conversaTotal >= 3 && !done.has(`resposta-${conversa.id}`)) {
    cards.push({
      id: `resposta-${conversa.id}`,
      kind: 'resposta',
      title: 'Criar a resposta',
      postTitle: conversa.title || 'Post sem título',
      conta: `${placarDe(conversa).keywordComments ?? 0} comentário(s) da palavra-chave + ${placarDe(conversa).directs ?? 0} Direct(s) = ${conversaTotal} conversas. Essa gente quer mais.`,
      seed: {
        tema: `Respondendo quem comentou em “${conversa.title || 'post anterior'}”`,
        format: conversa.format || 'Carrossel',
        cta: conversa.cta || '',
      },
    })
  }

  const porSalvo = [...comPlacar]
    .filter(post => (placarDe(post).saves || 0) >= 3)
    .sort((a, b) => (placarDe(b).saves || 0) - (placarDe(a).saves || 0))
  if (porSalvo.length && !done.has(`passo-${porSalvo[0].id}`)) {
    const post = porSalvo[0]
    const placar = placarDe(post)
    const taxa = placar.reach ? ` (${((placar.saves / placar.reach) * 100).toFixed(1).replace('.', ',')}% do alcance)` : ''
    cards.push({
      id: `passo-${post.id}`,
      kind: 'passo-a-passo',
      title: 'Criar o passo a passo',
      postTitle: post.title || 'Post sem título',
      conta: `${placar.saves} salvamento(s)${taxa}. Quem salva quer usar — ensina um item de cada vez.`,
      seed: {
        tema: `Passo a passo de “${post.title || 'post salvo'}”`,
        format: 'Carrossel',
        cta: post.cta || '',
      },
    })
  }

  const alcances = comPlacar.map(post => placarDe(post).reach).filter(value => value !== null)
  const med = mediana(alcances)
  if (med && alcances.length >= 3) {
    const topo = [...comPlacar].sort((a, b) => (placarDe(b).reach || 0) - (placarDe(a).reach || 0))[0]
    const alcanceTopo = placarDe(topo).reach || 0
    if (alcanceTopo >= med * 2 && !done.has(`parte2-${topo.id}`)) {
      cards.push({
        id: `parte2-${topo.id}`,
        kind: 'parte-2',
        title: 'Criar a parte 2',
        postTitle: topo.title || 'Post sem título',
        conta: `${alcanceTopo.toLocaleString('pt-BR')} de alcance, ${(alcanceTopo / med).toFixed(1).replace('.', ',')}× a mediana dos teus ${alcances.length} posts com placar (${Math.round(med).toLocaleString('pt-BR')}). O assunto pegou.`,
        seed: {
          tema: `Parte 2 de “${topo.title || 'post que rendeu'}”`,
          format: topo.format || 'Carrossel',
          cta: topo.cta || '',
        },
      })
    }
  }

  return cards.slice(0, 3)
}

/* ---------- leitura pronta em frase, com a conta embaixo ---------- */

export function leituras(posts) {
  const comPlacar = postsComPlacar(posts)
  const out = []
  if (comPlacar.length < 2) return out

  const comCta = comPlacar.filter(post => String(post.cta || '').trim())
  const semCta = comPlacar.filter(post => !String(post.cta || '').trim())
  const mediaDirects = list =>
    list.length ? list.reduce((sum, post) => sum + (placarDe(post).directs || 0), 0) / list.length : null
  if (comCta.length && semCta.length) {
    const a = mediaDirects(comCta)
    const b = mediaDirects(semCta)
    out.push({
      id: 'cta-directs',
      frase:
        a > b
          ? 'Post com palavra-chave gera mais Direct que post sem.'
          : a < b
            ? 'Por enquanto, post sem palavra-chave gerou mais Direct. Amostra pequena, confere o tema.'
            : 'Palavra-chave e sem palavra-chave empataram em Direct até aqui.',
      conta: `Média de ${a.toFixed(1).replace('.', ',')} Direct(s) em ${comCta.length} post(s) com CTA contra ${b.toFixed(1).replace('.', ',')} em ${semCta.length} sem.`,
    })
  }

  const taxaSalvo = list => {
    const validos = list.filter(post => placarDe(post).reach && placarDe(post).saves !== null)
    if (!validos.length) return null
    return {
      taxa:
        validos.reduce((sum, post) => sum + placarDe(post).saves / placarDe(post).reach, 0) /
        validos.length,
      n: validos.length,
    }
  }
  const carrosseis = taxaSalvo(comPlacar.filter(post => post.format === 'Carrossel'))
  const reels = taxaSalvo(comPlacar.filter(post => post.format === 'Reel'))
  if (carrosseis && reels) {
    const pct = value => `${(value * 100).toFixed(1).replace('.', ',')}%`
    out.push({
      id: 'salvos-formato',
      frase:
        carrosseis.taxa >= reels.taxa
          ? 'Quem vê teus carrosséis salva mais que quem vê teus Reels.'
          : 'Quem vê teus Reels salva mais que quem vê teus carrosséis.',
      conta: `Salvamento sobre alcance: carrossel ${pct(carrosseis.taxa)} (${carrosseis.n} post(s)), Reel ${pct(reels.taxa)} (${reels.n} post(s)).`,
    })
  }

  const diagnosticos = comPlacar.reduce((sum, post) => sum + (placarDe(post).diagnostics || 0), 0)
  if (diagnosticos > 0) {
    out.push({
      id: 'diagnosticos',
      frase: 'Conteúdo já virou pedido de diagnóstico. É esse o funil.',
      conta: `${diagnosticos} diagnóstico(s) somando ${comPlacar.length} post(s) com placar preenchido.`,
    })
  }

  return out
}

/* ---------- resumo do mês: conteúdo + venda ---------- */

export function resumoDoMes({ posts = [], leads = [], proposals = [] } = {}, monthKey) {
  const noMes = key => String(key || '').slice(0, 7) === monthKey
  const postados = posts.filter(post => post.status === 'Postado' && noMes(post.date))
  const comPlacar = postados.filter(temPlacar)
  const soma = field =>
    comPlacar.reduce((sum, post) => sum + (placarDe(post)[field] || 0), 0)
  const leadsNoMes = leads.filter(lead => noMes(String(lead.createdAt || '').slice(0, 10)))
  const fechados = leads.filter(
    lead => lead.stage === 'Fechado' && noMes(String(lead.closedAt || '').slice(0, 10)),
  )
  const propostasEnviadas = proposals.filter(p => noMes(String(p.sentAt || '').slice(0, 10)))
  const propostasAprovadas = proposals.filter(
    p => effectiveStatus(p) === 'aprovada' && noMes(String(p.approvedAt || '').slice(0, 10)),
  )
  const valorAprovado = propostasAprovadas.reduce(
    (sum, p) => sum + (Number(p.approvedValue ?? proposalTotal(p)) || 0),
    0,
  )
  const melhor = [...comPlacar].sort(
    (a, b) =>
      (placarDe(b).directs || 0) + (placarDe(b).keywordComments || 0) -
      ((placarDe(a).directs || 0) + (placarDe(a).keywordComments || 0)),
  )[0]
  return {
    monthKey,
    postsPostados: postados.length,
    postsComPlacar: comPlacar.length,
    alcance: soma('reach'),
    keywordComments: soma('keywordComments'),
    saves: soma('saves'),
    directs: soma('directs'),
    diagnostics: soma('diagnostics'),
    leadsNovos: leadsNoMes.length,
    fechados: fechados.length,
    propostasEnviadas: propostasEnviadas.length,
    propostasAprovadas: propostasAprovadas.length,
    valorAprovado,
    melhorPost: melhor
      ? {
          title: melhor.title || 'Post sem título',
          conversas: (placarDe(melhor).directs || 0) + (placarDe(melhor).keywordComments || 0),
        }
      : null,
    vazio:
      postados.length === 0 &&
      leadsNoMes.length === 0 &&
      propostasEnviadas.length === 0 &&
      propostasAprovadas.length === 0,
  }
}

export function mesesRecentes(quantidade = 6, now = new Date()) {
  return Array.from({ length: quantidade }, (_, offset) => {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1)
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    const label = date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
    return { key, label: label.charAt(0).toUpperCase() + label.slice(1) }
  })
}
