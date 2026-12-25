/* ------------------------------------------------------------------ */
/* Criar prompt-first (v33) — lógica pura, sem React.                  */
/*                                                                     */
/* Mecânica traduzida da referência @sarguchi (prompt-first + Style   */
/* DNA por marca + design check + Canva editável), identidade e       */
/* regras 100% MB. Nada aqui finge IA: "Gerar" monta o pedido         */
/* estruturado pro zezinho (mesmo fluxo honesto da Captação v22),     */
/* o roteiro volta colado, o Matheus aprova, e só então monta.        */
/*                                                                     */
/* Onde mora o estado (SEM tabela nova, SEM SQL novo):                */
/*   management[] ganha um item { kind: 'criar', brands, draft } —    */
/*   mesmo padrão de captacao/reels. Sincroniza com RLS e entra no    */
/*   backup junto com a coleção management.                           */
/*   PNG final anexado NÃO entra no management (não incha a nuvem):   */
/*   fica na sessão pra zipar; o roteiro/DNA/legenda/link salvam.     */
/* ------------------------------------------------------------------ */

export const CRIAR_KIND = 'criar'

export const MODOS = [
  {
    id: 'zero',
    label: 'Do zero',
    hint: 'Tema novo. O zezinho propõe ângulo e roteiro por função de slide.',
  },
  {
    id: 'reaproveitar',
    label: 'Reaproveitar',
    hint: 'Post, Reel ou texto que já funcionou vira carrossel novo.',
  },
  {
    id: 'template',
    label: 'Template',
    hint: 'Estrutura de um carrossel teu, conteúdo novo dentro.',
  },
]

export const FUNCOES = ['Capa', 'Tese', 'Prova', 'Passo', 'Virada', 'CTA']

export const DESIGN_CHECK = [
  { id: 'margem', label: 'Texto dentro da margem segura' },
  { id: 'contraste', label: 'Contraste forte em todos os slides' },
  { id: 'dominante', label: 'Palavra dominante não repete no subtítulo' },
  { id: 'decoracao', label: 'Decoração longe do texto, sem encostar' },
  { id: 'cta', label: 'CTA de uma ação só, só no último slide' },
  { id: 'identidade', label: 'Identidade da marca certa, sem cor emprestada' },
  { id: 'miniatura', label: 'Capa legível em miniatura, para o dedo' },
]

function dnaPadrao(patch) {
  return {
    conceito: '',
    tags: [],
    tagsAtivas: [],
    palette: [],
    tipografia: '',
    formato: '4:5',
    proibicoes: [],
    ...patch,
  }
}

