/* IA no Editor (v20) — motor LOCAL de templates inteligentes.
   Sem chave: tudo roda aqui, no aparelho, com bancos por nicho/pilar e as
   regras de copy da MB (1 ideia por slide, gancho com tensão, prova real
   sem inventar número, CTA com palavra-chave, *palavra* em destaque).
   Com chave própria (Configurações → IA), o AiPanel tenta a API
   OpenAI-compatible e cai pra este motor em qualquer erro.
   Funções puras e testáveis: mesmo input → mesmo output (variação por
   hash do tema, nunca Math.random). A chave mora SÓ no localStorage
   'mb-carousel-ai-key' — nunca em código, nuvem ou backup. */

export const AI_KEY_STORAGE_KEY = 'mb-carousel-ai-key'
export const AI_ENDPOINT = 'https://api.openai.com/v1/chat/completions'
export const AI_MODEL = 'gpt-4o-mini'

export const NICHES = [
  { value: 'design', label: 'Design / branding' },
  { value: 'advocacia', label: 'Advocacia' },
  { value: 'saude', label: 'Saúde / estética' },
  { value: 'comercio', label: 'Comércio / loja' },
  { value: 'gastronomia', label: 'Gastronomia' },
  { value: 'fitness', label: 'Fitness' },
  { value: 'imobiliaria', label: 'Imobiliária' },
  { value: 'generico', label: 'Genérico / outro' },
]

export const PILLARS = [
  { value: 'autoridade', label: 'Autoridade' },
  { value: 'educacao', label: 'Educação' },
  { value: 'bastidor', label: 'Bastidor' },
  { value: 'venda', label: 'Venda' },
  { value: 'relacionamento', label: 'Relacionamento' },
]

export const TONES = [
  { value: 'direto', label: 'Direto' },
  { value: 'engracado', label: 'Engraçado' },
  { value: 'premium', label: 'Premium' },
]

/* ------------------------------------------------------------------ */
/* Utilidades de texto                                                 */
/* ------------------------------------------------------------------ */

export function stripAccents(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function plainText(text) {
  return String(text || '').replace(/\*/g, '').trim()
}

export function wordsOf(text) {
  return plainText(text).split(/\s+/).filter(Boolean)
}

function hashCode(text) {
  let hash = 0
  const clean = String(text || '')
  for (let i = 0; i < clean.length; i += 1) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0
  }
  return hash
}

/* Escolhe `count` itens da lista a partir de um deslocamento estável. */
function pick(list, seedText, count) {
  if (!list.length) return []
  const start = hashCode(seedText) % list.length
  const out = []
  for (let i = 0; i < Math.min(count, list.length); i += 1) {
    out.push(list[(start + i) % list.length])
  }
  return out
}

function capitalize(text) {
  const clean = String(text || '').trim()
  return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : clean
}

function ensurePeriod(text) {
  const clean = String(text || '').trim()
  if (!clean) return clean
  return /[.!?…]$/.test(clean) ? clean : `${clean}.`
}

const STOPWORDS = new Set(
  'a o e de do da dos das em no na nos nas por pelo pela para pra com sem que se ao aos as os um uma uns umas meu minha seu sua teu tua você voce como mais muito ja já nao não ser ter vai vou isso esse essa este esta sobre entre quando onde porque por que qual quais quem também tambem só so'.split(
    ' ',
  ),
)

export function keywordsFromText(text, limit = 5) {
  const seen = new Set()
  const out = []
  for (const word of stripAccents(text).replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/)) {
    const clean = word.replace(/^-+|-+$/g, '')
    if (clean.length < 4 || STOPWORDS.has(clean) || seen.has(clean)) continue
    seen.add(clean)
    out.push(clean)
    if (out.length >= limit) break
  }
  return out
}

/* Destaca a palavra mais forte do título com *...* (cor de destaque). */
const STRONG_WORDS =
  /^(erro|erros|nunca|pare|chega|segredo|verdade|problema|grátis|gratis|errado|certa|certo|melhor|pior|barato|barata|cara|caro|topo|zero|agora|hoje|antes|depois|sem|não|nao)$/i

export function highlightTitle(title) {
  const clean = String(title || '').trim()
  if (!clean || clean.includes('*')) return clean
  const words = clean.split(/\s+/)
  let index = words.findIndex(word => STRONG_WORDS.test(word.replace(/[?!.,:]/g, '')))
  if (index === -1) {
    // Última palavra "de peso" (≥5 letras) costuma carregar a tensão.
    for (let i = words.length - 1; i >= 0; i -= 1) {
      if (words[i].replace(/[^a-zà-ÿ]/gi, '').length >= 5) {
        index = i
        break
      }
    }
  }
  if (index === -1) index = words.length - 1
  const word = words[index]
  const match = word.match(/^([^a-zà-ÿ0-9]*)([a-zà-ÿ0-9-]+)([^a-zà-ÿ0-9]*)$/i)
  if (!match) return clean
  words[index] = `${match[1]}*${match[2]}*${match[3]}`
  return words.join(' ')
}

function shortenTitle(text, maxWords = 9) {
  const words = wordsOf(text)
  if (words.length <= maxWords) return plainText(text)
  return words.slice(0, maxWords).join(' ').replace(/[,;:]+$/, '')
}

/* ------------------------------------------------------------------ */
/* Bancos por nicho                                                    */
/* ------------------------------------------------------------------ */

