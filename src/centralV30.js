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

/* Banco de 40 capas REAIS aprovadas (01–20 v5, 19/12, a 03 é a capa da
   final-v10 aprovada). Metadados aqui (leves, sempre carregados);
   as imagens otimizadas moram em capasBanco20.js e só entram por
   import dinâmico quando a criação abre — PWA não carrega 1,6 MB
   à toa na abertura. Tema/palavra/CTA do índice do banco. */
const POSES = ['apontando', 'pensando', 'de-olho', 'joia', 'fechou', 'entediado']

export const BANCO20_CAPAS = [
  { n: 1, coverId: 'capa-01-sinais', slug: 'sinais', pillar: 'Branding', dominantWord: '7 SINAIS', subtitle: 'de que sua marca afasta clientes.', cta: 'SINAIS', category: 'Branding', bg: '#F2F0EB', accent: '#D8FF3E', title: '7 sinais de que a marca afasta quem ia comprar', angle: 'Olha o nº 3' },
  { n: 2, coverId: 'capa-02-ia-24h', slug: 'ia-24h', pillar: 'IA aplicada', dominantWord: 'IA 24H', subtitle: 'O que delego. E o que nunca delego.', cta: 'ZEZINHO', category: 'IA na prática', bg: '#0A0A0A', accent: '#D8FF3E', title: 'O que o Matheus delega pra IA (e o que nunca delega)', angle: 'Bastidor real' },
  { n: 3, coverId: 'capa-03-5-prompts', slug: '5-prompts', pillar: 'IA aplicada', dominantWord: '5 PROMPTS', subtitle: 'de IA para destravar sua criação de conteúdo.', cta: 'IDEIA', category: 'IA na prática', bg: '#D8FF3E', accent: '#0A0A0A', title: '5 prompts de IA para destravar sua criação de conteúdo', angle: 'Copia e cola' },
  { n: 4, coverId: 'capa-04-tutorial-capa', slug: 'tutorial-capa', pillar: 'Branding', dominantWord: 'TUTORIAL', subtitle: 'de capa que para o dedo.', cta: 'TUTORIAL', category: 'Design', bg: '#0A0A0A', accent: '#D8FF3E', title: 'Passo a passo da capa que para o dedo', angle: 'Sem ser designer' },
  { n: 5, coverId: 'capa-05-advocacia', slug: 'advocacia', pillar: 'Nicho da fila', dominantWord: 'ADVOCACIA', subtitle: 'Conteúdo que atrai clientes sem parecer panfleto.', cta: 'ADVOCACIA', category: 'Nicho', bg: '#D8FF3E', accent: '#0A0A0A', title: 'Conteúdo pra advogado que traz cliente sem parecer panfleto', angle: 'Com IA + marca' },
  { n: 6, coverId: 'capa-06-tendencias-2027', slug: 'tendencias-2027', pillar: 'Branding', dominantWord: '2027', subtitle: 'Tendências de marca e IA para sair na frente.', cta: 'FUTURO', category: 'Tendências', bg: '#F2F0EB', accent: '#D8FF3E', title: 'O que muda em marca e IA em 2027', angle: 'Leitura, sem bola de cristal' },
  { n: 7, coverId: 'capa-07-capas-ia', slug: 'capas-ia', pillar: 'IA aplicada', dominantWord: 'CAPAS', subtitle: 'com IA e acabamento profissional.', cta: 'CAPA', category: 'IA na prática', bg: '#0A0A0A', accent: '#D8FF3E', title: 'Prompts pra gerar capa de post com cara profissional', angle: 'Copia e cola' },
  { n: 8, coverId: 'capa-08-prospeccao', slug: 'prospeccao', pillar: 'Bastidor e venda', dominantWord: 'CLIENTE', subtitle: 'Minha prospecção semanal, sem robô.', cta: 'CLIENTE', category: 'Vendas', bg: '#D8FF3E', accent: '#0A0A0A', title: 'Como prospectar cliente novo toda semana, com voz e sem robô', angle: 'Áudio, não robô' },
  { n: 9, coverId: 'capa-09-feed-alinhado', slug: 'feed-alinhado', pillar: 'Branding', dominantWord: 'FEED', subtitle: 'alinhado passa confiança logo de cara.', cta: 'FEED', category: 'Branding', bg: '#F2F0EB', accent: '#D8FF3E', title: 'Feed como vitrine que passa confiança de cara', angle: 'Antes de postar' },
  { n: 10, coverId: 'capa-10-arquitetura', slug: 'arquitetura', pillar: 'Nicho da fila', dominantWord: 'PROJETO', subtitle: 'Conteúdo que vende, não só mostra obras.', cta: 'PROJETO', category: 'Nicho', bg: '#D8FF3E', accent: '#0A0A0A', title: 'Posts que vendem projeto, não só mostram obra', angle: 'Prompts do nicho' },
  { n: 11, coverId: 'capa-11-corretor', slug: 'corretor', pillar: 'Nicho da fila', dominantWord: 'IMÓVEL', subtitle: 'Conteúdo que gera visitas, não só curtidas.', cta: 'IMOVEL', category: 'Nicho', bg: '#F2F0EB', accent: '#D8FF3E', title: 'Post de imóvel que gera visita, não só curtida', angle: 'Roteiro pronto' },
  { n: 12, coverId: 'capa-12-clinica', slug: 'clinica', pillar: 'Nicho da fila', dominantWord: 'AGENDA', subtitle: 'Conteúdo que gera conversas no Direct.', cta: 'AGENDA', category: 'Nicho', bg: '#D8FF3E', accent: '#0A0A0A', title: 'Conteúdo pra clínica que gera conversa no Direct, sem desconto', angle: 'Sem desconto' },
  { n: 13, coverId: 'capa-13-escola', slug: 'escola', pillar: 'Nicho da fila', dominantWord: 'MATRÍCULA', subtitle: 'Atraia alunos mostrando o dia a dia real.', cta: 'MATRICULA', category: 'Nicho', bg: '#0A0A0A', accent: '#D8FF3E', title: 'Escola pequena enchendo turma mostrando o dia a dia real', angle: 'Dono presente' },
  { n: 14, coverId: 'capa-14-marca-barata', slug: 'marca-barata', pillar: 'Branding', dominantWord: 'MARCA BARATA', subtitle: 'Sai cara. Veja onde está o custo.', cta: 'MARCA', category: 'Branding', bg: '#0A0A0A', accent: '#D8FF3E', title: 'O custo escondido da marca barata', angle: 'Faz a conta' },
  { n: 15, coverId: 'capa-15-site-que-vende', slug: 'site-que-vende', pillar: 'Bastidor e venda', dominantWord: '5 AJUSTES', subtitle: 'para seu site vender, não só existir.', cta: 'SITE', category: 'Vendas', bg: '#F2F0EB', accent: '#D8FF3E', title: 'Site bonito que não vende: 5 ajustes', angle: 'Checklist' },
  { n: 16, coverId: 'capa-16-antes-depois', slug: 'antes-depois', pillar: 'Branding', dominantWord: 'DEPOIS', subtitle: 'O que muda quando a apresentação acerta.', cta: 'ANTES', category: 'Branding', bg: '#D8FF3E', accent: '#0A0A0A', title: 'Mesma oferta, apresentação diferente', angle: 'Olha a diferença' },
  { n: 17, coverId: 'capa-17-bastidor', slug: 'bastidor', pillar: 'Bastidor e venda', dominantWord: 'BASTIDOR', subtitle: 'Uma semana na MB: IA, clientes e conteúdo.', cta: 'BASTIDOR', category: 'Bastidor', bg: '#0A0A0A', accent: '#D8FF3E', title: 'Uma semana real de MB, sem filtro', angle: 'Sem filtro' },
  { n: 18, coverId: 'capa-18-erros-perfil', slug: 'erros-perfil', pillar: 'Branding', dominantWord: '5 ERROS', subtitle: 'no perfil que afastam clientes antes do Direct.', cta: 'ERROS', category: 'Branding', bg: '#F2F0EB', accent: '#D8FF3E', title: '5 erros que afastam cliente antes do Direct', angle: 'O nº 2 é clássico' },
  { n: 19, coverId: 'capa-19-checklist-perfil', slug: 'checklist-perfil', pillar: 'Branding', dominantWord: 'PERFIL', subtitle: 'Bio, capa e destaques: o essencial para vender.', cta: 'PERFIL', category: 'Checklist', bg: '#D8FF3E', accent: '#0A0A0A', title: 'Perfil que vende em 15 minutos de ajuste', angle: 'Salva pra fazer' },
  { n: 20, coverId: 'capa-20-diagnostico', slug: 'diagnostico', pillar: 'Bastidor e venda', dominantWord: 'ANÁLISE', subtitle: 'O que vejo no seu perfil — e por onde começar.', cta: 'ANALISE', category: 'Diagnóstico', bg: '#0A0A0A', accent: '#D8FF3E', title: 'O que o Matheus analisa no diagnóstico gratuito do perfil', angle: 'No Direct' },
  { n: 21, coverId: 'capa-21-preco', slug: 'preco', pillar: 'Bastidor e venda', dominantWord: '3 FRASES', subtitle: 'para falar de preço sem pedir desculpa.', cta: 'PRECO', category: 'Vendas', bg: '#0A0A0A', accent: '#D8FF3E', title: 'Falar de preço sem travar e sem pedir desculpa', angle: 'Sem travar' },
  { n: 22, coverId: 'capa-22-whatsapp', slug: 'whatsapp', pillar: 'Bastidor e venda', dominantWord: '5 MENSAGENS', subtitle: 'que fazem a conversa andar.', cta: 'ZAP', category: 'Vendas', bg: '#D8FF3E', accent: '#0A0A0A', title: 'Mensagens de WhatsApp que fazem a conversa andar', angle: 'Copia e adapta' },
  { n: 23, coverId: 'capa-23-prova-social', slug: 'prova-social', pillar: 'Branding', dominantWord: '4 PROVAS', subtitle: 'sociais que ajudam o cliente a decidir.', cta: 'PROVA', category: 'Branding', bg: '#F2F0EB', accent: '#D8FF3E', title: 'Prova social honesta que ajuda o cliente a decidir', angle: 'Confiança' },
  { n: 24, coverId: 'capa-24-stories', slug: 'stories', pillar: 'IA aplicada', dominantWord: '7 STORIES', subtitle: 'para vender sem parecer chato.', cta: 'STORY', category: 'Conteúdo', bg: '#0A0A0A', accent: '#D8FF3E', title: 'Sequência de stories pra vender sem parecer chato', angle: 'Todo dia' },
  { n: 25, coverId: 'capa-25-gancho-reel', slug: 'gancho-reel', pillar: 'IA aplicada', dominantWord: '3 GANCHOS', subtitle: 'de Reel que param o dedo.', cta: 'GANCHO', category: 'Conteúdo', bg: '#D8FF3E', accent: '#0A0A0A', title: 'Primeiros segundos de Reel que param o dedo', angle: 'Primeiros segundos' },
  { n: 26, coverId: 'capa-26-legenda', slug: 'legenda', pillar: 'IA aplicada', dominantWord: '5 LEGENDAS', subtitle: 'prontas para ajustar ao teu nicho.', cta: 'LEGENDA', category: 'Conteúdo', bg: '#F2F0EB', accent: '#D8FF3E', title: 'Legendas prontas pra adaptar ao nicho', angle: 'Copia e adapta' },
  { n: 27, coverId: 'capa-27-oferta', slug: 'oferta', pillar: 'Bastidor e venda', dominantWord: '1 OFERTA', subtitle: 'clara vale mais que dez serviços soltos.', cta: 'OFERTA', category: 'Vendas', bg: '#0A0A0A', accent: '#D8FF3E', title: 'Oferta clara vale mais que dez serviços soltos', angle: 'Clareza' },
  { n: 28, coverId: 'capa-28-nicho', slug: 'nicho', pillar: 'Branding', dominantWord: 'NICHO', subtitle: 'quem fala com todo mundo, some no feed.', cta: 'NICHO', category: 'Branding', bg: '#D8FF3E', accent: '#0A0A0A', title: 'Escolher um público pra ser lembrado por ele', angle: 'Foco' },
  { n: 29, coverId: 'capa-29-diferenca', slug: 'diferenca', pillar: 'Branding', dominantWord: 'DIFERENÇA', subtitle: '3 jeitos de sair do igual.', cta: 'DIFERENCA', category: 'Branding', bg: '#F2F0EB', accent: '#D8FF3E', title: 'Se diferenciar sem baixar preço', angle: 'Sem baixar preço' },
  { n: 30, coverId: 'capa-30-logo', slug: 'logo', pillar: 'Branding', dominantWord: 'LOGO', subtitle: 'bonito não é marca pronta.', cta: 'LOGO', category: 'Branding', bg: '#0A0A0A', accent: '#D8FF3E', title: 'Logo bonito não é marca pronta', angle: 'Só o desenho?' },
  { n: 31, coverId: 'capa-31-sistema-visual', slug: 'sistema-visual', pillar: 'Branding', dominantWord: 'SISTEMA', subtitle: 'visual que o cliente reconhece de longe.', cta: 'SISTEMA', category: 'Branding', bg: '#D8FF3E', accent: '#0A0A0A', title: 'Sistema visual que o cliente reconhece de longe', angle: 'Reconhecível' },
  { n: 32, coverId: 'capa-32-cores', slug: 'cores', pillar: 'Branding', dominantWord: '3 CORES', subtitle: 'que viram a cara da tua marca.', cta: 'CORES', category: 'Branding', bg: '#F2F0EB', accent: '#D8FF3E', title: 'Paleta enxuta que vira assinatura da marca', angle: 'Assinatura' },
  { n: 33, coverId: 'capa-33-audio', slug: 'audio', pillar: 'Bastidor e venda', dominantWord: 'ÁUDIO', subtitle: 'a mensagem que texto frio não entrega.', cta: 'AUDIO', category: 'Vendas', bg: '#0A0A0A', accent: '#D8FF3E', title: 'Mensagem de voz que aproxima mais que texto frio', angle: 'Voz que aproxima' },
  { n: 34, coverId: 'capa-34-foto-celular', slug: 'foto-celular', pillar: 'Branding', dominantWord: 'FOTO BOA', subtitle: 'sem estúdio e sem filtro pesado.', cta: 'FOTO', category: 'Design', bg: '#D8FF3E', accent: '#0A0A0A', title: 'Foto profissional com celular, sem estúdio', angle: 'Com celular' },
  { n: 35, coverId: 'capa-35-direct', slug: 'direct', pillar: 'Bastidor e venda', dominantWord: 'DIRECT', subtitle: '4 respostas para não perder a conversa.', cta: 'DIRECT', category: 'Vendas', bg: '#F2F0EB', accent: '#D8FF3E', title: 'Responder lead no Direct sem perder a conversa', angle: 'Lead no Direct' },
  { n: 36, coverId: 'capa-36-retorno', slug: 'retorno', pillar: 'Bastidor e venda', dominantWord: 'RETORNO', subtitle: 'follow-up leve que reabre conversa.', cta: 'RETORNO', category: 'Vendas', bg: '#0A0A0A', accent: '#D8FF3E', title: 'Follow-up leve que reabre conversa sem virar cobrança', angle: 'Sem cobrança' },
  { n: 37, coverId: 'capa-37-proposta', slug: 'proposta', pillar: 'Bastidor e venda', dominantWord: 'PROPOSTA', subtitle: 'que o cliente entende e responde.', cta: 'PROPOSTA', category: 'Vendas', bg: '#F2F0EB', accent: '#D8FF3E', title: 'Proposta que o cliente entende e responde', angle: 'Clara e direta' },
  { n: 38, coverId: 'capa-38-calendario-30', slug: 'calendario-30', pillar: 'IA aplicada', dominantWord: '30 DIAS', subtitle: 'de conteúdo planejado sem travar.', cta: 'CALENDARIO', category: 'Conteúdo', bg: '#0A0A0A', accent: '#D8FF3E', title: 'Planejar um mês de conteúdo em uma tarde', angle: 'Uma tarde' },
  { n: 39, coverId: 'capa-39-pousada', slug: 'pousada', pillar: 'Nicho da fila', dominantWord: 'POUSADA', subtitle: 'reserva direta sem depender só de portal.', cta: 'POUSADA', category: 'Nicho', bg: '#0A0A0A', accent: '#D8FF3E', title: 'Pousada com reserva direta sem depender só de portal', angle: 'Para pousadas' },
  { n: 40, coverId: 'capa-40-restaurante', slug: 'restaurante', pillar: 'Nicho da fila', dominantWord: 'MESA CHEIA', subtitle: 'post que ajuda a encher o fim de semana.', cta: 'MESA', category: 'Nicho', bg: '#D8FF3E', accent: '#0A0A0A', title: 'Restaurante com post que ajuda a encher o fim de semana', angle: 'Para restaurantes' },
]

