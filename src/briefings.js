/* Briefing do cliente (v21) — modelo e helpers puros.
   ------------------------------------------------------------------
   Mesmo padrão de segurança do portal de aprovação (v14):
   - Link público #/briefing/TOKEN sem login; token de 32 bytes
     gerado com crypto.getRandomValues (generateToken de approvals).
   - O token PURO nunca é salvo (banco/localStorage/backup): só o
     hash SHA-256. Perdeu o link, gera outro briefing/revoga o antigo.
   - O público (anon) NÃO lê a tabela briefings: só as RPCs
     get_briefing / submit_briefing, que conferem hash, expiração e
     revogação e devolvem o mínimo (título, serviço, perguntas).
   - Resposta ÚNICA: respondeu, o link fecha para responder.
   - A resposta vira nota (vinculada ao cliente, se houver) uma única
     vez (processedAt), igual às aprovações.

   Formato do registro (coleção do dono, sincroniza como as outras):
   id, clientId, leadId, clientName, service (id), serviceLabel,
   title, questions: [{ id, label, type: 'longa'|'curta'|'escolha',
   options: [..], required }], tokenHash, expiresAt (ISO ou null),
   revoked, status ('aguardando' | 'respondido'),
   response (null | { answers: { [questionId]: texto }, name,
   respondedAt }), seenAt, processedAt, createdAt, updatedAt. */

import { generateToken, hashToken, expiryFromOption, EXPIRY_OPTIONS } from './approvals.js'

export { generateToken, hashToken, expiryFromOption, EXPIRY_OPTIONS }

export const BRIEFINGS_KEY = 'mb-carousel-briefings'

export const ANSWER_MAX = 4000
export const QUESTIONS_MAX = 30
export const LABEL_MAX = 240