const NICHE_BANKS = {
  design: {
    label: 'Design / branding',
    audience: 'quem vende um serviço bom com uma marca que parece amadora',
    pains: [
      'o cliente compara só pelo preço porque a marca não mostra valor',
      'o feed bonito não vira pedido de orçamento',
      'cada post sai com uma cara diferente e ninguém lembra da marca',
      'a logo foi feita às pressas e hoje trava o crescimento',
    ],
    desires: [
      'ser lembrado antes do concorrente',
      'cobrar pelo valor, não pela hora',
      'um feed com assinatura própria',
    ],
    hooks: [
      'Sua marca parece *barata?*',
      'Bonito virou o *mínimo*',
      'O cliente não paga pelo que ele não *enxerga*',
      'Seu feed tem cara de *template*',
      'Logo não é *identidade*',
      'Quem parece amador cobra *amador*',
    ],
    points: [
      ['Mostre o antes com honestidade', 'Print ou foto real do ponto de partida. Sem prova, vira só opinião bonita.'],
      ['Explique a decisão, não o gosto', 'Cada escolha visual responde a um problema do negócio. É isso que separa design de enfeite.'],
      ['Feche com o sistema, não com a peça', 'Logo, cor, fonte e regra de uso: é o conjunto que o cliente reconhece no feed.'],
    ],
    hashtags: ['#branding', '#identidadevisual', '#designestrategico', '#marcapessoal', '#socialmedia'],
    keywords: ['MARCA', 'LOGO', 'BRANDING', 'FEED', 'DESIGN'],
    proof: 'um antes/depois real, um print de aprovação ou a peça aplicada no mundo real',
  },
  advocacia: {
    label: 'Advocacia',
    audience: 'quem tem um problema jurídico e não sabe por onde começar',
    pains: [
      'a pessoa só procura ajuda quando o prazo já apertou',
      'o juridiquês afasta quem mais precisa entender',
      'o medo de custo faz adiar uma decisão importante',
      'informação solta na internet gera mais dúvida que certeza',
    ],
    desires: [
      'entender o próprio caso sem juridiquês',
      'saber o próximo passo com segurança',
      'evitar um prejuízo maior por falta de orientação',
    ],
    hooks: [
      'Assinar sem ler sai *caro*',
      'O prazo que ninguém te *contou*',
      'Você tem esse direito e não *sabe*',
      'Um erro aqui custa o *processo*',
      'Antes de responder, *leia isto*',
      'O detalhe que muda o *caso*',
    ],
    points: [
      ['Traduza o termo difícil', 'Explique em uma frase simples o que a lei quer dizer na prática, sem prometer resultado.'],
      ['Mostre o risco de esperar', 'Prazo, multa ou perda de direito: o custo de adiar precisa ficar concreto.'],
      ['Diga o próximo passo', 'Documento, canal ou primeira providência — um passo claro vale mais que dez avisos.'],
    ],
    hashtags: ['#advocacia', '#direitocivil', '#seusdireitos', '#advogado', '#juridico'],
    keywords: ['DIREITO', 'CASO', 'PRAZO', 'CONTRATO', 'AJUDA'],
    proof: 'um exemplo real anonimizado ou o artigo/lei citado com fonte',
  },
  saude: {
    label: 'Saúde / estética',
    audience: 'quem quer se cuidar mas tem medo de errar na escolha',
    pains: [
      'promessa milagrosa gera desconfiança em quem já tentou de tudo',
      'a pessoa não sabe diferenciar resultado real de filtro',
      'o medo de dor ou de efeito colateral trava a decisão',
      'preço sem explicação vira comparação injusta',
    ],
    desires: [
      'resultado natural, sem exagero',
      'segurança de estar em boas mãos',
      'entender o processo antes de fechar',
    ],
    hooks: [
      'Resultado natural não é *sorte*',
      'O que ninguém mostra do *procedimento*',
      'Antes de agendar, *pergunte isto*',
      'Filtro não é *resultado*',
      'O barato aqui sai *caro*',
      'Seu corpo não é *tendência*',
    ],
    points: [
      ['Mostre o processo, não só o depois', 'Avaliação, cuidado e manutenção: é o caminho que constrói confiança.'],
      ['Fale de limite com honestidade', 'Quem não deve fazer, o que não dá pra prometer. Honestidade vende mais que milagre.'],
      ['Use prova real com autorização', 'Foto real, depoimento real, bastidor real. Sem inventar número nem resultado.'],
    ],
    hashtags: ['#saude', '#estetica', '#autocuidado', '#bemestar', '#qualidadedevida'],
    keywords: ['CUIDADO', 'AVALIAÇÃO', 'RESULTADO', 'AGENDA', 'SAÚDE'],
    proof: 'um bastidor real do atendimento ou depoimento autorizado de paciente',
  },
  comercio: {
    label: 'Comércio / loja',
    audience: 'quem passa pela vitrine (ou pelo feed) e ainda não comprou',
    pains: [
      'o cliente olha, gosta e deixa pra depois — e o depois não vem',
      'promoção toda semana ensina o cliente a esperar desconto',
      'o produto bom está escondido atrás de foto fraca',
      'a loja depende de quem passa na rua porque o feed não chama',
    ],
    desires: [
      'comprar sem medo de se arrepender',
      'achar o produto certo rápido',
      'sentir que pagou um preço justo',
    ],
    hooks: [
      'Você olhou e não *levou*',
      'Preço baixo não é *oferta*',
      'O produto certo estava *escondido*',
      'Quem espera desconto perde o *melhor*',
      'Sua vitrine está *muda*',
      'Comprou errado? Foi *isto*',
    ],
    points: [
      ['Mostre o produto em uso', 'Foto real, na mão, no corpo, na casa. Contexto vende mais que fundo branco.'],
      ['Explique a diferença do preço', 'Material, garantia, troca, atendimento: o que o mais barato não entrega.'],
      ['Dê um motivo pra hoje', 'Estoque real, prazo real, condição real. Urgência inventada queima a loja.'],
    ],
    hashtags: ['#loja', '#comerciolocal', '#oferta', '#comprasonline', '#novidades'],
    keywords: ['QUERO', 'OFERTA', 'LOJA', 'CATÁLOGO', 'PREÇO'],
    proof: 'foto real do produto, print de cliente ou o estoque de verdade',
  },
  gastronomia: {
    label: 'Gastronomia',
    audience: 'quem está decidindo onde comer hoje',
    pains: [
      'o prato é ótimo, mas a foto não dá fome',
      'o cliente só lembra do restaurante no dia de promoção',
      'cardápio confuso faz pedir sempre o mesmo',
      'delivery frio derruba a avaliação de um prato bom',
    ],
    desires: [
      'matar a fome com algo que vale a foto',
      'descobrir o prato que vira favorito',
      'pedir sem medo de errar',
    ],
    hooks: [
      'Essa foto não faz *justiça*',
      'O prato que ninguém *pede*',
      'Fome não espera *cardápio*',
      'O segredo está no *ponto*',
      'Você está pedindo *errado*',
      'Chegou quente ou não *chegou*',
    ],
    points: [
      ['Mostre o preparo de verdade', 'Fogo, vapor, corte, montagem: bastidor real dá mais fome que foto produzida.'],
      ['Ensine a pedir melhor', 'Combinação, ponto, acompanhamento. Quem ensina vira referência do bairro.'],
      ['Feche com o ritual', 'Dia, horário, mesa ou delivery: o convite precisa ser concreto pra virar pedido.'],
    ],
    hashtags: ['#gastronomia', '#comidadeverdade', '#delivery', '#restaurante', '#foodlovers'],
    keywords: ['FOME', 'CARDÁPIO', 'PEDIDO', 'MESA', 'PRATO'],
    proof: 'foto/vídeo real do prato saindo, sem filtro que mude a cor da comida',
  },
  fitness: {
    label: 'Fitness',
    audience: 'quem quer resultado mas já desistiu algumas vezes',
    pains: [
      'treino copiado da internet não respeita o corpo da pessoa',
      'a motivação dura duas semanas e a rotina vence',
      'comparação com corpo de filtro gera desistência',
      'dieta impossível de manter vira culpa, não resultado',
    ],
    desires: [
      'constância sem sofrimento desnecessário',
      'resultado visível e sustentável',
      'um plano que caiba na rotina real',
    ],
    hooks: [
      'Você não falta *disciplina*',
      'Treino copiado, resultado *zero*',
      'O erro está na *rotina*',
      'Motivação não sustenta *mês*',
      'Seu corpo não é *filtro*',
      'Comece menor, dure *mais*',
    ],
    points: [
      ['Troque intensidade por constância', 'O plano que a pessoa repete vence o plano perfeito abandonado.'],
      ['Mostre ajuste, não milagre', 'Carga, descanso, comida possível: progresso real é feito de ajuste pequeno.'],
      ['Use prova real com contexto', 'Tempo, rotina e ponto de partida junto do resultado. Sem promessa de prazo igual pra todos.'],
    ],
    hashtags: ['#fitness', '#treino', '#saude', '#constancia', '#qualidadedevida'],
    keywords: ['TREINO', 'FOCO', 'ROTINA', 'PLANO', 'COMEÇO'],
    proof: 'um treino real filmado ou a evolução real de um aluno autorizado',
  },
  imobiliaria: {
    label: 'Imobiliária',
    audience: 'quem quer comprar ou alugar sem cair em armadilha',
    pains: [
      'foto bonita esconde o problema que só aparece na visita',
      'a pessoa não sabe o custo total além do preço do anúncio',
      'medo de burocracia trava quem já achou o imóvel certo',
      'anúncio genérico não responde a dúvida que decide',
    ],
    desires: [
      'morar bem sem surpresa depois da chave',
      'entender o custo real antes de assinar',
      'confiar em quem mostra o imóvel inteiro',
    ],
    hooks: [
      'A foto escondeu *isto*',
      'O preço não é o *custo*',
      'Antes da visita, *pergunte*',
      'Esse bairro muda à *noite*',
      'Assinar sem conferir sai *caro*',
      'O imóvel certo tem *sinal*',
    ],
    points: [
      ['Mostre o imóvel inteiro', 'Luz, barulho, vizinhança, ponto fraco. Quem mostra tudo ganha a confiança.'],
      ['Abra o custo total', 'Condomínio, IPTU, taxa, reforma: número real, sem esconder o que decide.'],
      ['Explique o passo a passo', 'Documento, prazo e ordem das etapas. Burocracia clara vira segurança.'],
    ],
    hashtags: ['#imoveis', '#imobiliaria', '#comprarcasa', '#aluguel', '#mercadoimobiliario'],
    keywords: ['VISITA', 'IMÓVEL', 'CASA', 'CHAVE', 'BAIRRO'],
    proof: 'vídeo real do imóvel e do entorno, com os custos reais do anúncio',
  },
  generico: {
    label: 'Genérico',
    audience: 'quem tem o problema e ainda não achou uma solução confiável',
    pains: [
      'a pessoa sabe que precisa resolver, mas adia porque parece complicado',
      'promessa vaga gera desconfiança em quem já se decepcionou',
      'comparar só pelo preço esconde a diferença que importa',
      'falta de prova faz o bom parecer igual ao mediano',
    ],
    desires: [
      'resolver sem complicação',
      'confiar antes de pagar',
      'entender exatamente o que vai receber',
    ],
    hooks: [
      'Você está fazendo *errado*',
      'O problema não é o *preço*',
      'Ninguém te contou *isto*',
      'Pare de adiar o *óbvio*',
      'Bonito não é *suficiente*',
      'O detalhe que muda *tudo*',
    ],
    points: [
      ['Nomeie o problema com precisão', 'Quem descreve a dor melhor que o próprio cliente ganha a atenção dele.'],
      ['Mostre o caminho em passos', 'Um passo por slide, na ordem em que a pessoa realmente executa.'],
      ['Prove com algo real', 'Print, foto, bastidor ou depoimento autorizado. Sem inventar número.'],
    ],
    hashtags: ['#dicas', '#negocios', '#empreendedorismo', '#conteudo', '#instagram'],
    keywords: ['QUERO', 'GUIA', 'COMEÇO', 'DETALHE', 'AGORA'],
    proof: 'um print, foto ou bastidor real do trabalho acontecendo',
  },
}