export function marcasPadrao() {
  return {
    mb: {
      id: 'mb',
      nome: 'MB',
      handle: '@mb.desenvolvimento',
      accent: '#D8FF3E',
      accentText: '#0A0A0A',
      dna: dnaPadrao({
        conceito: 'Sinal Lima: preto manda, lima aponta',
        tags: ['Syne gigante', 'halftone', 'frame Figma', 'capivara 3D 1x', 'mono nos rótulos'],
        tagsAtivas: ['Syne gigante', 'halftone', 'frame Figma', 'capivara 3D 1x', 'mono nos rótulos'],
        palette: [
          { nome: 'Preto', hex: '#0A0A0A' },
          { nome: 'Off-white', hex: '#F2F0EB' },
          { nome: 'Lima', hex: '#D8FF3E' },
        ],
        tipografia: 'Syne 800 uppercase nos títulos · Inter no texto · JetBrains Mono nos rótulos',
        formato: '4:5',
        proibicoes: [
          'Sem contador 01/09 e sem barra de progresso',
          'CTA só no último slide, uma ação só',
          'Decoração nunca sobre nem encostando no texto',
          'Palavra dominante não repete no subtítulo',
          'Monograma MB só do arquivo original, nunca refeito em fonte',
          'Nada de laranja: destaque é lima',
        ],
      }),
    },
    ebenezer: {
      id: 'ebenezer',
      nome: 'Ebenézer',
      handle: '@ebenezervet',
      accent: '#4E5835',
      accentText: '#F2F0EB',
      dna: dnaPadrao({
        conceito: 'Cuidado que se vê antes de ler',
        tags: ['verde-oliva', 'bege quente', 'dourado discreto', 'pet protagonista', 'logo original'],
        tagsAtivas: ['verde-oliva', 'bege quente', 'dourado discreto', 'pet protagonista', 'logo original'],
        palette: [
          { nome: 'Verde-oliva', hex: '#4E5835' },
          { nome: 'Bege', hex: '#E8DFCE' },
          { nome: 'Dourado', hex: '#C9A227' },
        ],
        tipografia: 'Tipografia da identidade da clínica + Inter no texto',
        formato: '4:5',
        proibicoes: [
          'Logo só do arquivo original da clínica',
          'Sem foto genérica fingindo ser paciente da clínica',
          'Sem promessa de resultado de tratamento',
          'Nada de lima MB dentro da peça da clínica',
        ],
      }),
    },
    bibip: {
      id: 'bibip',
      nome: 'Bibip',
      handle: '@aluguebibip',
      accent: '#FFC400',
      accentText: '#0A0A0A',
      dna: dnaPadrao({
        conceito: 'Moto na rua, sem burocracia',
        tags: ['amarelo sinal', 'preto', 'foto real da moto', 'preço claro'],
        tagsAtivas: ['amarelo sinal', 'preto', 'foto real da moto', 'preço claro'],
        palette: [
          { nome: 'Amarelo', hex: '#FFC400' },
          { nome: 'Preto', hex: '#0A0A0A' },
          { nome: 'Off-white', hex: '#F2F0EB' },
        ],
        tipografia: 'Título pesado uppercase + Inter no texto',
        formato: '4:5',
        proibicoes: [
          'Sem foto de banco fingindo ser a frota',
          'Preço e condição só os confirmados',
          'Sem colchete de template aparecendo na peça',
        ],
      }),
    },
  }
}

export function slidesPadrao() {
  return FUNCOES.map(funcao => ({
    id: crypto.randomUUID(),
    funcao,
    titulo: '',
    corpo: '',
  }))
}

export function draftPadrao() {
  return {
    brandId: 'mb',
    mode: 'zero',
    tema: '',
    fonte: '',
    stage: 'criar', // criar | roteiro | editor | exportar
    pedidoGeradoEm: '',
    roteiroColado: '',
    slides: slidesPadrao(),
    aprovadoEm: '',
    legenda: '',
    canvaUrl: '',
    designCheck: {},
    mudancas: [],
    projetoId: '',
  }
}

function normalizarMarca(padrao, salva) {
  if (!salva || typeof salva !== 'object') return padrao
  const dna = { ...padrao.dna, ...(salva.dna || {}) }
  if (!Array.isArray(dna.tags) || dna.tags.length === 0) dna.tags = padrao.dna.tags
  if (!Array.isArray(dna.tagsAtivas)) dna.tagsAtivas = [...dna.tags]
  if (!Array.isArray(dna.palette) || dna.palette.length === 0) dna.palette = padrao.dna.palette
  if (!Array.isArray(dna.proibicoes)) dna.proibicoes = padrao.dna.proibicoes
  if (dna.formato !== '1:1') dna.formato = '4:5'
  return { ...padrao, ...salva, id: padrao.id, nome: padrao.nome, handle: padrao.handle, accent: padrao.accent, accentText: padrao.accentText, dna }
}

function normalizarDraft(salvo) {
  const padrao = draftPadrao()
  if (!salvo || typeof salvo !== 'object') return padrao
  const draft = { ...padrao, ...salvo }
  if (!['mb', 'ebenezer', 'bibip'].includes(draft.brandId)) draft.brandId = 'mb'
  if (!MODOS.some(modo => modo.id === draft.mode)) draft.mode = 'zero'
  if (!['criar', 'roteiro', 'editor', 'exportar'].includes(draft.stage)) draft.stage = 'criar'
  draft.slides =
    Array.isArray(salvo.slides) && salvo.slides.length > 0
      ? salvo.slides.map((slide, index) => ({
          id: slide.id || crypto.randomUUID(),
          funcao: slide.funcao || FUNCOES[Math.min(index, FUNCOES.length - 1)],
          titulo: slide.titulo || '',
          corpo: slide.corpo || '',
        }))
      : padrao.slides
  if (!draft.designCheck || typeof draft.designCheck !== 'object') draft.designCheck = {}
  if (!Array.isArray(draft.mudancas)) draft.mudancas = []
  return draft
}

