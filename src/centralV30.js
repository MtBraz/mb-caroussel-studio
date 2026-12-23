/* MB Studio v30 — lógica pura da pauta visual, editor de capa, funil,
   radar e prova de conteúdo. Tudo mora no MESMO item management
   kind 'central' (sem SQL novo) e nada aqui inventa número, notícia
   ou pesquisa: sem dado real/importado, estado vazio honesto.
   Este arquivo não importa React nem assets — é testável em Node. */
import { PILARES, placarDe, postsComPlacar } from './central'

export const PAUTA_STATUS = ['novo', 'salvo', 'aprovado', 'descartado']
export const COVER_BG = ['#0A0A0A', '#F2F0EB', '#D8FF3E', '#1C1C1C', '#FFFFFF']
export const COVER_ACCENT = ['#D8FF3E', '#0A0A0A', '#F2F0EB', '#4D6B00']
/* Foto em dataURL dentro do jsonb: acima disto não salva no estado
   (só fica na sessão do editor) pra não estourar nuvem/backup. */
export const MAX_PHOTO_DATAURL = 700000

export const CONTEXTO_PADRAO = {
  nicho: '',
  publico: '',
  oferta: '',
  tom: '',
  pilares: '',
  cta: '',
  restricoes: '',
}

function id() {
  return globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export function hojeKey(now = new Date()) {
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${m}-${d}`
}

export function somarDiasKey(key, dias) {
  const [y, m, d] = String(key).split('-').map(Number)
  const date = new Date(y, (m || 1) - 1, (d || 1) + dias)
  return hojeKey(date)
}

export function diasEntre(deKey, ateKey) {
  const parse = key => {
    const [y, m, d] = String(key || '').slice(0, 10).split('-').map(Number)
    return Date.UTC(y || 1970, (m || 1) - 1, d || 1)
  }
  return Math.round((parse(ateKey) - parse(deKey)) / 86400000)
}

export function formatarData(key) {
  const clean = String(key || '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean || 'sem data'
  return clean.split('-').reverse().join('/')
}

/* Frescor/validade visíveis: sempre a partir de datas salvas. */
export function frescor(item, now = new Date()) {
  const today = hojeKey(now)
  const base = String(item?.createdAt || item?.date || '').slice(0, 10)
  const idade = base ? diasEntre(base, today) : null
  const validade = item?.validUntil || ''
  const vencido = Boolean(validade && validade < today)
  const venceEm = validade ? diasEntre(today, validade) : null
  return {
    idadeDias: idade,
    idadeLabel:
      idade === null ? 'sem data de origem'
      : idade <= 0 ? 'de hoje'
      : idade === 1 ? 'de ontem'
      : `há ${idade} dias`,
    vencido,
    validadeLabel: !validade
      ? 'sem validade definida'
      : vencido
        ? `venceu em ${formatarData(validade)}`
        : venceEm === 0
          ? 'vale até hoje'
          : `vale até ${formatarData(validade)} (${venceEm} dia(s))`,
  }
}

/* Palavra dominante da capa: campo salvo ou a palavra mais forte do
   título (maior, sem pontuação) — regra simples e previsível. */
export function palavraDominante(titulo, salva = '') {
  const manual = String(salva || '').trim()
  if (manual) return manual.toUpperCase()
  const palavras = String(titulo || '')
    .replace(/[“”"']/g, '')
    .split(/\s+/)
    .map(p => p.replace(/[.,!?;:()]/g, ''))
    .filter(p => p.length >= 3)
  if (!palavras.length) return 'MB'
  return [...palavras].sort((a, b) => b.length - a.length)[0].toUpperCase()
}

/* Banco de 20 capas como DIREÇÃO/temas (não são os PNGs, não é pauta
   pesquisada): capa é gerada em CSS na hora, com capivara existente.
   Rotulado na tela como direção da casa, validade atemporal. */
const BANCO20_TEMAS = [
  ['IA aplicada', 'Carrossel', 'IDEIA', '5 comandos de IA que destravam teu post em 10 minutos'],
  ['IA aplicada', 'Carrossel', 'PROMPT', 'O prompt que eu uso antes de escrever qualquer legenda'],
  ['IA aplicada', 'Reel', 'IDEIA', 'Pare de pedir post pra IA do jeito errado'],
  ['IA aplicada', 'Carrossel', 'ROTEIRO', 'IA monta o roteiro, quem decide o gancho sou eu'],
  ['Branding', 'Carrossel', 'SINAIS', 'Sinais de que tua marca afasta cliente sem tu perceber'],
  ['Branding', 'Carrossel', 'MARCA', 'Logo bonita não salva marca sem posicionamento'],
  ['Branding', 'Reel', 'SINAIS', 'Tua bio tá espantando quem queria te contratar'],
  ['Branding', 'Carrossel', 'CLIENTE', 'O cliente decide na prévia, não na proposta'],
  ['Bastidor e venda', 'Reel', 'CLIENTE', 'Montei a prévia antes da proposta. Olha o que muda'],
  ['Bastidor e venda', 'Carrossel', 'BASTIDOR', 'Bastidor real: do áudio de prospecção ao fechamento'],
  ['Bastidor e venda', 'Carrossel', 'VENDA', 'Follow-up sem parecer chato: o que eu mando'],
  ['Bastidor e venda', 'Reel', 'AUDIO', 'Por que eu prospecto por áudio e não por texto'],
  ['Nicho da fila', 'Carrossel', 'ANALISE', 'Se eu fosse dono desse negócio, esse seria o 1º post'],
  ['Nicho da fila', 'Carrossel', 'NICHO', '3 posts que todo negócio local devia ter fixados'],
  ['Nicho da fila', 'Reel', 'ANALISE', 'Analisei o perfil de um prospect ao vivo'],
  ['Nicho da fila', 'Carrossel', 'SITE', 'Teu Instagram vende, mas pra onde o cliente clica?'],
  ['IA aplicada', 'Stories', 'IDEIA', 'Enquete: tu usa IA pra criar ou só pra travar menos?'],
  ['Branding', 'Stories', 'SINAIS', 'Caixinha: manda teu @ que eu aponto 1 sinal da marca'],
  ['Bastidor e venda', 'Stories', 'BASTIDOR', 'Hoje tem prospecção: acompanha a fila comigo'],
  ['Nicho da fila', 'Stories', 'NICHO', 'Qual nicho eu analiso amanhã? Vota aqui'],
]

const POSES = ['apontando', 'pensando', 'de-olho', 'joia', 'fechou', 'entediado']

export function banco20Cards() {
  return BANCO20_TEMAS.map(([pillar, format, cta, title], i) => ({
    id: `banco20-${i + 1}`,
    title,
    subtitle: '',
    pillar,
    format,
    cta,
    angle: '',
    pose: POSES[i % POSES.length],
    bg: COVER_BG[i % 3],
    accent: i % 3 === 2 ? '#0A0A0A' : '#D8FF3E',
    status: 'novo',
    source: 'Banco de 20 capas · direção da casa (tema, não pesquisa)',
    createdAt: '',
    validUntil: '',
    direcao: true,
  }))
}

export function novoCardPauta(partial = {}, now = new Date()) {
  const today = hojeKey(now)
  return {
    id: partial.id || id(),
    title: String(partial.title || partial.hook || partial.text || '').trim(),
    subtitle: String(partial.subtitle || '').trim(),
    pillar: partial.pillar || PILARES[0],
    format: partial.format || 'Carrossel',
    cta: String(partial.cta || '').trim().toUpperCase(),
    angle: partial.angle || '',
    pose: POSES.includes(partial.pose) ? partial.pose : 'apontando',
    bg: partial.bg || '#0A0A0A',
    accent: partial.accent || '#D8FF3E',
    dominantWord: partial.dominantWord || '',
    status: PAUTA_STATUS.includes(partial.status) ? partial.status : 'novo',
    source: partial.source || 'Manual',
    url: partial.url || '',
    createdAt: partial.createdAt || now.toISOString(),
    validUntil: partial.validUntil || somarDiasKey(today, 14),
    decidedAt: partial.decidedAt || null,
    originId: partial.originId || '',
  }
}

/* Aprendizado simples e transparente: conta decisões salvas por
   pilar e formato. Score = aprovados+salvos − descartados. Sem
   decisão, score zero e a ordem é a de origem — dito na tela. */
export function aprendizadoPauta(cards = []) {
  const porPilar = {}
  const porFormato = {}
  let decisoes = 0
  for (const card of cards) {
    if (!['salvo', 'aprovado', 'descartado'].includes(card.status)) continue
    decisoes += 1
    const peso = card.status === 'descartado' ? -1 : 1
    for (const [mapa, chave] of [[porPilar, card.pillar || 'Sem pilar'], [porFormato, card.format || 'Sem formato']]) {
      mapa[chave] = mapa[chave] || { chave, salvo: 0, aprovado: 0, descartado: 0, score: 0 }
      mapa[chave][card.status] += 1
      mapa[chave].score += peso
    }
  }
  const ordenar = mapa => Object.values(mapa).sort((a, b) => b.score - a.score || a.chave.localeCompare(b.chave))
  return { decisoes, porPilar: ordenar(porPilar), porFormato: ordenar(porFormato) }
}

export function scoreCard(card, aprendizado) {
  const pilar = aprendizado.porPilar.find(item => item.chave === card.pillar)?.score || 0
  const formato = aprendizado.porFormato.find(item => item.chave === card.format)?.score || 0
  return pilar + formato
}

export function ordenarFeed(cards, aprendizado) {
  return [...cards].sort(
    (a, b) =>
      scoreCard(b, aprendizado) - scoreCard(a, aprendizado) ||
      String(b.createdAt || '').localeCompare(String(a.createdAt || '')) ||
      a.title.localeCompare(b.title),
  )
}

/* Importação colada: JSON (array ou {cards|items|pauta:[...]}) ou
   lista, uma pauta por linha: Título | Pilar | Formato | CTA.
   Linha sem título é ignorada e contada — nada entra escondido. */
export function parseImportPauta(texto, now = new Date()) {
  const raw = String(texto || '').trim()
  if (!raw) return { cards: [], ignoradas: 0, erro: 'Nada colado ainda.' }
  if (raw.startsWith('[') || raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw)
      const lista = Array.isArray(parsed) ? parsed : parsed.cards || parsed.items || parsed.pauta || []
      if (!Array.isArray(lista)) return { cards: [], ignoradas: 0, erro: 'JSON sem lista de pautas (cards/items/pauta).' }
      const cards = []
      let ignoradas = 0
      for (const item of lista) {
        const card = novoCardPauta(
          { ...item, source: item?.source || `Importado por você em ${formatarData(hojeKey(now))}` },
          now,
        )
        if (card.title) cards.push(card)
        else ignoradas += 1
      }
      return { cards, ignoradas, erro: '' }
    } catch {
      return { cards: [], ignoradas: 0, erro: 'JSON inválido. Confere as vírgulas ou cola em lista, uma pauta por linha.' }
    }
  }
  const cards = []
  let ignoradas = 0
  for (const linha of raw.split('\n')) {
    const clean = linha.replace(/^[-•*\d.)\s]+/, '').trim()
    if (!clean) continue
    const [title, pillar, format, cta] = clean.split('|').map(parte => parte?.trim())
    if (!title) { ignoradas += 1; continue }
    cards.push(novoCardPauta({
      title,
      pillar: PILARES.includes(pillar) ? pillar : PILARES[0],
      format: format || 'Carrossel',
      cta: cta || '',
      source: `Importado por você em ${formatarData(hojeKey(now))}`,
    }, now))
  }
  return { cards, ignoradas, erro: cards.length ? '' : 'Nenhuma linha com título encontrada.' }
}

export function parseImportRadar(texto, now = new Date()) {
  const raw = String(texto || '').trim()
  if (!raw) return { items: [], ignoradas: 0, erro: 'Nada colado ainda.' }
  const montar = item => novoRadarItem(item, now)
  if (raw.startsWith('[') || raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw)
      const lista = Array.isArray(parsed) ? parsed : parsed.items || parsed.radar || []
      if (!Array.isArray(lista)) return { items: [], ignoradas: 0, erro: 'JSON sem lista (items/radar).' }
      const items = []
      let ignoradas = 0
      for (const item of lista) {
        const radar = montar(item || {})
        if (radar.title) items.push(radar)
        else ignoradas += 1
      }
      return { items, ignoradas, erro: '' }
    } catch {
      return { items: [], ignoradas: 0, erro: 'JSON inválido. Confere ou cola em lista: Título | Fonte | AAAA-MM-DD | URL | relevância 1-5.' }
    }
  }
  const items = []
  let ignoradas = 0
  for (const linha of raw.split('\n')) {
    const clean = linha.replace(/^[-•*\d.)\s]+/, '').trim()
    if (!clean) continue
    const [title, source, date, url, relevance] = clean.split('|').map(parte => parte?.trim())
    if (!title) { ignoradas += 1; continue }
    items.push(montar({ title, source, date, url, relevance: Number(relevance) || 3 }))
  }
  return { items, ignoradas, erro: items.length ? '' : 'Nenhuma linha com título encontrada.' }
}

export function novoRadarItem(partial = {}, now = new Date()) {
  const today = hojeKey(now)
  const relevance = Math.min(5, Math.max(1, Number(partial.relevance) || 3))
  return {
    id: partial.id || id(),
    title: String(partial.title || '').trim(),
    source: String(partial.source || '').trim() || 'Fonte não informada',
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(partial.date || '').slice(0, 10))
      ? String(partial.date).slice(0, 10)
      : today,
    url: String(partial.url || '').trim(),
    relevance,
    note: String(partial.note || '').trim(),
    createdAt: partial.createdAt || now.toISOString(),
    validUntil: partial.validUntil || somarDiasKey(today, 7),
    convertedCardId: partial.convertedCardId || '',
  }
}

export function radarParaPauta(item, now = new Date()) {
  return novoCardPauta({
    title: item.title,
    pillar: PILARES[0],
    format: 'Carrossel',
    source: `Radar · ${item.source} · ${formatarData(item.date)}`,
    url: item.url || '',
    validUntil: item.validUntil || '',
  }, now)
}

/* ---------- funil: série só de datas que existem ---------- */

export function serieFunil({ posts = [], leads = [], proposals = [], snapshots = [] } = {}) {
  const porData = new Map()
  const linha = date => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) return null
    if (!porData.has(date)) {
      porData.set(date, {
        date, alcance: 0, conversas: 0, salvamentos: 0, diagnosticos: 0,
        postsComPlacar: 0, leadsNovos: 0, propostasEnviadas: 0,
        propostasAprovadas: 0, fechados: 0, fotoLeads: null, fotoPropostasAbertas: null,
      })
    }
    return porData.get(date)
  }
  for (const post of postsComPlacar(posts)) {
    const row = linha(post.date)
    if (!row) continue
    const placar = placarDe(post)
    row.alcance += placar.reach || 0
    row.conversas += (placar.directs || 0) + (placar.keywordComments || 0)
    row.salvamentos += placar.saves || 0
    row.diagnosticos += placar.diagnostics || 0
    row.postsComPlacar += 1
  }
  for (const lead of leads) {
    const novo = linha(String(lead.createdAt || '').slice(0, 10))
    if (novo) novo.leadsNovos += 1
    if (lead.stage === 'Fechado') {
      const fechado = linha(String(lead.closedAt || '').slice(0, 10))
      if (fechado) fechado.fechados += 1
    }
  }
  for (const proposal of proposals) {
    const enviada = linha(String(proposal.sentAt || '').slice(0, 10))
    if (enviada) enviada.propostasEnviadas += 1
    const aprovada = linha(String(proposal.approvedAt || '').slice(0, 10))
    if (aprovada) aprovada.propostasAprovadas += 1
  }
  for (const snap of snapshots) {
    const row = linha(snap.date)
    if (!row) continue
    row.fotoLeads = Number(snap.leadsTotal ?? null)
    row.fotoPropostasAbertas = Number(snap.propostasAbertas ?? null)
  }
  return [...porData.values()].sort((a, b) => a.date.localeCompare(b.date))
}

export function leiturasFunil({ posts = [], leads = [], proposals = [] } = {}) {
  const out = []
  const comPlacar = postsComPlacar(posts)
  const pct = (a, b) => `${((a / b) * 100).toFixed(1).replace('.', ',')}%`
  if (comPlacar.length) {
    const conversas = comPlacar.reduce(
      (s, p) => s + (placarDe(p).directs || 0) + (placarDe(p).keywordComments || 0), 0)
    const diagnosticos = comPlacar.reduce((s, p) => s + (placarDe(p).diagnostics || 0), 0)
    out.push({
      id: 'conversas-post',
      frase: conversas
        ? 'Teu conteúdo abre conversa. É daí que sai diagnóstico.'
        : 'Placar preenchido, mas nenhuma conversa registrada ainda.',
      conta: `${conversas} conversa(s) em ${comPlacar.length} post(s) com placar = ${(conversas / comPlacar.length).toFixed(1).replace('.', ',')} por post (n=${comPlacar.length}).`,
    })
    if (conversas > 0) {
      out.push({
        id: 'conversa-diagnostico',
        frase: diagnosticos
          ? 'Conversa vira diagnóstico numa taxa que dá pra acompanhar.'
          : 'Conversa tem, diagnóstico ainda não. Olha o roteiro do Direct.',
        conta: `${diagnosticos} diagnóstico(s) de ${conversas} conversa(s) = ${pct(diagnosticos, conversas)} (n=${comPlacar.length} posts).`,
      })
    }
  }
  const enviadas = proposals.filter(p => p.sentAt).length
  const aprovadas = proposals.filter(p => p.approvedAt).length
  if (enviadas > 0) {
    out.push({
      id: 'proposta-aprovada',
      frase: aprovadas ? 'Proposta enviada vira aprovação. Segue o ritmo.' : 'Proposta sai, aprovação ainda não veio. Follow-up é o gargalo provável.',
      conta: `${aprovadas} aprovada(s) de ${enviadas} enviada(s) com data = ${pct(aprovadas, enviadas)} (n=${enviadas}).`,
    })
  }
  const fechados = leads.filter(lead => lead.stage === 'Fechado').length
  if (leads.length > 0) {
    out.push({
      id: 'lead-fechado',
      frase: fechados ? 'Lead no CRM vira cliente. O funil fecha.' : 'CRM tem lead, fechamento ainda não. Não é falta de topo, é conversão.',
      conta: `${fechados} fechado(s) de ${leads.length} lead(s) no CRM = ${pct(fechados, leads.length)} (n=${leads.length}).`,
    })
  }
  return out
}

export function fotoDoFunil({ leads = [], propostasAbertas = 0, valorAberto = 0, posts = [] } = {}, now = new Date()) {
  const comPlacar = postsComPlacar(posts)
  return {
    date: hojeKey(now),
    leadsTotal: leads.length,
    leadsFunil: leads.filter(lead => lead.stage !== 'Fechado').length,
    fechados: leads.filter(lead => lead.stage === 'Fechado').length,
    propostasAbertas,
    valorAberto,
    postsPostados: posts.filter(post => post.status === 'Postado').length,
    postsComPlacar: comPlacar.length,
    alcanceSomado: comPlacar.reduce((s, p) => s + (placarDe(p).reach || 0), 0),
    conversasSomadas: comPlacar.reduce(
      (s, p) => s + (placarDe(p).directs || 0) + (placarDe(p).keywordComments || 0), 0),
    createdAt: now.toISOString(),
  }
}

/* ---------- pedidos prontos pro zezinho (copiar e colar) ---------- */

function blocoContexto(contexto = {}) {
  const linhas = [
    ['Nicho', contexto.nicho], ['Público', contexto.publico], ['Oferta', contexto.oferta],
    ['Tom', contexto.tom], ['Pilares', contexto.pilares], ['CTA padrão', contexto.cta],
    ['Restrições', contexto.restricoes],
  ].filter(([, valor]) => String(valor || '').trim())
  return linhas.length
    ? linhas.map(([rotulo, valor]) => `- ${rotulo}: ${String(valor).trim()}`).join('\n')
    : '- (contexto ainda não preenchido no Studio)'
}

export function pedidoPauta({ contexto = {}, aprendizado, referencias = [], aprovados = [] } = {}) {
  const gosta = aprendizado?.porPilar.filter(item => item.score > 0).map(item => item.chave)
  const evita = aprendizado?.porPilar.filter(item => item.score < 0).map(item => item.chave)
  return [
    'Zezinho, monta a pauta da semana pro @mb.desenvolvimento e me devolve em JSON pra eu colar no MB Studio (aba Pauta > Importar).',
    '',
    'Contexto salvo no Studio:',
    blocoContexto(contexto),
    '',
    `Aprendizado das minhas decisões (${aprendizado?.decisoes || 0} decisão(ões) salva(s)):`,
    `- Pilares que eu mais aprovo/salvo: ${gosta?.length ? gosta.join(', ') : 'sem sinal ainda'}`,
    `- Pilares que eu mais descarto: ${evita?.length ? evita.join(', ') : 'sem sinal ainda'}`,
    aprovados.length ? `- Já aprovados (não repetir): ${aprovados.slice(0, 8).map(c => c.title).join(' · ')}` : '',
    referencias.length
      ? `\nReferências da minha pasta:\n${referencias.slice(0, 8).map(r => `- ${r.title || r.url}${r.url ? ` (${r.url})` : ''}${r.styleNote ? ` — estilo: ${r.styleNote}` : ''}`).join('\n')}`
      : '',
    '',
    'Formato da resposta: JSON, lista de objetos {title, subtitle, pillar, format, cta, angle, source, validUntil}. Pilares válidos: ' + PILARES.join(', ') + '. Sem número inventado, sem promessa de resultado.',
  ].filter(linha => linha !== '').join('\n')
}

export function pedidoRadar({ contexto = {}, radar = [] } = {}) {
  return [
    'Zezinho, faz o radar do nicho pra mim e me devolve em JSON pra eu colar no MB Studio (aba Radar > Importar).',
    '',
    'Contexto salvo no Studio:',
    blocoContexto(contexto),
    radar.length ? `\nJá tenho no radar (não repetir): ${radar.slice(0, 8).map(item => item.title).join(' · ')}` : '',
    '',
    'Só item com fonte real: título, fonte, data (AAAA-MM-DD), URL, relevância de 1 a 5 e validade. Nada de notícia inventada — se não achou, diz que não achou.',
    'Formato: JSON, lista de {title, source, date, url, relevance, note, validUntil}.',
  ].filter(linha => linha !== '').join('\n')
}

/* ---------- rascunho de capa ---------- */

export function novoRascunhoCapa(partial = {}, now = new Date()) {
  const photo = String(partial.photo || '')
  return {
    id: partial.id || id(),
    sourceType: partial.sourceType || 'manual',
    sourceId: partial.sourceId || '',
    title: String(partial.title || '').trim(),
    subtitle: String(partial.subtitle || '').trim(),
    dominantWord: partial.dominantWord || '',
    cta: String(partial.cta || '').trim().toUpperCase(),
    bg: partial.bg || '#0A0A0A',
    accent: partial.accent || '#D8FF3E',
    pose: POSES.includes(partial.pose) ? partial.pose : 'apontando',
    /* dataURL gigante não entra no estado salvo; URL http entra. */
    photo: photo.startsWith('data:') && photo.length > MAX_PHOTO_DATAURL ? '' : photo,
    photoOmitida: Boolean(photo.startsWith('data:') && photo.length > MAX_PHOTO_DATAURL),
    updatedAt: now.toISOString(),
  }
}

export function legendaProva({ resumo = '', pauta = [], dataLabel = '' } = {}) {
  const linhas = [
    `Bastidor de hoje${dataLabel ? ` (${dataLabel})` : ''} na MB:`,
    resumo,
    pauta.length ? `\nNa pauta: ${pauta.map(item => item.title || item.hook).filter(Boolean).join(' · ')}` : '',
    '\nSem número inventado: o que tá aqui saiu do meu Studio, do placar que eu mesmo preencho.',
    'Comenta IDEIA que eu te mando o material no Direct.',
  ]
  return linhas.filter(Boolean).join('\n')
}