const NICHE_ALIASES = [
  ['design', /design|branding|identidade|social media|marketing|agencia|agência|grafica|gráfica|publicidade/],
  ['advocacia', /advoc|jurid|direito|escritorio de advocacia/],
  ['saude', /saude|saúde|estetica|estética|clinica|clínica|odonto|dermato|fisio|psicolog|nutri|medic|beleza|salao|salão|barbearia/],
  ['gastronomia', /restaurante|gastro|comida|pizzaria|hamburg|cafe|café|padaria|confeitaria|delivery|bar\b|lanchonete/],
  ['fitness', /fitness|academia|personal|treino|crossfit|pilates|yoga|esporte/],
  ['imobiliaria', /imobili|imovel|imóvel|corretor|construtora/],
  ['comercio', /loja|comercio|comércio|varejo|moda|roupa|calcado|calçado|ecommerce|e-commerce|mercado|pet ?shop/],
]

export function detectNiche(input) {
  const raw = typeof input === 'string' ? input : input?.niche || input?.segment || ''
  const clean = stripAccents(raw)
  if (NICHE_BANKS[clean]) return clean
  for (const [key, pattern] of NICHE_ALIASES) {
    if (pattern.test(clean)) return key
  }
  return 'generico'
}

export function nicheBank(niche) {
  return NICHE_BANKS[detectNiche(niche)] || NICHE_BANKS.generico
}

const PILLAR_FRAMES = {
  autoridade: {
    kicker: 'AUTORIDADE',
    angle: 'mostrar critério: o que você enxerga que o cliente ainda não enxerga',
    cta: 'Salva pra consultar antes de decidir',
  },
  educacao: {
    kicker: 'APRENDE AÍ',
    angle: 'ensinar um passo utilizável hoje, sem guardar o ouro pro final',
    cta: 'Salva e testa hoje',
  },
  bastidor: {
    kicker: 'BASTIDOR REAL',
    angle: 'mostrar o processo de verdade, com o erro e o ajuste no caminho',
    cta: 'Comenta se quer ver a parte 2',
  },
  venda: {
    kicker: 'OFERTA DIRETA',
    angle: 'nomear a dor, mostrar a prova e fazer um convite concreto',
    cta: 'Chama no direct pra começar',
  },
  relacionamento: {
    kicker: 'CONVERSA ABERTA',
    angle: 'abrir conversa com uma pergunta que a audiência realmente responde',
    cta: 'Conta aqui nos comentários',
  },
}

function pillarFrame(pillar) {
  return PILLAR_FRAMES[pillar] || PILLAR_FRAMES.autoridade
}

/* ------------------------------------------------------------------ */
/* Slide no formato do Editor                                          */
/* ------------------------------------------------------------------ */

/* Mesmo formato de blankSlide() do Editor.jsx: id, type, kicker, title
   (com *palavra* em destaque), body, layout + campos estruturados,
   imagem e os objetos cinema/papel. Quem aplica é o Editor (patch). */
export function makeSlide(partial = {}, index = 0) {
  const title = String(partial.title || '').trim()
  return {
    id: partial.id || `ai-${index + 1}-${hashCode(`${title}|${index}`).toString(36)}`,
    type: partial.type || (index === 0 ? 'Capa' : 'Conteúdo'),
    kicker: String(partial.kicker || '').trim(),
    title,
    body: String(partial.body || '').trim(),
    layout: partial.layout || 'padrao',
    compareLeftLabel: partial.compareLeftLabel || 'ANTES',
    compareRightLabel: partial.compareRightLabel || 'DEPOIS',
    compareLeftItems: partial.compareLeftItems || '',
    compareRightItems: partial.compareRightItems || '',
    checklistItems: partial.checklistItems || '',
    cardLabel: partial.cardLabel || 'COPIA E COLA',
    cardText: partial.cardText || '',
    cardChips: partial.cardChips || '',
    stepNumber: partial.stepNumber || '',
    image: partial.image || '',
    imageMode: partial.imageMode || 'none',
    imageDarken: partial.imageDarken ?? 55,
    imageFocalY: partial.imageFocalY ?? 50,
    cinema: partial.cinema || {
      bgZoom: 100, bgX: 50, charImage: '', charScale: 92, charX: 50, charY: 0,
      titleSize: 100, titleY: 13, titleAlign: 'center', titleStyle: 'metalico',
      scriptWord: '', scriptSize: 100, scriptY: 62, subtitle: '', vignette: 55,
      glow: 45, grain: 35, frame: true, swipe: true,
    },
    papel: partial.papel || { variant: 'ranking', items: '', grid: true, pagePill: true },
  }
}

function cleanKeyword(keyword, fallback = 'QUERO') {
  const clean = stripAccents(keyword).replace(/[^a-z0-9]/g, '').toUpperCase().slice(0, 14)
  if (clean) return clean
  const cleanFallback = stripAccents(fallback).replace(/[^a-z0-9]/g, '').toUpperCase().slice(0, 14)
  return cleanFallback || 'QUERO'
}

/* ------------------------------------------------------------------ */
/* 1) Roteiro de carrossel por tema                                    */
/* ------------------------------------------------------------------ */

export function generateCarousel({
  theme = '',
  niche = 'generico',
  pillar = 'autoridade',
  client = null,
  slideCount = 7,
  keyword = '',
} = {}) {
  const bank = nicheBank(client?.niche || niche)
  const frame = pillarFrame(pillar)
  const topic = String(theme || '').trim() || bank.pains[0]
  const total = Math.min(10, Math.max(5, Math.round(slideCount) || 7))
  const word = cleanKeyword(keyword, pick(bank.keywords, topic, 1)[0])
  const [painA, painB] = pick(bank.pains, topic, 2)
  const desire = pick(bank.desires, `${topic}|desejo`, 1)[0]
  const hook = pick(bank.hooks, topic, 1)[0]
  const points = pick(bank.points, topic, 3)
  const clientName = client?.name?.trim()

  const slides = []
  slides.push({
    type: 'Capa',
    kicker: frame.kicker,
    title: hook,
    body: `${capitalize(topic.replace(/[.!?]+$/, ''))}: o que ${bank.audience} precisa enxergar antes de decidir. Arrasta →`,
    layout: 'padrao',
  })
  slides.push({
    type: 'Conteúdo',
    kicker: '01 — O PROBLEMA',
    title: highlightTitle(shortenTitle(`O problema: ${painA}`, 8)),
    body: `Não é falta de esforço. É que ${painB}. Enquanto isso não muda, o resto vira remendo.`,
    layout: 'padrao',
  })
  slides.push({
    type: 'Conteúdo',
    kicker: 'ERRO × CONSERTO',
    title: 'Antes e *depois*',
    body: 'A diferença não está no orçamento. Está no critério.',
    layout: 'comparacao',
    compareLeftLabel: '✕ DO JEITO COMUM',
    compareRightLabel: '✓ DO JEITO CERTO',
    compareLeftItems: '✕ Começar pelo enfeite\n✕ Copiar o concorrente\n✕ Prometer sem provar',
    compareRightItems: '✓ Começar pelo problema\n✓ Mostrar prova real\n✓ Um ponto por vez',
  })

  // Miolo: pontos do banco do nicho, um por slide (passo numerado).
  const middleSlots = total - 5 // capa, problema, comparação, checklist, CTA
  for (let i = 0; i < Math.max(1, middleSlots); i += 1) {
    const [pointTitle, pointBody] = points[i % points.length]
    slides.push({
      type: 'Conteúdo',
      kicker: `${String(i + 2).padStart(2, '0')} — NA PRÁTICA`,
      title: highlightTitle(pointTitle),
      body: pointBody,
      layout: 'passo',
      stepNumber: String(i + 1).padStart(2, '0'),
    })
  }

  slides.push({
    type: 'Conteúdo',
    kicker: 'TESTE DE 1 MINUTO',
    title: 'Checklist *rápido*',
    body: `Antes de postar (ou de fechar), confere. Objetivo: ${desire}.`,
    layout: 'checklist',
    checklistItems: [
      '[ ] O problema está nomeado sem rodeio',
      `[ ] Tem prova real (${bank.proof})`,
      '[ ] Um ponto por slide, sem poluição',
      `[ ] CTA com a palavra ${word}`,
    ].join('\n'),
  })
  slides.push({
    type: 'CTA',
    kicker: 'SALVA PRA DEPOIS',
    title: `Comenta *${word}*`,
    body: `${frame.cta}. Comenta ${word} que eu te mando o próximo passo no direct${clientName ? ` — ${clientName}` : ''}. Sem promessa milagrosa: critério e prova real.`,
    layout: 'padrao',
  })

  const built = slides.slice(0, total).map((slide, index) => makeSlide(slide, index))
  // Garante capa no início e CTA no fim mesmo com slideCount mínimo.
  built[0] = makeSlide({ ...slides[0] }, 0)
  built[built.length - 1] = makeSlide({ ...slides[slides.length - 1] }, built.length - 1)

  return {
    slides: built,
    keyword: word,
    caption: generateCaption({ slides: built, niche: detectNiche(client?.niche || niche), keyword: word, theme: topic, client }),
  }
}