export function criarItem(management) {
  return (management || []).find(item => item.kind === CRIAR_KIND) || null
}

export function criarState(management) {
  const item = criarItem(management)
  const padrao = marcasPadrao()
  return {
    brands: {
      mb: normalizarMarca(padrao.mb, item?.brands?.mb),
      ebenezer: normalizarMarca(padrao.ebenezer, item?.brands?.ebenezer),
      bibip: normalizarMarca(padrao.bibip, item?.brands?.bibip),
    },
    draft: normalizarDraft(item?.draft),
  }
}

export function upsertCriar(management, patch) {
  const atual = criarState(management)
  const next = {
    brands: patch.brands || atual.brands,
    draft: patch.draft || atual.draft,
  }
  const item = {
    id: criarItem(management)?.id || crypto.randomUUID(),
    kind: CRIAR_KIND,
    brands: next.brands,
    draft: next.draft,
    createdAt: criarItem(management)?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
  const rest = (management || []).filter(entry => entry.kind !== CRIAR_KIND)
  return [...rest, item]
}

/* ---------- pedidos pro zezinho (texto pra colar no chat) ---------- */

function dnaTexto(marca) {
  const dna = marca.dna
  return [
    `Marca: ${marca.nome} (${marca.handle})`,
    `Style DNA: ${dna.conceito}`,
    `Elementos: ${dna.tagsAtivas.join(', ') || '—'}`,
    `Palette: ${dna.palette.map(cor => `${cor.nome} ${cor.hex}`).join(' · ')}`,
    `Tipografia: ${dna.tipografia}`,
    `Formato: ${dna.formato}${dna.formato === '4:5' ? ' (1080×1350)' : ' (1080×1080)'}`,
    'Proibições da casa:',
    ...dna.proibicoes.map(regra => `- ${regra}`),
  ]
}

export function pedidoRoteiroTexto({ marca, draft }) {
  const modo = MODOS.find(item => item.id === draft.mode)
  const linhas = [
    `Zezinho, carrossel novo na Criar do Studio — marca ${marca.nome}`,
    '',
    `Tema: ${draft.tema.trim() || '(tema a definir contigo)'}`,
    `Modo: ${modo?.label || draft.mode}`,
  ]
  if (draft.mode !== 'zero' && draft.fonte.trim()) {
    linhas.push(`Fonte pra ${draft.mode === 'template' ? 'usar de estrutura' : 'reaproveitar'}: ${draft.fonte.trim()}`)
  }
  linhas.push(
    '',
    ...dnaTexto(marca),
    '',
    'Primeiro o ROTEIRO, cena a cena por função de slide (Capa, Tese, Prova, Passo, Virada, CTA — ajusta a quantidade se o tema pedir).',
    'Uma ideia por slide, hierarquia grande, capa que para o dedo: personagem grande olho pra câmera, palavra dominante, fundo saturado, curiosidade honesta.',
    'Nada de número, case ou preço inventado. Sem material real, copy honesta.',
    '',
    'Me devolve o roteiro neste formato pra eu colar de volta no Studio e aprovar:',
    'CAPA: título | corpo',
    'TESE: título | corpo',
    'PROVA: título | corpo',
    'PASSO: título | corpo',
    'VIRADA: título | corpo',
    'CTA: título | corpo',
    'LEGENDA: texto da legenda com CTA de uma ação',
    '',
    'Só monta a peça depois que eu aprovar o roteiro no Studio.',
  )
  return linhas.join('\n')
}

export function pedidoMudancaTexto({ marca, draft, slide, mudanca }) {
  return [
    `Zezinho, mudança travada num slide só — carrossel "${draft.tema.trim() || 'sem título'}" (${marca.nome})`,
    '',
    `Slide: ${slide.funcao} — "${slide.titulo || '(sem título)'}"`,
    `Mudança pedida: ${mudanca.trim()}`,
    '',
    'Trava: muda SÓ este slide. O resto do carrossel fica intocado,',
    'mesma identidade, mesma hierarquia, mesmas regras da casa.',
    `Style DNA: ${marca.dna.conceito} · formato ${marca.dna.formato}.`,
  ].join('\n')
}

/* ---------- roteiro colado -> slides por função ---------- */

const FUNCAO_ALIASES = {
  capa: 'Capa',
  tese: 'Tese',
  problema: 'Tese',
  prova: 'Prova',
  passo: 'Passo',
  passos: 'Passo',
  virada: 'Virada',
  cta: 'CTA',
  fechamento: 'CTA',
}

export function parseRoteiro(texto) {
  const bruto = String(texto || '').trim()
  if (!bruto) return { slides: [], legenda: '', erro: 'Cola o roteiro que o zezinho devolveu.' }
  const slides = []
  let legenda = ''
  let atual = null
  for (const linhaOriginal of bruto.split(/\r?\n/)) {
    const linha = linhaOriginal.trim().replace(/^#+\s*/, '').replace(/^\*\*(.+)\*\*$/, '$1')
    if (!linha) continue
    const match = linha.match(/^([A-Za-zÀ-ÿ]+)\s*[:—-]\s*(.*)$/)
    const chave = match ? match[1].toLowerCase() : ''
    if (chave === 'legenda') {
      legenda = match[2].trim()
      atual = { legenda: true }
      continue
    }
    if (match && FUNCAO_ALIASES[chave]) {
      const resto = match[2].trim()
      const [titulo, ...corpoPartes] = resto.split('|').map(parte => parte.trim())
      atual = {
        id: crypto.randomUUID(),
        funcao: FUNCAO_ALIASES[chave],
        titulo: titulo || '',
        corpo: corpoPartes.join(' | '),
      }
      slides.push(atual)
      continue
    }
    if (atual?.legenda) {
      legenda = `${legenda}\n${linha}`.trim()
    } else if (atual) {
      atual.corpo = atual.corpo ? `${atual.corpo}\n${linha}` : linha
    }
  }
  if (slides.length === 0) {
    return {
      slides: [],
      legenda: '',
      erro: 'Não achei as funções no texto. Formato: CAPA: título | corpo, uma função por linha.',
    }
  }
  return { slides, legenda, erro: '' }
}

export function roteiroPronto(slides) {
  const comTitulo = (slides || []).filter(slide => slide.titulo.trim())
  return comTitulo.length >= 3 && slides.some(slide => slide.funcao === 'Capa' && slide.titulo.trim())
}

/* ---------- exportação: ZIP store-only, sem biblioteca nova ---------- */

const CRC_TABLE = (() => {
  const table = new Int32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c
  }
  return table
})()

function crc32(bytes) {
  let crc = -1
  for (let i = 0; i < bytes.length; i += 1) {
    crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ bytes[i]) & 0xff]
  }
  return (crc ^ -1) >>> 0
}