export function capaBanco20(coverId) {
  return BANCO20_CAPAS.find(capa => capa.coverId === coverId) || null
}

/* Capa real de um card/draft/post: coverId salvo ou, pra decisão
   antiga da direção (originId banco20-N), a capa de mesmo número —
   decisão salva antes desta versão ganha a imagem sem migrar dado. */
export function coverIdDe(item) {
  if (!item) return ''
  if (capaBanco20(item.coverId)) return item.coverId
  const origem = String(item.originId || item.id || '').match(/^banco20-(\d+)$/)
  if (origem) return BANCO20_CAPAS[Number(origem[1]) - 1]?.coverId || ''
  return ''
}

export function banco20Cards() {
  return BANCO20_CAPAS.map(capa => ({
    id: `banco20-${capa.n}`,
    coverId: capa.coverId,
    title: capa.title,
    subtitle: capa.subtitle,
    pillar: capa.pillar,
    format: 'Carrossel',
    cta: capa.cta,
    angle: capa.angle,
    pose: 'apontando',
    bg: capa.bg,
    accent: capa.accent,
    dominantWord: capa.dominantWord,
    status: 'novo',
    source: 'Banco de 40 capas · capa real aprovada',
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
    coverId: capaBanco20(partial.coverId) ? partial.coverId : coverIdDe(partial),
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
    coverId: capaBanco20(partial.coverId) ? partial.coverId : coverIdDe(partial),
    coverMode: partial.coverMode === 'css' ? 'css' : 'real',
    showOverlay: Boolean(partial.showOverlay),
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