/* ------------------------------------------------------------------ */
/* 2) Melhorar texto do slide                                          */
/* ------------------------------------------------------------------ */

const FILLERS = [
  /\b(basicamente|simplesmente|realmente|muito muito|tipo assim|né|entendeu)\b/gi,
  /\bé importante (ressaltar|destacar|lembrar) que\b/gi,
  /\bvale (ressaltar|destacar|lembrar) que\b/gi,
  /\bno final das contas,?\b/gi,
  /\bde certa forma,?\b/gi,
]

export function cleanCopy(text) {
  let clean = String(text || '')
  for (const pattern of FILLERS) clean = clean.replace(pattern, '')
  return clean
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.!?])/g, '$1')
    .replace(/^\s*[,;]\s*/, '')
    .trim()
}

export function improveSlideText(slide = {}, { niche = 'generico' } = {}) {
  const bank = nicheBank(niche)
  const changes = []
  let title = cleanCopy(slide.title || '')
  let body = cleanCopy(slide.body || '')
  let kicker = cleanCopy(slide.kicker || '').toUpperCase().slice(0, 32)

  if (title && title !== String(slide.title || '').trim()) changes.push('Tirei enchimento do título.')
  if (wordsOf(title).length > 9) {
    title = shortenTitle(title, 9)
    changes.push('Título encurtado pra caber grande na tela (máx. 9 palavras).')
  }
  if (title && !title.includes('*')) {
    title = highlightTitle(title)
    changes.push('Destaquei a palavra de tensão com *...* (cor de destaque).')
  }
  if (!kicker) {
    kicker = slide.type === 'Capa' ? bank.label.toUpperCase() : 'PONTO-CHAVE'
    changes.push('Adicionei um kicker (rótulo mono) pra dar contexto em 1 segundo.')
  }
  if (body) {
    const sentences = body.split(/(?<=[.!?])\s+/).filter(Boolean)
    if (sentences.length > 3) {
      body = sentences.slice(0, 3).join(' ')
      changes.push('Corpo resumido a 3 frases — um ponto por slide.')
    }
    body = ensurePeriod(capitalize(body))
  } else {
    body = `Mostre a prova real aqui: ${bank.proof}. Sem prova, o slide vira só opinião.`
    changes.push('Corpo vazio: deixei o pedido de prova real pra você preencher.')
  }
  if (!changes.length) changes.push('Texto já estava enxuto — mantive e só padronizei.')

  return { kicker, title, body, changes }
}

/* ------------------------------------------------------------------ */
/* 3) Gerador de ganchos por nicho                                     */
/* ------------------------------------------------------------------ */

const GENERIC_HOOKS = [
  'Pare de fazer *isto*',
  'O erro que custa *caro*',
  'Ninguém te contou *isto*',
  'Antes de decidir, *leia*',
  'Isso aqui muda o *jogo*',
  'O detalhe que ninguém *vê*',
  'Você está pagando pelo *errado*',
  'Comece pelo *óbvio*',
]

const PILLAR_HOOKS = {
  autoridade: ['Critério não é *gosto*', 'Quem entende, *enxerga* antes'],
  educacao: ['Aprende em *1 minuto*', 'Salva: você vai *usar*'],
  bastidor: ['O bastidor que ninguém *mostra*', 'Errei aqui. *Olha* o ajuste'],
  venda: ['Última chamada *de verdade*', 'Quem entra agora, *começa* na frente'],
  relacionamento: ['Me conta: você já *passou* por isso?', 'Qual lado você *escolhe?*'],
}

export function generateHooks({ niche = 'generico', theme = '', pillar = 'autoridade', count = 10 } = {}) {
  const bank = nicheBank(niche)
  const topic = String(theme || '').trim()
  const pool = [
    ...bank.hooks,
    ...(PILLAR_HOOKS[pillar] || []),
    ...GENERIC_HOOKS,
    ...(topic
      ? [
          `${capitalize(shortenTitle(topic, 5))}: o que ninguém *conta*`,
          `O erro em ${shortenTitle(topic, 4)} que custa *caro*`,
          `Antes de ${shortenTitle(topic, 4)}, *leia isto*`,
        ]
      : []),
  ]
  const seen = new Set()
  const hooks = []
  for (const hook of pick(pool, topic || bank.label, pool.length)) {
    const key = stripAccents(hook)
    if (seen.has(key)) continue
    seen.add(key)
    hooks.push(hook)
    if (hooks.length >= Math.min(20, Math.max(1, count))) break
  }
  return hooks
}

/* ------------------------------------------------------------------ */
/* 4) Legenda pronta (CTA + hashtags)                                  */
/* ------------------------------------------------------------------ */

export function generateCaption({ project = null, slides = null, client = null, niche = 'generico', keyword = '', theme = '' } = {}) {
  const bank = nicheBank(client?.niche || niche)
  const list = slides || project?.slides || []
  const cover = list[0]
  const hook = plainText(cover?.title) || capitalize(shortenTitle(theme, 8)) || 'Para de rolar e lê isto'
  const word = cleanKeyword(
    keyword ||
      (list[list.length - 1]?.body || '').match(/comenta\s+([A-ZÀ-Ý]{3,14})/)?.[1] ||
      pick(bank.keywords, theme || hook, 1)[0],
  )
  const points = list
    .slice(1, -1)
    .map(slide => plainText(slide.title))
    .filter(Boolean)
    .slice(0, 3)
  const lines = [
    `${hook.replace(/[.!]+$/, '')}.`,
    '',
    theme
      ? `${capitalize(theme.replace(/[.!?]+$/, ''))} — sem rodeio e sem promessa milagrosa: critério, prova real e um passo de cada vez.`
      : 'Sem rodeio e sem promessa milagrosa: critério, prova real e um passo de cada vez.',
  ]
  if (points.length) {
    lines.push('', 'No carrossel:', ...points.map(point => `→ ${point}`))
  }
  lines.push(
    '',
    `Comenta ${word} que eu te mando o próximo passo no direct.`,
    'Salva pra consultar depois e manda pra quem precisa ver isto.',
    '',
    bank.hashtags.join(' '),
  )
  return lines.join('\n')
}

/* ------------------------------------------------------------------ */
/* 5) Ideias da semana                                                 */
/* ------------------------------------------------------------------ */

const WEEK_PLAN = [
  ['Segunda', 'Carrossel', 'autoridade'],
  ['Terça', 'Reel', 'educacao'],
  ['Quarta', 'Carrossel', 'bastidor'],
  ['Quinta', 'Stories', 'relacionamento'],
  ['Sexta', 'Carrossel', 'venda'],
  ['Sábado', 'Reel', 'bastidor'],
  ['Domingo', 'Stories', 'educacao'],
]