/* ZIP sem compressão (PNG já é comprimido): cabeçalho local + diretório
   central, o suficiente pra qualquer descompactador abrir. */
export async function zipArquivos(arquivos) {
  const encoder = new TextEncoder()
  const partes = []
  const central = []
  let offset = 0
  const agora = new Date()
  const dosTime =
    ((agora.getHours() & 31) << 11) | ((agora.getMinutes() & 63) << 5) | ((Math.floor(agora.getSeconds() / 2)) & 31)
  const dosDate =
    (((Math.max(1980, agora.getFullYear()) - 1980) & 127) << 9) |
    (((agora.getMonth() + 1) & 15) << 5) |
    (agora.getDate() & 31)
  for (const arquivo of arquivos) {
    const nome = encoder.encode(arquivo.nome)
    const dados = new Uint8Array(await arquivo.blob.arrayBuffer())
    const crc = crc32(dados)
    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true)
    local.setUint16(4, 20, true)
    local.setUint16(6, 0x0800, true) // nome em UTF-8
    local.setUint16(8, 0, true) // store
    local.setUint16(10, dosTime, true)
    local.setUint16(12, dosDate, true)
    local.setUint32(14, crc, true)
    local.setUint32(18, dados.length, true)
    local.setUint32(22, dados.length, true)
    local.setUint16(26, nome.length, true)
    local.setUint16(28, 0, true)
    partes.push(new Uint8Array(local.buffer), nome, dados)

    const entrada = new DataView(new ArrayBuffer(46))
    entrada.setUint32(0, 0x02014b50, true)
    entrada.setUint16(4, 20, true)
    entrada.setUint16(6, 20, true)
    entrada.setUint16(8, 0x0800, true)
    entrada.setUint16(10, 0, true)
    entrada.setUint16(12, dosTime, true)
    entrada.setUint16(14, dosDate, true)
    entrada.setUint32(16, crc, true)
    entrada.setUint32(20, dados.length, true)
    entrada.setUint32(24, dados.length, true)
    entrada.setUint16(28, nome.length, true)
    entrada.setUint32(42, offset, true)
    central.push(new Uint8Array(entrada.buffer), nome)
    offset += 30 + nome.length + dados.length
  }
  const centralSize = central.reduce((soma, parte) => soma + parte.length, 0)
  const fim = new DataView(new ArrayBuffer(22))
  fim.setUint32(0, 0x06054b50, true)
  fim.setUint16(8, arquivos.length, true)
  fim.setUint16(10, arquivos.length, true)
  fim.setUint32(12, centralSize, true)
  fim.setUint32(16, offset, true)
  return new Blob([...partes, ...central, new Uint8Array(fim.buffer)], { type: 'application/zip' })
}