export function readBriefings() {
  try {
    const parsed = JSON.parse(localStorage.getItem(BRIEFINGS_KEY))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function briefingLink(token, location = globalThis.location) {
  const base = `${location.origin}${location.pathname}`
  return `${base}#/briefing/${token}`
}

export function briefingTokenFromLocation(location = globalThis.location) {
  if (!location) return ''
  const hashMatch = String(location.hash || '').match(/^#\/briefing\/([A-Za-z0-9_-]{40,64})$/)
  if (hashMatch) return hashMatch[1]
  try {
    const query = new URLSearchParams(location.search || '').get('briefing') || ''
    if (/^[A-Za-z0-9_-]{40,64}$/.test(query)) return query
  } catch {
    /* URL estranha: sem token */
  }
  return ''
}

/* ---------- serviços e perguntas pré-preenchidas ---------- */

function q(label, type = 'longa', options = [], required = false) {
  return { id: crypto.randomUUID(), label, type, options, required }
}

const BASE_QUESTIONS = () => [
  q('Qual é o objetivo principal desse projeto? O que precisa acontecer pra você dizer "valeu a pena"?', 'longa', [], true),
  q('Quem é o seu público? (idade, região, o que essa pessoa procura)', 'longa'),
  q('Qual é o prazo ideal pra entregar? Tem alguma data que não pode passar?', 'curta'),
  q('Tem alguma referência que você ama (site, perfil, marca)? Cola os links aqui.', 'longa'),
  q('Algo que você NÃO quer de jeito nenhum? (cores, estilos, palavras, concorrente parecido demais…)', 'longa'),
]

export const BRIEFING_SERVICES = [
  {
    id: 'website',
    label: 'Website',
    questions: () => [
      q('O que a sua empresa faz, em uma frase? E qual é o diferencial dela?', 'longa', [], true),
      q('Quais páginas o site precisa ter? (início, sobre, serviços, portfólio, contato…)', 'longa', [], true),
      q('O que o visitante deve fazer no site?', 'escolha', ['Chamar no WhatsApp', 'Pedir orçamento', 'Comprar online', 'Agendar horário', 'Só conhecer a empresa'], true),
      q('Você já tem textos e fotos prontos, ou a gente cria junto?', 'escolha', ['Já tenho tudo', 'Tenho parte', 'Preciso que criem']),
      q('Já tem domínio e hospedagem? Quais são os endereços?', 'curta'),
      ...BASE_QUESTIONS(),
    ],
  },
  {
    id: 'landing-page',
    label: 'Landing page',
    questions: () => [
      q('Qual é a oferta da página? (produto/serviço, preço e o que está incluso)', 'longa', [], true),
      q('Qual é a ação principal da página?', 'escolha', ['Chamar no WhatsApp', 'Comprar agora', 'Deixar nome e telefone', 'Agendar', 'Baixar material'], true),
      q('Quais são as 3 maiores dores de quem vai comprar isso?', 'longa', [], true),
      q('Tem prova social? (depoimentos, números, clientes, antes/depois)', 'longa'),
      q('A página vai receber tráfego de onde? (anúncio, Instagram, Google…)', 'curta'),
      ...BASE_QUESTIONS(),
    ],
  },
  {
    id: 'social-media',
    label: 'Social media',
    questions: () => [
      q('Qual é o @ do perfil e o que a empresa vende?', 'curta', [], true),
      q('Qual é a meta do conteúdo nos próximos 3 meses?', 'escolha', ['Vender mais', 'Gerar leads no direct/WhatsApp', 'Ganhar autoridade', 'Crescer seguidores', 'Lançar um produto'], true),
      q('Quais produtos/serviços são o foco? Tem algum que NÃO quer divulgar?', 'longa'),
      q('Quem são 3 concorrentes ou referências do seu nicho? (cola os @)', 'longa'),
      q('Você aparece em vídeo/foto, ou prefere conteúdo sem aparecer?', 'escolha', ['Apareço sem problema', 'Apareço pouco', 'Prefiro não aparecer']),
      q('Tem fotos/vídeos do negócio pra usar, ou precisamos produzir?', 'escolha', ['Tenho bastante material', 'Tenho pouco', 'Precisamos produzir']),
      ...BASE_QUESTIONS(),
    ],
  },
  {
    id: 'identidade-visual',
    label: 'Identidade visual',
    questions: () => [
      q('Qual é o nome da marca e o que ela vende?', 'curta', [], true),
      q('Se a marca fosse uma pessoa, como ela seria? (ex.: direta e premium, divertida e popular…)', 'longa', [], true),
      q('Onde a identidade vai ser usada?', 'escolha', ['Instagram e redes sociais', 'Fachada/embalagem/impresso', 'Site e digital', 'Tudo isso'], true),
      q('Tem cores que você ama ou que são da marca hoje? E cores proibidas?', 'longa'),
      q('Já existe logo hoje? O que você gosta e o que odeia nela?', 'longa'),
      ...BASE_QUESTIONS(),
    ],
  },
  {
    id: 'ui-ux',
    label: 'UI/UX',
    questions: () => [
      q('O que é o produto? (app, sistema, site) e quem usa ele no dia a dia?', 'longa', [], true),
      q('Qual é a tarefa principal que a pessoa precisa completar sem travar?', 'longa', [], true),
      q('O que hoje mais gera reclamação ou abandono? Tem algum número disso?', 'longa'),
      q('Já existe produto no ar? Cola o link ou manda prints.', 'curta'),
      q('Tem identidade visual pronta pra seguir, ou criamos a linguagem junto?', 'escolha', ['Já tenho identidade', 'Tenho parte (logo/cores)', 'Criar do zero']),
      ...BASE_QUESTIONS(),
    ],
  },
  {
    id: 'solucoes-digitais',
    label: 'Soluções digitais',
    questions: () => [
      q('Qual problema você quer resolver? Como isso é feito hoje (na mão, planilha, outro sistema)?', 'longa', [], true),
      q('Quem vai usar a solução e quantas pessoas são?', 'curta', [], true),
      q('O que a primeira versão PRECISA fazer pra já valer a pena?', 'longa', [], true),
      q('Precisa conectar com alguma ferramenta? (WhatsApp, planilha, pagamento, outro sistema…)', 'longa'),
      ...BASE_QUESTIONS(),
    ],
  },
]

export function briefingService(id) {
  return BRIEFING_SERVICES.find(service => service.id === id) || BRIEFING_SERVICES[0]
}

export function defaultQuestions(serviceId) {
  return briefingService(serviceId).questions()
}

export function emptyQuestion() {
  return q('', 'longa')
}

/* Limpa as perguntas antes de salvar/enviar: sem label vazio, tipos
   válidos, opções só em escolha (mín. 2, senão vira curta). */
export function sanitizeQuestions(questions) {
  return (questions || [])
    .slice(0, QUESTIONS_MAX)
    .map(question => {
      const label = String(question?.label || '').trim().slice(0, LABEL_MAX)
      let type = ['longa', 'curta', 'escolha'].includes(question?.type) ? question.type : 'longa'
      const options = [...new Set((question?.options || []).map(option => String(option).trim()).filter(Boolean))].slice(0, 8)
      if (type === 'escolha' && options.length < 2) type = 'curta'
      return {
        id: question?.id || crypto.randomUUID(),
        label,
        type,
        options: type === 'escolha' ? options : [],
        required: Boolean(question?.required),
      }
    })
    .filter(question => question.label)
}

export function buildBriefing({ client, lead, serviceId, title, questions, tokenHash, expiresAt }) {
  const service = briefingService(serviceId)
  const now = new Date().toISOString()
  return {
    id: crypto.randomUUID(),
    clientId: client?.id || '',
    leadId: lead?.id || '',
    clientName: client?.name || lead?.name || 'Sem cliente',
    service: service.id,
    serviceLabel: service.label,
    title: (title || '').trim() || `Briefing — ${service.label}`,
    questions: sanitizeQuestions(questions),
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

export function briefingDisplayStatus(briefing, now = new Date()) {
  if (!briefing) return 'aguardando'
  if (briefing.status === 'respondido') return 'respondido'
  if (briefing.revoked) return 'revogado'
  if (briefing.expiresAt && new Date(briefing.expiresAt).getTime() <= now.getTime()) return 'expirado'
  return 'aguardando'
}

export const BRIEFING_STATUS_LABELS = {
  aguardando: 'Aguardando resposta',
  respondido: 'Respondido ✓',
  expirado: 'Expirado',
  revogado: 'Revogado',
}

export function unseenBriefings(briefings) {
  return (briefings || []).filter(
    briefing => briefing.status === 'respondido' && !briefing.seenAt,
  )
}

export function sortBriefings(briefings) {
  return [...(briefings || [])].sort((a, b) =>
    String(b.createdAt || '').localeCompare(String(a.createdAt || '')),
  )
}

/* Valida as respostas no navegador (o banco valida de novo na RPC):
   obrigatórias preenchidas, escolha dentro das opções, tamanho. */
export function validateAnswers(questions, answers) {
  const errors = {}
  for (const question of questions || []) {
    const value = String(answers?.[question.id] || '').trim()
    if (question.required && !value) errors[question.id] = 'Essa resposta é obrigatória.'
    else if (value.length > ANSWER_MAX) errors[question.id] = `Resposta muito longa (máx. ${ANSWER_MAX} caracteres).`
    else if (question.type === 'escolha' && value && !(question.options || []).includes(value)) {
      errors[question.id] = 'Escolhe uma das opções.'
    }
  }
  return errors
}

/* Resposta nova -> nota uma única vez (processedAt), igual aprovações.
   A nota vai vinculada ao cliente quando houver; lead/avulso também
   ganha nota (com o nome no título) pra resposta não se perder. */
export function processBriefingResponses({ briefings, notes }) {
  const pending = (briefings || []).filter(
    briefing => briefing.status === 'respondido' && briefing.response && !briefing.processedAt,
  )
  if (pending.length === 0) return null

  const now = new Date().toISOString()
  let nextNotes = notes || []
  const processedIds = new Set(pending.map(briefing => briefing.id))

  for (const briefing of pending) {
    const { answers, name, respondedAt } = briefing.response
    const when = respondedAt
      ? new Date(respondedAt).toLocaleString('pt-BR')
      : new Date(now).toLocaleString('pt-BR')
    const lines = [
      `**Briefing respondido**${name?.trim() ? ` por ${name.trim()}` : ''} em ${when}, pelo link de briefing.`,
      '',
    ]
    for (const question of briefing.questions || []) {
      const answer = String(answers?.[question.id] || '').trim()
      lines.push(`**${question.label}**`)
      lines.push(answer || '_(sem resposta)_')
      lines.push('')
    }
    lines.push(`Serviço: ${briefing.serviceLabel} · Cliente: ${briefing.clientName}`)
    nextNotes = [
      {
        id: crypto.randomUUID(),
        title: `Briefing respondido — ${briefing.clientName} (${briefing.serviceLabel})`,
        body: lines.join('\n'),
        clientId: briefing.clientId || '',
        type: 'Briefing',
        tags: ['briefing'],
        pinned: false,
        postId: '',
        createdAt: now,
        updatedAt: now,
      },
      ...nextNotes,
    ]
  }

  return {
    briefings: (briefings || []).map(briefing =>
      processedIds.has(briefing.id)
        ? { ...briefing, processedAt: now, updatedAt: now }
        : briefing,
    ),
    notes: nextNotes,
    processed: pending,
  }
}