export function weekIdeas({ niche = 'generico', client = null, theme = '' } = {}) {
  const bank = nicheBank(client?.niche || niche)
  const seed = theme || client?.name || bank.label
  const hooks = generateHooks({ niche: detectNiche(client?.niche || niche), theme, count: 14 })
  const pains = pick(bank.pains, seed, bank.pains.length)
  const desires = pick(bank.desires, `${seed}|semana`, bank.desires.length)
  const keywords = pick(bank.keywords, seed, bank.keywords.length)

  return WEEK_PLAN.map(([day, format, pillar], index) => {
    const frame = pillarFrame(pillar)
    const pain = pains[index % pains.length]
    const desire = desires[index % desires.length]
    const keyword = keywords[index % keywords.length]
    const idea =
      format === 'Stories'
        ? `Enquete + caixinha sobre: ${pain}. Fecha mostrando ${bank.proof}.`
        : format === 'Reel'
          ? `Mostra na prática como sair de "${pain}" rumo a ${desire}, em até 45s.`
          : `Carrossel ${frame.kicker.toLowerCase()}: ${pain} → o caminho pra ${desire}, com prova real no meio.`
    return {
      day,
      format,
      pillar,
      pillarLabel: PILLARS.find(item => item.value === pillar)?.label || pillar,
      idea,
      hook: plainText(hooks[index % hooks.length]),
      cta: format === 'Stories' ? 'Responde a enquete' : `Comenta ${keyword}`,
      keyword,
    }
  })
}

/* ------------------------------------------------------------------ */
/* 6) Reescrever em tom direto / engraçado / premium                   */
/* ------------------------------------------------------------------ */

const PREMIUM_SWAPS = [
  [/\bbarato\b/gi, 'acessível'],
  [/\bbarata\b/gi, 'acessível'],
  [/\bcoisa\b/gi, 'detalhe'],
  [/\bcoisas\b/gi, 'detalhes'],
  [/\blegal\b/gi, 'bem resolvido'],
  [/\btop\b/gi, 'de alto padrão'],
  [/\bbacana\b/gi, 'refinado'],
  [/\bgrana\b/gi, 'investimento'],
  [/\bpreço\b/gi, 'investimento'],
  [/\bcomprar\b/gi, 'adquirir'],
  [/\bfeio\b/gi, 'pouco refinado'],
  [/\bfeia\b/gi, 'pouco refinada'],
]

const SLANG = /\b(tipo assim|né|mano|cara,|véi|vei|muito louco|show de bola)\b/gi

export function rewriteTone(text, tone = 'direto') {
  const original = String(text || '').trim()
  if (!original) return ''
  const highlight = original.match(/\*([^*]+)\*/)?.[1]
  let clean = cleanCopy(plainText(original))

  if (tone === 'direto') {
    clean = clean
      .replace(/^(eu acho que|na minha opinião|talvez|quem sabe)\s+/i, '')
      .replace(/\b(talvez|provavelmente|de certa forma|um pouco)\b/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim()
    const sentences = clean.split(/(?<=[.!?])\s+/).filter(Boolean)
    clean = sentences.map(sentence => shortenTitle(sentence.replace(/[.!?]+$/, ''), 14)).join('. ')
    clean = ensurePeriod(capitalize(clean))
  } else if (tone === 'engracado') {
    clean = clean.replace(SLANG, '').replace(/\s{2,}/g, ' ').trim()
    const opener = /^(spoiler|sim,|pois é)/i.test(clean) ? '' : 'Spoiler: '
    clean = ensurePeriod(`${opener}${clean.charAt(0).toLowerCase()}${clean.slice(1)}`)
    if (!/😅|🙃/.test(clean)) clean = clean.replace(/\.$/, ' — e sim, todo mundo já fez isso.')
  } else if (tone === 'premium') {
    clean = clean.replace(SLANG, '')
    for (const [pattern, replacement] of PREMIUM_SWAPS) clean = clean.replace(pattern, replacement)
    clean = clean.replace(/\s{2,}/g, ' ').trim()
    clean = ensurePeriod(capitalize(clean))
  } else {
    clean = ensurePeriod(capitalize(clean))
  }

  // Mantém o destaque *palavra* se ele sobreviveu à reescrita.
  if (highlight && !clean.includes('*')) {
    const pattern = new RegExp(`\\b(${highlight.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})\\b`, 'i')
    clean = clean.replace(pattern, '*$1*')
  }
  return clean
}

export function rewriteSlideTone(slide = {}, tone = 'direto') {
  return {
    kicker: slide.kicker || '',
    title: rewriteTone(slide.title || '', tone).replace(/\.$/, ''),
    body: rewriteTone(slide.body || '', tone),
  }
}

/* ------------------------------------------------------------------ */
/* 7) Resumir texto longo em slides · 8) Nota → carrossel              */
/* ------------------------------------------------------------------ */

export function splitSentences(text) {
  return String(text || '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .split(/(?<=[.!?])\s+|\n{2,}/)
    .map(sentence => sentence.replace(/^[-•\d.)\s]+/, '').trim())
    .filter(sentence => wordsOf(sentence).length >= 3)
}

function sentenceScore(sentence, frequency) {
  const words = keywordsFromText(sentence, 20)
  const density = words.reduce((sum, word) => sum + (frequency.get(word) || 0), 0)
  const lengthBonus = wordsOf(sentence).length >= 6 && wordsOf(sentence).length <= 22 ? 3 : 0
  const numberBonus = /\d/.test(sentence) ? 2 : 0
  return density + lengthBonus + numberBonus
}

export function summarizeToSlides(text, { maxSlides = 7, niche = 'generico', keyword = '', title = '' } = {}) {
  const bank = nicheBank(niche)
  const sentences = splitSentences(text)
  const word = cleanKeyword(keyword, pick(bank.keywords, text, 1)[0])
  if (!sentences.length) return { slides: [], keyword: word }

  const frequency = new Map()
  for (const wordKey of keywordsFromText(text, 200)) {
    frequency.set(wordKey, (frequency.get(wordKey) || 0) + 1)
  }
  // Contagem real (keywordsFromText deduplica): recount simples.
  for (const token of stripAccents(text).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)) {
    if (token.length >= 4 && !STOPWORDS.has(token)) {
      frequency.set(token, (frequency.get(token) || 0) + 1)
    }
  }

  const total = Math.min(10, Math.max(4, Math.round(maxSlides) || 7))
  const middleCount = total - 2 // capa + CTA
  const ranked = sentences
    .map((sentence, index) => ({ sentence, index, score: sentenceScore(sentence, frequency) }))
    .sort((a, b) => b.score - a.score)
  const chosen = ranked
    .slice(0, Math.max(middleCount, Math.min(sentences.length, middleCount * 2)))
    .sort((a, b) => a.index - b.index)

  const coverTitle = title || shortenTitle(sentences[0], 8)
  const slides = [
    {
      type: 'Capa',
      kicker: 'RESUMO DIRETO',
      title: highlightTitle(coverTitle),
      body: `${ensurePeriod(shortenTitle(sentences[0], 16))} Arrasta →`,
      layout: 'padrao',
    },
  ]

  // Agrupa as frases escolhidas em blocos, um ponto por slide.
  const perSlide = Math.max(1, Math.ceil(chosen.length / middleCount))
  for (let i = 0; i < chosen.length && slides.length < total - 1; i += perSlide) {
    const block = chosen.slice(i, i + perSlide).map(item => item.sentence)
    const slideTitle = shortenTitle(block[0].split(/[,;:—-]/)[0], 7)
    slides.push({
      type: 'Conteúdo',
      kicker: `${String(slides.length).padStart(2, '0')} — PONTO-CHAVE`,
      title: highlightTitle(capitalize(slideTitle)),
      body: block.map(sentence => ensurePeriod(capitalize(sentence))).join(' '),
      layout: 'padrao',
    })
  }

  slides.push({
    type: 'CTA',
    kicker: 'SALVA PRA DEPOIS',
    title: `Comenta *${word}*`,
    body: `Salva esse resumo pra consultar depois. Comenta ${word} que eu te mando o material completo no direct.`,
    layout: 'padrao',
  })

  return { slides: slides.map((slide, index) => makeSlide(slide, index)), keyword: word }
}