export function slugify(texto) {
  return (
    String(texto || 'carrossel')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'carrossel'
  )
}

/* PNG do slide do roteiro (prévia visual honesta, não é a peça final):
   fundo no accent da marca, função em mono, título Syne, corpo Inter.
   Quando o PNG final é anexado no slide, o ZIP usa o anexo. */
export function pngDoSlideRoteiro({ marca, slide, index, total }) {
  const formato = marca.dna.formato
  const width = 1080
  const height = formato === '1:1' ? 1080 : 1350
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = marca.accent
  ctx.fillRect(0, 0, width, height)
  // halftone discreto no canto, longe do texto
  ctx.fillStyle = marca.accentText
  ctx.globalAlpha = 0.16
  for (let row = 0; row < 7; row += 1) {
    for (let col = 0; col < 7; col += 1) {
      ctx.beginPath()
      ctx.arc(width - 70 - col * 34, 70 + row * 34, 7 - row * 0.6, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.globalAlpha = 1
  ctx.fillStyle = marca.accentText
  const margin = 84
  const maxWidth = width - margin * 2
  ctx.font = '700 30px "JetBrains Mono", monospace'
  ctx.fillText(`${slide.funcao.toUpperCase()} · ${marca.nome.toUpperCase()}`, margin, 130)

  function quebrar(texto, font) {
    ctx.font = font
    const linhas = []
    for (const paragrafo of String(texto || '').split('\n')) {
      let linha = ''
      for (const palavra of paragrafo.split(/\s+/).filter(Boolean)) {
        const teste = linha ? `${linha} ${palavra}` : palavra
        if (ctx.measureText(teste).width > maxWidth && linha) {
          linhas.push(linha)
          linha = palavra
        } else {
          linha = teste
        }
      }
      if (linha) linhas.push(linha)
    }
    return linhas
  }

  const titulo = (slide.titulo || slide.funcao).toUpperCase()
  let tituloSize = slide.funcao === 'Capa' ? 104 : 84
  let linhasTitulo = quebrar(titulo, `800 ${tituloSize}px Syne, sans-serif`)
  while (linhasTitulo.length > 4 && tituloSize > 52) {
    tituloSize -= 8
    linhasTitulo = quebrar(titulo, `800 ${tituloSize}px Syne, sans-serif`)
  }
  ctx.font = `800 ${tituloSize}px Syne, sans-serif`
  let y = 250
  for (const linha of linhasTitulo) {
    y += tituloSize * 1.04
    ctx.fillText(linha, margin, y)
  }
  if (slide.corpo?.trim()) {
    ctx.font = '500 40px Inter, sans-serif'
    y += 56
    for (const linha of quebrar(slide.corpo, '500 40px Inter, sans-serif').slice(0, 7)) {
      y += 54
      ctx.fillText(linha, margin, y)
    }
  }
  ctx.font = '700 28px "JetBrains Mono", monospace'
  ctx.fillText(marca.handle, margin, height - 72)
  void index
  void total
  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
}