export function noteToCarousel(note, { niche = 'generico', client = null, keyword = '' } = {}) {
  const title = typeof note === 'string' ? '' : note?.title || ''
  const body = typeof note === 'string' ? note : note?.body || ''
  const bank = nicheBank(client?.niche || niche)
  const word = cleanKeyword(keyword, pick(bank.keywords, `${title} ${body}`, 1)[0])

  const bullets = String(body)
    .split('\n')
    .map(line => line.trim())
    .filter(line => /^[-•*]\s+/.test(line) || /^\[[ x]\]\s+/i.test(line))
    .map(line => line.replace(/^[-•*]\s+/, '').replace(/^\[[ x]\]\s+/i, '').replace(/\*\*([^*]+)\*\*/g, '$1').trim())
    .filter(Boolean)

  if (bullets.length >= 3) {
    const slides = [
      {
        type: 'Capa',
        kicker: 'DA NOTA PRO POST',
        title: highlightTitle(shortenTitle(title || bullets[0], 8)),
        body: 'Virou carrossel: um ponto por slide, sem inventar nada além da nota. Arrasta →',
        layout: 'padrao',
      },
      ...bullets.slice(0, 6).map((bullet, index) => ({
        type: 'Conteúdo',
        kicker: `${String(index + 1).padStart(2, '0')} — DA NOTA`,
        title: highlightTitle(capitalize(shortenTitle(bullet.split(/[,;:—-]/)[0], 7))),
        body: ensurePeriod(capitalize(bullet)),
        layout: 'passo',
        stepNumber: String(index + 1).padStart(2, '0'),
      })),
      {
        type: 'CTA',
        kicker: 'SALVA PRA DEPOIS',
        title: `Comenta *${word}*`,
        body: `Salva pra depois. Comenta ${word} que eu te mando o próximo passo no direct.`,
        layout: 'padrao',
      },
    ]
    return { slides: slides.map((slide, index) => makeSlide(slide, index)), keyword: word }
  }

  return summarizeToSlides(body || title, { niche: detectNiche(client?.niche || niche), keyword: word, title })
}

/* ------------------------------------------------------------------ */
/* 9) Palavra-chave de CTA                                             */
/* ------------------------------------------------------------------ */

export function suggestCtaKeywords({ theme = '', niche = 'generico', client = null, offer = '' } = {}) {
  const bank = nicheBank(client?.niche || niche)
  const fromTheme = keywordsFromText(`${theme} ${offer}`, 4).map(word => ({
    keyword: cleanKeyword(word),
    reason: 'Vem do próprio tema — quem comenta já sabe o que vai receber.',
  }))
  const fromBank = pick(bank.keywords, theme || bank.label, bank.keywords.length).map(word => ({
    keyword: cleanKeyword(word),
    reason: `Curta, fácil de digitar e com a cara de ${bank.label.toLowerCase()}.`,
  }))
  const seen = new Set()
  const out = []
  for (const item of [...fromTheme, ...fromBank]) {
    if (!item.keyword || item.keyword.length < 3 || seen.has(item.keyword)) continue
    seen.add(item.keyword)
    out.push({ ...item, cta: `Comenta ${item.keyword} que eu te mando no direct.` })
    if (out.length >= 6) break
  }
  return out
}

/* ------------------------------------------------------------------ */
/* 10) Análise da capa (heurísticas reais)                             */
/* ------------------------------------------------------------------ */

function hexToRgb(hex) {
  const clean = String(hex || '').replace('#', '').trim()
  const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean
  if (!/^[0-9a-f]{6}$/i.test(full)) return null
  const value = Number.parseInt(full, 16)
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 }
}

export function relativeLuminance(hex) {
  const rgb = hexToRgb(hex)
  if (!rgb) return 0
  const channel = value => {
    const s = value / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b)
}

export function contrastRatio(foreground, background) {
  const a = relativeLuminance(foreground)
  const b = relativeLuminance(background)
  const [light, dark] = a >= b ? [a, b] : [b, a]
  return (light + 0.05) / (dark + 0.05)
}

const TENSION_WORDS = /\b(erro|nunca|pare|chega|segredo|verdade|problema|custa|caro|barato|errado|antes|depois|sem|não|grátis|zero|ninguém|escondido|mínimo)\b/i

export function analyzeCover({ slide = null, slides = null, client = null, project = null } = {}) {
  const list = slides || project?.slides || (slide ? [slide] : [])
  const cover = slide || list[0] || {}
  const last = list[list.length - 1] || {}
  const reasons = []
  const add = (label, points, max, detail) => {
    reasons.push({ label, points: Math.round(Math.max(0, Math.min(max, points))), max, ok: points >= max * 0.7, detail })
  }

  // Título (25): 3–8 palavras lê em 3 segundos; tensão/número/pergunta ajuda.
  const title = plainText(cover.title)
  const titleWords = wordsOf(title).length
  let titlePoints = 0
  if (titleWords >= 3 && titleWords <= 8) titlePoints += 14
  else if (titleWords >= 1 && titleWords <= 11) titlePoints += 8
  else if (titleWords > 11) titlePoints += 3
  if (/\*[^*]+\*/.test(cover.title || '')) titlePoints += 4
  if (TENSION_WORDS.test(title) || /\?/.test(title) || /\d/.test(title)) titlePoints += 7
  add(
    'Título da capa',
    titlePoints,
    25,
    titleWords === 0
      ? 'Capa sem título: nada para o scroll.'
      : `${titleWords} palavra(s)${titleWords > 8 ? ' — acima de 8 a fonte encolhe e a leitura trava' : ' — tamanho bom pra ler em 3 segundos'}${/\*[^*]+\*/.test(cover.title || '') ? ', com palavra em destaque' : ', sem palavra em destaque (*...*)'}${TENSION_WORDS.test(title) || /\?|\d/.test(title) ? ' e com tensão/pergunta/número.' : ' e sem tensão, pergunta ou número.'}`,
  )

  // Kicker (10): rótulo curto dá contexto antes do título.
  const kicker = String(cover.kicker || '').trim()
  add(
    'Kicker / rótulo',
    kicker ? (kicker.length <= 28 ? 10 : 6) : 0,
    10,
    kicker
      ? kicker.length <= 28
        ? `"${kicker}" — curto e direto.`
        : `"${kicker}" está longo pra um rótulo; encurta pra caber numa linha.`
      : 'Sem kicker: a capa perde o contexto de 1 segundo (ex.: BRANDING + IA).',
  )

  // Corpo de apoio (10): uma linha que promete o resto.
  const bodyWords = wordsOf(cover.body).length
  add(
    'Linha de apoio',
    bodyWords >= 4 && bodyWords <= 22 ? 10 : bodyWords > 0 ? 5 : 0,
    10,
    bodyWords === 0
      ? 'Capa sem linha de apoio: o título trabalha sozinho.'
      : bodyWords > 22
        ? `${bodyWords} palavras de apoio — capa não é parágrafo, corta pela metade.`
        : `${bodyWords} palavras de apoio, na medida.`,
  )

  // CTA / palavra-chave (15): na capa ou no slide final.
  const ctaText = `${cover.kicker || ''} ${cover.title || ''} ${cover.body || ''} ${last.title || ''} ${last.body || ''}`
  const hasKeywordCta = /comenta|comente/i.test(ctaText) && /\b[A-ZÀ-Ý]{3,14}\b/.test(ctaText.replace(/Comenta|comenta/g, ''))
  const hasAnyCta = /comenta|comente|salva|salve|arrasta|arraste|direct|chama|link/i.test(ctaText)
  add(
    'CTA com palavra-chave',
    hasKeywordCta ? 15 : hasAnyCta ? 9 : 0,
    15,
    hasKeywordCta
      ? 'CTA com palavra-chave detectado (capa ou slide final).'
      : hasAnyCta
        ? 'Tem CTA, mas sem palavra-chave clara pra comentar (ex.: Comenta MARCA).'
        : 'Nenhum CTA detectado: quem gostou não sabe o próximo passo.',
  )

  // Contraste (20): cores reais do cliente (destaque/fundo/texto).
  const accent = client?.primaryColor || '#D8FF3E'
  const background = client?.secondaryColor || '#0A0A0A'
  const textColor = client?.textColor || (relativeLuminance(background) > 0.35 ? '#0A0A0A' : '#F2F0EB')
  const accentRatio = contrastRatio(accent, background)
  const textRatio = contrastRatio(textColor, background)
  const contrastPoints =
    (accentRatio >= 4.5 ? 10 : accentRatio >= 3 ? 7 : accentRatio >= 2 ? 4 : 1) +
    (textRatio >= 7 ? 10 : textRatio >= 4.5 ? 7 : textRatio >= 3 ? 4 : 1)
  add(
    'Contraste das cores',
    contrastPoints,
    20,
    `Destaque ${accent} sobre fundo ${background}: ${accentRatio.toFixed(1)}:1. Texto ${textColor}: ${textRatio.toFixed(1)}:1. Abaixo de 4,5:1 a leitura sofre no celular.`,
  )

  // Fonte/layout (10): título grande precisa de layout que aguente.
  const layout = cover.layout || 'padrao'
  const titleFont = client?.titleFont || client?.font || 'Syne'
  let layoutPoints = 5
  if (['padrao', 'cinema'].includes(layout)) layoutPoints += 3
  if (layout === 'cinema' && titleWords > 6) layoutPoints -= 3
  if (titleWords > 11) layoutPoints -= 2
  if (['Syne', 'Archivo', 'Montserrat', 'Space Grotesk'].includes(titleFont)) layoutPoints += 2
  add(
    'Fonte e layout',
    layoutPoints,
    10,
    `Layout ${layout}, fonte de título ${titleFont}${layout === 'cinema' && titleWords > 6 ? ' — Cinema pede título curto (até 6 palavras) pra fonte ficar gigante' : ''}${titleWords > 11 ? '; título longo força fonte pequena em qualquer layout' : ''}.`,
  )

  // Imagem (10): objeto/foto forte para o scroll; fundo precisa de véu.
  const hasImage = Boolean(cover.image)
  const mode = cover.imageMode || 'none'
  const darken = Number(cover.imageDarken ?? 55)
  let imagePoints = hasImage && mode !== 'none' ? 8 : hasImage ? 4 : 2
  if (hasImage && mode === 'background' && darken >= 35) imagePoints += 2
  if (hasImage && mode === 'background' && darken < 35) imagePoints -= 2
  if (layout === 'cinema' && !hasImage) imagePoints = 0
  add(
    'Imagem da capa',
    imagePoints,
    10,
    hasImage
      ? mode === 'background'
        ? `Foto de fundo com escurecimento de ${darken}%${darken < 35 ? ' — véu fraco, o título pode sumir na foto' : ' — véu suficiente pro título respirar'}.`
        : mode === 'panel'
          ? 'Imagem em destaque presente: objeto forte ajuda a parar o scroll.'
          : 'Imagem anexada mas em modo "Sem imagem" — ela não aparece na capa.'
      : layout === 'cinema'
        ? 'Layout Cinema sem imagem: a capa em camadas fica vazia.'
        : 'Sem imagem: capa só tipográfica funciona, mas um objeto/foto forte para mais o scroll.',
  )

  const score = Math.max(0, Math.min(100, reasons.reduce((sum, item) => sum + item.points, 0)))
  const grade = score >= 85 ? 'Capa forte' : score >= 70 ? 'Boa, com ajuste fino' : score >= 50 ? 'Mediana — dá pra subir rápido' : 'Fraca — refaz o gancho'
  const fixes = reasons
    .filter(item => item.points < item.max)
    .sort((a, b) => b.max - b.points - (a.max - a.points))
    .map(item => `${item.label}: ${item.detail}`)

  return { score, grade, reasons, fixes }
}

/* ------------------------------------------------------------------ */
/* 11) Variações de título                                             */
/* ------------------------------------------------------------------ */

export function titleVariations(title, { niche = 'generico', theme = '', count = 8 } = {}) {
  const bank = nicheBank(niche)
  const core = plainText(title || theme).replace(/[.!?]+$/, '').trim()
  const topic = shortenTitle(core || bank.pains[0], 6)
  const topicLower = topic.charAt(0).toLowerCase() + topic.slice(1)
  const patterns = [
    highlightTitle(`${capitalize(topic)}?`),
    highlightTitle(`O erro em ${topicLower} que custa caro`),
    highlightTitle(`Antes de ${topicLower}, leia isto`),
    highlightTitle(`Ninguém te contou sobre ${topicLower}`),
    highlightTitle(`${capitalize(topic)} sem enrolação`),
    highlightTitle(`Pare de errar em ${topicLower}`),
    highlightTitle(`3 sinais de ${topicLower} no piloto automático`),
    highlightTitle(`O detalhe de ${topicLower} que muda tudo`),
    ...pick(bank.hooks, core || bank.label, 3),
  ]
  const seen = new Set()
  const out = []
  for (const pattern of patterns) {
    const key = stripAccents(pattern)
    if (!pattern.trim() || seen.has(key) || key === stripAccents(core)) continue
    seen.add(key)
    out.push(pattern)
    if (out.length >= Math.min(12, Math.max(1, count))) break
  }
  return out
}

/* ------------------------------------------------------------------ */
/* 12) Roteiro de Reel (falas e tempos)                                */
/* ------------------------------------------------------------------ */

export function reelScript({ theme = '', niche = 'generico', client = null, duration = 45, keyword = '' } = {}) {
  const bank = nicheBank(client?.niche || niche)
  const total = [30, 45, 60].includes(Number(duration)) ? Number(duration) : 45
  const topic = String(theme || '').trim() || bank.pains[0]
  const word = cleanKeyword(keyword, pick(bank.keywords, topic, 1)[0])
  const hook = plainText(pick(bank.hooks, topic, 1)[0])
  const [pain] = pick(bank.pains, topic, 1)
  const desire = pick(bank.desires, `${topic}|reel`, 1)[0]
  const points = pick(bank.points, topic, 3)

  // ~2,5 palavras/segundo de fala natural; tempos proporcionais ao total.
  const weights = [0.12, 0.2, 0.2, 0.2, 0.16, 0.12]
  const scenesRaw = [
    {
      label: 'Gancho',
      fala: `${hook.replace(/[.!?]+$/, '')}. ${capitalize(shortenTitle(topic, 8))} — fica até o fim que eu te mostro o conserto.`,
      tela: hook.toUpperCase(),
      visual: 'Rosto na câmera, perto, primeira frase sem respiro. Legenda grande na tela.',
    },
    {
      label: 'Problema',
      fala: `O problema é simples: ${pain}. E não é falta de esforço, é falta de critério.`,
      tela: 'O PROBLEMA',
      visual: `Mostra o erro acontecendo: ${bank.proof}.`,
    },
    {
      label: 'Ponto 1',
      fala: `${points[0][0]}. ${points[0][1]}`,
      tela: `01 — ${points[0][0].toUpperCase()}`,
      visual: 'Bastidor real executando o passo, câmera na mão.',
    },
    {
      label: 'Ponto 2',
      fala: `${points[1][0]}. ${points[1][1]}`,
      tela: `02 — ${points[1][0].toUpperCase()}`,
      visual: 'Corte seco pro resultado parcial; mantém a legenda sincronizada à fala.',
    },
    {
      label: 'Prova',
      fala: `É assim que você chega em ${desire}: prova real, sem promessa milagrosa.`,
      tela: 'PROVA REAL',
      visual: `Fecha com ${bank.proof}, sem filtro que esconda o resultado.`,
    },
    {
      label: 'CTA',
      fala: `Comenta ${word} que eu te mando o próximo passo no direct. E salva pra não perder.`,
      tela: `COMENTA ${word}`,
      visual: 'Palavra-chave gigante na tela, dedo apontando pros comentários.',
    },
  ]

  let cursor = 0
  const scenes = scenesRaw.map((scene, index) => {
    const seconds = index === scenesRaw.length - 1 ? total - cursor : Math.round(total * weights[index])
    const start = cursor
    cursor += seconds
    return {
      ...scene,
      start,
      end: cursor,
      time: `${start}–${cursor}s`,
      words: wordsOf(scene.fala).length,
    }
  })

  return {
    totalSeconds: total,
    keyword: word,
    scenes,
    caption: `${hook.replace(/[.!]+$/, '')}.\n\nComenta ${word} que eu te mando o próximo passo no direct. Salva pra ver de novo.\n\n${bank.hashtags.join(' ')}`,
  }
}

export function reelScriptToText(script) {
  const lines = [`ROTEIRO DE REEL — ${script.totalSeconds}s`, '']
  for (const scene of script.scenes) {
    lines.push(
      `[${scene.time}] ${scene.label.toUpperCase()}`,
      `Fala: "${scene.fala}"`,
      `Texto na tela: ${scene.tela}`,
      `Visual: ${scene.visual}`,
      '',
    )
  }
  lines.push('LEGENDA:', script.caption)
  return lines.join('\n')
}

export function slidesToText(slides = []) {
  return slides
    .map((slide, index) =>
      [
        `Slide ${index + 1} (${slide.type || 'Conteúdo'} · ${slide.layout || 'padrao'})`,
        slide.kicker ? `Kicker: ${slide.kicker}` : '',
        `Título: ${slide.title || ''}`,
        slide.body ? `Corpo: ${slide.body}` : '',
        slide.compareLeftItems ? `Antes:\n${slide.compareLeftItems}` : '',
        slide.compareRightItems ? `Depois:\n${slide.compareRightItems}` : '',
        slide.checklistItems ? `Itens:\n${slide.checklistItems}` : '',
        slide.cardText ? `Card: ${slide.cardText}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    )
    .join('\n---\n')
}

/* ------------------------------------------------------------------ */
/* Chave própria (opcional) — SÓ localStorage, nunca backup/nuvem      */
/* ------------------------------------------------------------------ */

function defaultStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null
  } catch {
    return null
  }
}

export function getAiKey(storage = defaultStorage()) {
  try {
    return String(storage?.getItem(AI_KEY_STORAGE_KEY) || '').trim()
  } catch {
    return ''
  }
}

export function hasAiKey(storage = defaultStorage()) {
  return getAiKey(storage).length >= 8
}

export function setAiKey(key, storage = defaultStorage()) {
  const clean = String(key || '').trim()
  if (!clean) return false
  try {
    storage?.setItem(AI_KEY_STORAGE_KEY, clean)
    return true
  } catch {
    return false
  }
}

export function removeAiKey(storage = defaultStorage()) {
  try {
    storage?.removeItem(AI_KEY_STORAGE_KEY)
    return true
  } catch {
    return false
  }
}

/* ------------------------------------------------------------------ */
/* API real (OpenAI-compatible) com fallback local no AiPanel          */
/* ------------------------------------------------------------------ */

export function buildAiPrompt(tool, context = {}) {
  const bank = nicheBank(context.client?.niche || context.niche)
  const base = [
    'Você é o assistente de copy da MB Design (branding + IA).',
    'Regras: pt-BR direto, 1 ideia por slide, gancho com tensão, prova real sem inventar número/preço/resultado, CTA com palavra-chave, título curto com *uma palavra* entre asteriscos em destaque.',
    `Nicho: ${bank.label}. Público: ${bank.audience}.`,
    context.client?.name ? `Cliente: ${context.client.name}.` : '',
    context.theme ? `Tema: ${context.theme}.` : '',
  ]
    .filter(Boolean)
    .join('\n')

  const slideJson =
    'Responda SOMENTE com JSON válido neste formato: {"slides":[{"type":"Capa|Conteúdo|CTA","kicker":"RÓTULO","title":"Título com *destaque*","body":"Texto curto","layout":"padrao|comparacao|checklist|card|passo","compareLeftItems":"","compareRightItems":"","checklistItems":"","cardText":"","cardChips":"","stepNumber":""}],"caption":"legenda pronta com CTA e hashtags"}'

  const tasks = {
    roteiro: `Crie um roteiro de carrossel de ${context.slideCount || 7} slides sobre o tema, no pilar ${context.pillar || 'autoridade'}. Capa com gancho, problema, erro × conserto, pontos práticos, checklist e CTA final com palavra-chave ${context.keyword || 'a escolher'}. ${slideJson}`,
    resumo: `Resuma o texto abaixo em até ${context.slideCount || 7} slides de carrossel, sem inventar nada além do texto. Texto:\n${context.text || ''}\n${slideJson}`,
    nota: `Transforme esta nota em carrossel, sem inventar nada além dela. Nota "${context.noteTitle || ''}":\n${context.text || ''}\n${slideJson}`,
    melhorar: `Melhore este slide mantendo o sentido: kicker "${context.slide?.kicker || ''}", título "${context.slide?.title || ''}", corpo "${context.slide?.body || ''}". Responda SOMENTE com JSON: {"kicker":"...","title":"...","body":"...","changes":["o que mudou"]}`,
    ganchos: `Gere ${context.count || 10} ganchos de capa curtos (até 8 palavras, *palavra* em destaque), um por linha, sem numeração.`,
    legenda: `Escreva a legenda pronta deste carrossel: primeira linha repete o gancho, desenvolvimento curto, CTA "Comenta ${context.keyword || 'QUERO'}" e 3 a 5 hashtags do nicho. Slides: ${(context.slides || []).map(s => plainText(s.title)).join(' · ')}`,
    semana: 'Monte 7 ideias de conteúdo da semana (segunda a domingo), uma por linha no formato "Dia · Formato · ideia — gancho — CTA".',
    tom: `Reescreva em tom ${context.tone || 'direto'}, mantendo o sentido e o *destaque* se houver. Título: "${context.slide?.title || ''}" Corpo: "${context.slide?.body || context.text || ''}". Responda SOMENTE com JSON: {"title":"...","body":"..."}`,
    palavra: 'Sugira 6 palavras-chave de CTA curtas (uma palavra, maiúsculas), uma por linha no formato "PALAVRA — motivo curto".',
    titulos: `Gere ${context.count || 8} variações deste título de capa, curtas e com *palavra* em destaque, uma por linha: "${context.slide?.title || context.theme || ''}"`,
    reel: `Crie um roteiro de Reel de ${context.duration || 45} segundos sobre o tema, com cenas no formato "[0–5s] GANCHO / Fala: ... / Texto na tela: ... / Visual: ...", terminando com CTA de palavra-chave e a legenda pronta.`,
  }

  return { system: base, user: tasks[tool] || tasks.roteiro }
}

export async function callAiApi({ apiKey, system, user, fetchImpl, timeoutMs = 30000 } = {}) {
  const key = String(apiKey || '').trim()
  if (!key) throw new Error('Sem chave de IA salva.')
  const doFetch = fetchImpl || (typeof fetch !== 'undefined' ? fetch : null)
  if (!doFetch) throw new Error('Fetch indisponível neste ambiente.')

  let controller = null
  let timer = null
  if (typeof AbortController !== 'undefined' && timeoutMs > 0) {
    controller = new AbortController()
    timer = setTimeout(() => controller.abort(), timeoutMs)
  }
  try {
    const response = await doFetch(AI_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: AI_MODEL,
        temperature: 0.7,
        messages: [
          { role: 'system', content: system || '' },
          { role: 'user', content: user || '' },
        ],
      }),
      ...(controller ? { signal: controller.signal } : {}),
    })
    if (!response.ok) {
      throw new Error(`API de IA respondeu ${response.status}.`)
    }
    const data = await response.json()
    const content = data?.choices?.[0]?.message?.content
    if (!content || !String(content).trim()) throw new Error('API de IA respondeu vazio.')
    return String(content).trim()
  } finally {
    if (timer) clearTimeout(timer)
  }
}

function extractJson(text) {
  const clean = String(text || '').replace(/```(?:json)?/gi, '').trim()
  const start = clean.indexOf('{')
  const end = clean.lastIndexOf('}')
  if (start === -1 || end <= start) return null
  try {
    return JSON.parse(clean.slice(start, end + 1))
  } catch {
    return null
  }
}

/* Normaliza a resposta da API pro formato de slide do Editor. */
export function parseAiCarousel(text) {
  const data = extractJson(text)
  const list = Array.isArray(data?.slides) ? data.slides : Array.isArray(data) ? data : null
  if (!list?.length) return null
  const slides = list
    .filter(item => item && (item.title || item.body))
    .map((item, index) =>
      makeSlide(
        {
          type: ['Capa', 'Conteúdo', 'CTA'].includes(item.type) ? item.type : index === 0 ? 'Capa' : 'Conteúdo',
          kicker: item.kicker || '',
          title: item.title || '',
          body: item.body || '',
          layout: ['padrao', 'comparacao', 'checklist', 'card', 'passo'].includes(item.layout)
            ? item.layout
            : 'padrao',
          compareLeftLabel: item.compareLeftLabel || 'ANTES',
          compareRightLabel: item.compareRightLabel || 'DEPOIS',
          compareLeftItems: item.compareLeftItems || '',
          compareRightItems: item.compareRightItems || '',
          checklistItems: item.checklistItems || '',
          cardLabel: item.cardLabel || 'COPIA E COLA',
          cardText: item.cardText || '',
          cardChips: item.cardChips || '',
          stepNumber: item.stepNumber || '',
        },
        index,
      ),
    )
  if (!slides.length) return null
  return { slides, caption: String(data?.caption || '').trim() }
}

export function parseAiSlidePatch(text) {
  const data = extractJson(text)
  if (!data || (!data.title && !data.body)) return null
  return {
    kicker: String(data.kicker || '').trim(),
    title: String(data.title || '').trim(),
    body: String(data.body || '').trim(),
    changes: Array.isArray(data.changes) ? data.changes.map(String) : [],
  }
}

export function parseAiLines(text, limit = 20) {
  return String(text || '')
    .split('\n')
    .map(line => line.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, '').trim())
    .filter(Boolean)
    .slice(0, limit)
}
