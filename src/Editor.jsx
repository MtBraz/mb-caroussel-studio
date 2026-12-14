import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import './Editor.css'
import { riseItem, staggerContainer, useFeedback } from './anim'
import { fontStack, resolveIdentity } from './identity'
import { blankCinema, blankPapel, cinemaOf, papelItems, papelOf } from './cinema'

const SLIDE_TYPES = ['Capa', 'Conteúdo', 'CTA']
const STATUSES = ['Rascunho', 'Em edição', 'Concluído']
const IMAGE_MODES = [
  { value: 'none', label: 'Sem imagem' },
  { value: 'background', label: 'Fundo' },
  { value: 'panel', label: 'Destaque' },
]
const LAYOUTS = [
  { value: 'padrao', label: 'Padrão' },
  { value: 'comparacao', label: 'Comparação ✕ / ✓' },
  { value: 'checklist', label: 'Checklist' },
  { value: 'card', label: 'Card copia e cola' },
  { value: 'passo', label: 'Passo numerado' },
  { value: 'cinema', label: 'Cinema (capa em camadas)' },
  { value: 'editorial', label: 'Editorial claro (prova)' },
  { value: 'papel', label: 'Papel (caderno)' },
]

const EXPORT_WIDTH = 1080
const EXPORT_HEIGHT = 1350
// Teto do dataURL guardado por imagem (~0,85 MB de arquivo). O localStorage
// inteiro costuma caber ~5 MB, então imagem maior que isso é recusada com
// aviso em vez de quebrar o salvamento do projeto.
const MAX_IMAGE_CHARS = 1150000
const MAX_STORAGE_CHARS = 4300000
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024

const ROTEIRO_MODEL = `Crie o roteiro de um carrossel de Instagram e responda SOMENTE neste formato, sem texto antes ou depois:

Slide 1
Tipo: capa
Kicker: RÓTULO CURTO
Título: Gancho forte com *uma palavra* em destaque
Corpo: Uma ou duas linhas de apoio, com prova real.
---
Slide 2
Tipo: conteúdo
Kicker: 01 — O PONTO
Título: Um ponto por slide
Corpo: Desenvolvimento curto e utilizável.
---
Slide 3
Tipo: conteúdo
Layout: comparacao
Kicker: ERRO × CONSERTO
Título: Antes e *depois*
Antes:
✕ Título genérico
✕ Três cards iguais
Depois:
✓ Gancho com tensão
✓ Um ponto por slide
---
Slide 4
Tipo: conteúdo
Layout: checklist
Kicker: TESTE DE 1 MINUTO
Título: Checklist *rápido*
Itens:
[ ] Gancho nos 3 primeiros segundos
[x] Prova real no meio
[ ] CTA com palavra-chave
---
Slide 5
Tipo: conteúdo
Layout: card
Kicker: PROMPT PRONTO
Título: Copia e *cola*
Aba: COPIA E COLA
Card: Aja como estrategista de conteúdo e crie 10 ideias de posts para [nicho], cada uma com gancho, formato e CTA.
Chips:
TEMPO: 1 minuto
SAÍDA: 10 ideias
USO: pauta da semana
---
Slide 6
Tipo: conteúdo
Layout: passo
Número: 01
Kicker: PASSO A PASSO
Título: Comece pelo *gancho*
Corpo: Escreva a promessa ou a tensão antes de pensar no design.
---
Slide 7
Tipo: cta
Kicker: SALVA PRA DEPOIS
Título: Comenta a *palavra-chave*
Corpo: O que a pessoa recebe no direct ao comentar.

LEGENDA:
Primeira linha repetindo o gancho da capa, desenvolvimento curto, CTA com a palavra-chave e 3 a 5 hashtags do nicho.`

/* ------------------------------------------------------------------ */
/* Cores                                                               */
/* ------------------------------------------------------------------ */

function hexToRgb(hex) {
  const clean = String(hex || '').replace('#', '')
  const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean
  const value = Number.parseInt(full, 16)
  if (Number.isNaN(value) || full.length !== 6) return { r: 10, g: 10, b: 10 }
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 }
}

function luminance(hex) {
  const { r, g, b } = hexToRgb(hex)
  const channel = v => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

function textColorFor(background) {
  return luminance(background) > 0.35 ? '#0A0A0A' : '#F2F0EB'
}

function hexToRgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex)
  return `rgba(${r},${g},${b},${alpha})`
}

function slugify(text) {
  return (
    String(text || 'carrossel')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'carrossel'
  )
}

/* ------------------------------------------------------------------ */
/* Título com destaque *palavra*                                       */
/* ------------------------------------------------------------------ */

// Quebra o título em palavras, marcando as que estão entre *asteriscos*.
function titleTokens(text) {
  const tokens = []
  const source = String(text || '')
  const pattern = /\*([^*]+)\*/g
  let lastIndex = 0
  let match = pattern.exec(source)

  function pushWords(chunk, highlight) {
    for (const word of chunk.replace(/\*/g, '').split(/\s+/).filter(Boolean)) {
      tokens.push({ word, highlight })
    }
  }

  while (match) {
    pushWords(source.slice(lastIndex, match.index), false)
    pushWords(match[1], true)
    lastIndex = match.index + match[0].length
    match = pattern.exec(source)
  }
  pushWords(source.slice(lastIndex), false)
  return tokens
}

function plainTitle(text) {
  return String(text || '').replace(/\*/g, '')
}

function renderTitle(text, accent) {
  const tokens = titleTokens(text)
  if (tokens.length === 0) return 'Sem título'
  return tokens.map((token, index) => (
    <span key={index}>
      {index > 0 ? ' ' : ''}
      {token.highlight ? <span style={{ color: accent }}>{token.word}</span> : token.word}
    </span>
  ))
}

// Título Editorial: sans pesada caixa baixa + *palavra* serifada itálica.
function renderPapelTitle(title, accent) {
  const parts = String(title || 'Título do slide').split(/(\*[^*]+\*)/g).filter(Boolean)
  return parts.map((part, i) =>
    part.startsWith('*') && part.endsWith('*') ? (
      <span key={i} className="papel-title-accent" style={{ color: accent }}>{part.slice(1, -1)}</span>
    ) : (
      <span key={i}>{part}</span>
    ),
  )
}

function renderEditorialTitle(text, accent) {
  const tokens = titleTokens(text)
  if (tokens.length === 0) return 'Sem título'
  return tokens.map((token, index) => (
    <span key={index}>
      {index > 0 ? ' ' : ''}
      {token.highlight ? (
        <em className="editorial-serif" style={{ color: accent }}>{token.word.toLowerCase()}</em>
      ) : (
        token.word.toLowerCase()
      )}
    </span>
  ))
}

/* ------------------------------------------------------------------ */
/* Parser de roteiro colado                                            */
/* ------------------------------------------------------------------ */

function stripAccents(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function normalizeType(value) {
  const clean = stripAccents(value)
  if (clean.startsWith('capa')) return 'Capa'
  if (clean.startsWith('cta') || clean.startsWith('chamada')) return 'CTA'
  if (clean.startsWith('conteudo') || clean.startsWith('miolo')) return 'Conteúdo'
  return ''
}

function normalizeLayout(value) {
  const clean = stripAccents(value)
  if (clean.startsWith('comparacao') || clean.startsWith('antes')) return 'comparacao'
  if (clean.startsWith('checklist') || clean.startsWith('lista')) return 'checklist'
  if (clean.startsWith('card') || clean.startsWith('copia')) return 'card'
  if (clean.startsWith('passo') || clean.startsWith('numero')) return 'passo'
  if (clean.startsWith('cinema') || clean.startsWith('capa cinema')) return 'cinema'
  if (clean.startsWith('editorial') || clean.startsWith('claro') || clean.startsWith('prova')) return 'editorial'
  if (['papel', 'caderno', 'ranking', 'etapas', 'timeline'].includes(clean)) return 'papel'
  return 'padrao'
}

function slideLayout(slide) {
  return normalizeLayout(slide?.layout || 'padrao')
}

// Linhas de itens: aceita "- item", "✕ item", "✓ item", "[ ] item", "[x] item".
function parseItemLines(text) {
  return String(text || '')
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const checked = /^\[(x|X)\]\s*/.test(line)
      const label = line
        .replace(/^\[(x|X| )\]\s*/, '')
        .replace(/^[-•✕✗×✓✔]\s*/, '')
        .trim()
      return label ? { label: cleanMarkdownLine(label), checked } : null
    })
    .filter(Boolean)
}

function itemsToText(items) {
  if (Array.isArray(items)) {
    return items
      .map(item =>
        typeof item === 'string'
          ? item
          : `${item?.checked ? '[x] ' : ''}${item?.label || item?.texto || ''}`,
      )
      .filter(line => line.trim())
      .join('\n')
  }
  return String(items || '').trim()
}

function parseChips(text) {
  return String(text || '')
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const match = line.match(/^([^:]{1,24}):\s*(.+)$/)
      return match
        ? { key: match[1].trim().toUpperCase(), value: match[2].trim() }
        : { key: '', value: line }
    })
    .slice(0, 4)
}

function cleanMarkdownLine(line) {
  return line
    .replace(/^#{1,6}\s+/, '')
    .replace(/\*\*([^*]+)\*\*/g, '*$1*')
    .trim()
}

function cleanBody(text) {
  return String(text || '')
    .split('\n')
    .map(line => cleanMarkdownLine(line).replace(/^[-•]\s+/, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function slideFromObject(item) {
  if (!item || typeof item !== 'object') return null
  const title = item.title ?? item.titulo ?? item['título'] ?? ''
  const body = item.body ?? item.corpo ?? item.texto ?? ''
  const kicker = item.kicker ?? item.rotulo ?? item['rótulo'] ?? item.label ?? ''
  const type = normalizeType(item.type ?? item.tipo ?? '')
  const layout = normalizeLayout(item.layout ?? item.formato ?? 'padrao')
  const compareLeftItems = itemsToText(
    item.compareLeftItems ?? item.antes ?? item.errado ?? item.leftItems ?? '',
  )
  const compareRightItems = itemsToText(
    item.compareRightItems ?? item.depois ?? item.certo ?? item.rightItems ?? '',
  )
  const checklistItems = itemsToText(item.checklistItems ?? item.itens ?? item.checklist ?? '')
  const cardText = String(item.cardText ?? item.card ?? item.prompt ?? '').trim()
  const cardChips = itemsToText(item.cardChips ?? item.chips ?? '')
  if (
    !String(title).trim() &&
    !String(body).trim() &&
    !compareLeftItems &&
    !compareRightItems &&
    !checklistItems &&
    !cardText
  ) {
    return null
  }
  return {
    kicker: String(kicker || '').trim(),
    title: cleanMarkdownLine(String(title || '')),
    body: cleanBody(String(body || '')),
    type,
    layout,
    compareLeftLabel: String(item.compareLeftLabel ?? item.rotuloAntes ?? 'ANTES').trim() || 'ANTES',
    compareRightLabel:
      String(item.compareRightLabel ?? item.rotuloDepois ?? 'DEPOIS').trim() || 'DEPOIS',
    compareLeftItems,
    compareRightItems,
    checklistItems,
    cardLabel: String(item.cardLabel ?? item.aba ?? 'COPIA E COLA').trim() || 'COPIA E COLA',
    cardText,
    cardChips,
    stepNumber: String(item.stepNumber ?? item.numero ?? item['número'] ?? '').trim(),
  }
}

function parseJsonRoteiro(text) {
  const trimmed = text.trim()
  if (!trimmed.startsWith('[') && !trimmed.startsWith('{')) return null
  let data
  try {
    data = JSON.parse(trimmed)
  } catch {
    return null
  }
  const list = Array.isArray(data) ? data : data.slides
  if (!Array.isArray(list)) return null
  const slides = list.map(slideFromObject).filter(Boolean)
  const caption = Array.isArray(data) ? '' : String(data.caption ?? data.legenda ?? '').trim()
  return { slides, caption }
}

const FIELD_PATTERN =
  /^(kicker|rótulo|rotulo|título|titulo|corpo|texto|tipo|layout|antes|depois|errado|certo|itens|checklist|card|chips|aba|número|numero)\s*:\s*(.*)$/i
const SEPARATOR_PATTERN = /^\s*(-{3,}|={3,}|\*{3,})\s*$/
const HEADER_PATTERN = /^\s*(?:slide\s*0?\d+|capa|cta)\s*(?:[:\-–—.)]\s*)?(.*)$/i
const NUMBERED_HEADER_PATTERN = /^\s*0?\d{1,2}\s*[.)]\s+(.+)$/

function parseTextRoteiro(text) {
  let main = text.replace(/\r\n/g, '\n')
  let caption = ''

  const legendaMatch = main.match(/(^|\n)\s*legenda\s*:\s*\n?/i)
  if (legendaMatch) {
    caption = main.slice(legendaMatch.index + legendaMatch[0].length).trim()
    main = main.slice(0, legendaMatch.index)
  }

  const blocks = []
  let current = null

  function startBlock(typeHint = '', firstLine = '') {
    current = { typeHint, lines: firstLine ? [firstLine] : [] }
    blocks.push(current)
  }

  for (const rawLine of main.split('\n')) {
    const line = rawLine.trimEnd()
    const trimmed = line.trim()

    if (SEPARATOR_PATTERN.test(trimmed)) {
      current = null
      continue
    }

    const header = trimmed.match(HEADER_PATTERN)
    const isExplicitHeader =
      header && /^(slide|capa|cta)\b/i.test(trimmed) && !FIELD_PATTERN.test(trimmed)
    if (isExplicitHeader) {
      const word = stripAccents(trimmed.split(/[\s:\-–—.)]/)[0])
      const typeHint = word === 'capa' ? 'Capa' : word === 'cta' ? 'CTA' : ''
      // "Capa: Título" / "Slide 1: Título" — o resto da linha é conteúdo.
      const rest = (header[1] || '').trim()
      const restIsContent = rest && !/^\d+$/.test(rest)
      startBlock(typeHint, restIsContent ? rest : '')
      continue
    }

    const numbered = trimmed.match(NUMBERED_HEADER_PATTERN)
    if (numbered && (!current || current.lines.every(l => !l.trim()))) {
      startBlock('', numbered[1].trim())
      continue
    }
    if (numbered && current && current.lines.some(l => l.trim())) {
      // "1. Título" / "2. Título" em sequência também separa slides quando o
      // bloco atual não usa campos nomeados (senão pode ser lista do corpo).
      const hasField = current.lines.some(l => FIELD_PATTERN.test(l.trim()))
      if (!hasField) {
        startBlock('', numbered[1].trim())
        continue
      }
    }

    if (!current) {
      if (!trimmed) continue
      startBlock()
    }
    current.lines.push(line)
  }

  const slides = []
  for (const block of blocks) {
    const fields = {
      kicker: '',
      title: '',
      body: '',
      type: '',
      layout: '',
      compareLeftItems: '',
      compareRightItems: '',
      checklistItems: '',
      cardText: '',
      cardChips: '',
      cardLabel: '',
      stepNumber: '',
    }
    const intro = []
    let activeField = null

    for (const rawLine of block.lines) {
      const trimmed = rawLine.trim()
      const fieldMatch = trimmed.match(FIELD_PATTERN)
      if (fieldMatch) {
        const key = stripAccents(fieldMatch[1])
        activeField =
          key === 'kicker' || key === 'rotulo'
            ? 'kicker'
            : key === 'titulo'
              ? 'title'
              : key === 'tipo'
                ? 'type'
                : key === 'layout'
                  ? 'layout'
                  : key === 'antes' || key === 'errado'
                    ? 'compareLeftItems'
                    : key === 'depois' || key === 'certo'
                      ? 'compareRightItems'
                      : key === 'itens' || key === 'checklist'
                        ? 'checklistItems'
                        : key === 'card'
                          ? 'cardText'
                          : key === 'chips'
                            ? 'cardChips'
                            : key === 'aba'
                              ? 'cardLabel'
                              : key === 'numero'
                                ? 'stepNumber'
                                : 'body'
        fields[activeField] = fieldMatch[2].trim()
      } else if (activeField) {
        // Linha de item marcado (✕/✓/[ ]/-) depois de um campo curto é item
        // do layout, não continuação do título/rótulo.
        const shortFields = ['title', 'kicker', 'type', 'layout', 'stepNumber', 'cardLabel']
        if (shortFields.includes(activeField) && /^(✕|✗|×|✓|✔|\[(x|X| )\]|[-•])\s*/.test(trimmed)) {
          activeField = 'body'
        }
        fields[activeField] = `${fields[activeField]}\n${rawLine}`.trim()
      } else {
        intro.push(rawLine)
      }
    }

    const introLines = intro.map(l => l.trim()).filter(Boolean)
    if (!fields.title && introLines.length > 0) {
      fields.title = introLines[0]
      if (!fields.body && introLines.length > 1) fields.body = introLines.slice(1).join('\n')
    } else if (fields.title && !fields.body && introLines.length > 0) {
      fields.body = introLines.join('\n')
    }

    // Itens marcados soltos no corpo/intro viram os itens do layout:
    // "✕ ..." e "✓ ..." para comparação, "- ..." e "[ ]/[x] ..." para checklist.
    const layout = normalizeLayout(fields.layout || 'padrao')
    const markerLines = `${fields.body || ''}\n${intro.join('\n')}`
      .split('\n')
      .map(line => line.trim())
      .filter(Boolean)
    if (!fields.compareLeftItems) {
      fields.compareLeftItems = markerLines
        .filter(line => /^[✕✗×]\s*/.test(line))
        .join('\n')
    }
    if (!fields.compareRightItems) {
      fields.compareRightItems = markerLines
        .filter(line => /^[✓✔]\s*/.test(line))
        .join('\n')
    }
    if (!fields.checklistItems && layout === 'checklist') {
      fields.checklistItems = markerLines
        .filter(line => /^(\[(x|X| )\]|[-•])\s*/.test(line))
        .join('\n')
    }
    // Linhas que viraram itens saem do corpo para não duplicar no slide.
    const consumed = new Set(
      [
        ...String(fields.compareLeftItems || '').split('\n'),
        ...String(fields.compareRightItems || '').split('\n'),
        ...(layout === 'checklist' ? String(fields.checklistItems || '').split('\n') : []),
      ]
        .map(line => line.trim())
        .filter(Boolean),
    )
    if (consumed.size > 0) {
      fields.body = String(fields.body || '')
        .split('\n')
        .filter(line => !consumed.has(line.trim()))
        .join('\n')
    }

    const title = cleanMarkdownLine(fields.title || '')
    const body = cleanBody(fields.body || '')
    const hasLayoutContent =
      fields.compareLeftItems ||
      fields.compareRightItems ||
      fields.checklistItems ||
      fields.cardText
    if (!title && !body && !hasLayoutContent) continue

    slides.push({
      kicker: (fields.kicker || '').trim(),
      title,
      body,
      type: normalizeType(fields.type) || block.typeHint || '',
      layout,
      compareLeftLabel: 'ANTES',
      compareRightLabel: 'DEPOIS',
      compareLeftItems: String(fields.compareLeftItems || '').trim(),
      compareRightItems: String(fields.compareRightItems || '').trim(),
      checklistItems: String(fields.checklistItems || '').trim(),
      cardLabel: (fields.cardLabel || '').trim() || 'COPIA E COLA',
      cardText: String(fields.cardText || '').trim(),
      cardChips: String(fields.cardChips || '').trim(),
      stepNumber: (fields.stepNumber || '').trim(),
    })
  }

  return { slides, caption }
}

const CTA_HINT = /\b(comenta|comente|salva|salve|arrasta|arraste|link|direct|manda|chama)\b/i

function parseRoteiro(text) {
  const trimmed = String(text || '').trim()
  if (!trimmed) return { slides: [], caption: '' }
  // Texto com cara de JSON que não parseia é erro, não um slide de título "{".
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const json = parseJsonRoteiro(text)
    if (!json) return { slides: [], caption: '' }
    return finishParse(json)
  }
  return finishParse(parseTextRoteiro(text))
}

function finishParse(parsed) {
  const slides = parsed.slides.map((slide, index, all) => {
    let type = slide.type
    if (!type) {
      if (index === 0) type = 'Capa'
      else if (index === all.length - 1 && CTA_HINT.test(`${slide.title} ${slide.body}`)) type = 'CTA'
      else type = 'Conteúdo'
    }
    return { ...slide, type }
  })

  return { slides, caption: parsed.caption || '' }
}

/* ------------------------------------------------------------------ */
/* Imagem do slide: compressão para caber no localStorage              */
/* ------------------------------------------------------------------ */

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

function storageChars() {
  let total = 0
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)
      total += (key?.length || 0) + (localStorage.getItem(key)?.length || 0)
    }
  } catch {
    return 0
  }
  return total
}

async function loadImageSource(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' })
    } catch {
      try {
        return await createImageBitmap(file)
      } catch {
        /* cai para o <img> abaixo */
      }
    }
  }
  const url = URL.createObjectURL(file)
  const img = new Image()
  img.src = url
  await img.decode()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  return img
}

function sourceSize(source) {
  return {
    width: source.naturalWidth || source.width,
    height: source.naturalHeight || source.height,
  }
}

function detectAlpha(source, width, height) {
  try {
    const sample = document.createElement('canvas')
    const scale = Math.min(1, 320 / Math.max(width, height))
    sample.width = Math.max(1, Math.round(width * scale))
    sample.height = Math.max(1, Math.round(height * scale))
    const ctx = sample.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(source, 0, 0, sample.width, sample.height)
    const data = ctx.getImageData(0, 0, sample.width, sample.height).data
    for (let i = 3; i < data.length; i += 16) {
      if (data[i] < 250) return true
    }
  } catch {
    return false
  }
  return false
}

async function processImageFile(file) {
  if (!file.type.startsWith('image/')) {
    throw new Error('Esse arquivo não é uma imagem. Envie PNG, JPG ou WebP.')
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(
      `Imagem grande demais (${formatBytes(file.size)}). Envie uma com até 25 MB que eu comprimo aqui.`,
    )
  }

  const source = await loadImageSource(file)
  const { width, height } = sourceSize(source)
  if (!width || !height) throw new Error('Não consegui ler essa imagem. Tente outra.')

  const hasAlpha = detectAlpha(source, width, height)
  const fit = Math.min(1, EXPORT_WIDTH / width, EXPORT_HEIGHT / height)

  // Imagem já no tamanho certo e leve: guarda o arquivo original, sem
  // re-codificar (preserva qualidade e transparência exatamente como veio).
  if (
    fit === 1 &&
    file.size <= 800 * 1024 &&
    ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
  ) {
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = reject
      reader.readAsDataURL(file)
    })
    if (typeof dataUrl === 'string' && dataUrl.length <= MAX_IMAGE_CHARS) {
      return { dataUrl, width, height, hasAlpha }
    }
  }

  for (const factor of [1, 0.85, 0.7, 0.55, 0.42]) {
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(width * fit * factor))
    canvas.height = Math.max(1, Math.round(height * fit * factor))
    const ctx = canvas.getContext('2d')
    if (!hasAlpha) {
      ctx.fillStyle = '#0A0A0A'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height)

    const candidates = hasAlpha
      ? [canvas.toDataURL('image/webp', 0.9), canvas.toDataURL('image/png')]
      : [0.88, 0.8, 0.72].map(quality => canvas.toDataURL('image/jpeg', quality))

    // Se o navegador não codifica WebP, ele devolve PNG — tudo bem,
    // a transparência continua preservada.
    const fitting = candidates
      .filter(dataUrl => dataUrl.length <= MAX_IMAGE_CHARS)
      .sort((a, b) => b.length - a.length)[0]
    if (fitting) {
      return { dataUrl: fitting, width: canvas.width, height: canvas.height, hasAlpha }
    }
  }

  throw new Error(
    'Mesmo comprimida, essa imagem ficou grande demais para o armazenamento do navegador. ' +
      'Tente uma versão menor ou com menos detalhe (objeto recortado em PNG costuma pesar).',
  )
}

function loadExportImage(dataUrl) {
  return new Promise(resolve => {
    if (!dataUrl) {
      resolve(null)
      return
    }
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = dataUrl
  })
}

function slideImageMode(slide) {
  if (!slide?.image) return 'none'
  return slide.imageMode === 'background' || slide.imageMode === 'panel'
    ? slide.imageMode
    : 'panel'
}

// Nos layouts internos o painel de imagem (Destaque) não cabe junto do
// conteúdo estruturado; a imagem continua valendo como Fundo com overlay.
function effectiveImageMode(slide) {
  const mode = slideImageMode(slide)
  if (slideLayout(slide) === 'cinema') return slide?.image ? 'background' : 'none'
  if (mode === 'panel' && slideLayout(slide) !== 'padrao' && slideLayout(slide) !== 'editorial') return 'none'
  return mode
}

function slideDarken(slide) {
  const value = Number(slide?.imageDarken)
  return Number.isFinite(value) ? Math.min(92, Math.max(0, value)) : 55
}

function slideFocalY(slide) {
  const value = Number(slide?.imageFocalY)
  return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 50
}

/* ------------------------------------------------------------------ */
/* Exportação PNG 1080×1350                                            */
/* ------------------------------------------------------------------ */

function wrapText(ctx, text, maxWidth) {
  const lines = []
  for (const paragraph of String(text || '').split('\n')) {
    const words = paragraph.split(/\s+/).filter(Boolean)
    if (words.length === 0) {
      lines.push('')
      continue
    }
    let line = words[0]
    for (let i = 1; i < words.length; i += 1) {
      const attempt = `${line} ${words[i]}`
      if (ctx.measureText(attempt).width <= maxWidth) {
        line = attempt
      } else {
        lines.push(line)
        line = words[i]
      }
    }
    lines.push(line)
  }
  return lines
}

function wrapTitleTokens(ctx, tokens, maxWidth) {
  const spaceWidth = ctx.measureText(' ').width
  const lines = []
  let line = []
  let lineWidth = 0

  for (const token of tokens) {
    const word = token.word.toUpperCase()
    const wordWidth = ctx.measureText(word).width
    const needed = line.length === 0 ? wordWidth : lineWidth + spaceWidth + wordWidth
    if (line.length > 0 && needed > maxWidth) {
      lines.push(line)
      line = [{ ...token, word, width: wordWidth }]
      lineWidth = wordWidth
    } else {
      line.push({ ...token, word, width: wordWidth })
      lineWidth = needed
    }
  }
  if (line.length > 0) lines.push(line)
  return { lines, spaceWidth }
}

function fitTitle(ctx, text, maxWidth, maxHeight, startSize, titleFont = 'Syne') {
  const tokens = titleTokens(text)
  let size = startSize
  let wrapped = { lines: [], spaceWidth: 0 }
  while (size > 40) {
    ctx.font = `800 ${size}px ${titleFont}, Syne, Inter, sans-serif`
    wrapped = wrapTitleTokens(ctx, tokens, maxWidth)
    if (wrapped.lines.length * size * 1.04 <= maxHeight) break
    size -= 6
  }
  return { size, ...wrapped }
}

function drawCover(ctx, img, x, y, width, height, focalY) {
  const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight)
  const drawWidth = img.naturalWidth * scale
  const drawHeight = img.naturalHeight * scale
  const dx = x + (width - drawWidth) / 2
  const dy = y + ((height - drawHeight) * focalY) / 100
  ctx.drawImage(img, dx, dy, drawWidth, drawHeight)
}

function drawLayoutContent(ctx, { slide, layout, x, y, width, height, accent, text, muted, background, bodyFont = 'Inter' }) {
  const dark = luminance(background) <= 0.35
  const panelFill = dark ? 'rgba(242,240,235,0.06)' : 'rgba(10,10,10,0.05)'
  const panelBorder = dark ? 'rgba(242,240,235,0.22)' : 'rgba(10,10,10,0.2)'

  if (layout === 'comparacao') {
    const gap = 28
    const panelWidth = (width - gap) / 2
    const sides = [
      {
        label: slide.compareLeftLabel || 'ANTES',
        symbol: '✕',
        color: '#E5484D',
        items: parseItemLines(slide.compareLeftItems),
      },
      {
        label: slide.compareRightLabel || 'DEPOIS',
        symbol: '✓',
        color: accent,
        items: parseItemLines(slide.compareRightItems),
      },
    ]
    sides.forEach((side, sideIndex) => {
      const px = x + sideIndex * (panelWidth + gap)
      ctx.fillStyle = panelFill
      ctx.beginPath()
      ctx.roundRect(px, y, panelWidth, height, 32)
      ctx.fill()
      ctx.strokeStyle = sideIndex === 1 ? accent : panelBorder
      ctx.lineWidth = sideIndex === 1 ? 3 : 2
      ctx.beginPath()
      ctx.roundRect(px, y, panelWidth, height, 32)
      ctx.stroke()
      ctx.fillStyle = side.color
      ctx.font = '700 34px "JetBrains Mono", monospace'
      ctx.fillText(`${side.symbol} ${String(side.label).toUpperCase()}`, px + 36, y + 66)
      let itemY = y + 138
      ctx.font = `400 36px ${bodyFont}, Inter, sans-serif`
      for (const item of side.items.slice(0, 6)) {
        const lines = wrapText(ctx, item.label, panelWidth - 118).slice(0, 3)
        ctx.fillStyle = side.color
        ctx.font = `700 34px ${bodyFont}, Inter, sans-serif`
        ctx.fillText(side.symbol, px + 36, itemY)
        ctx.font = `400 36px ${bodyFont}, Inter, sans-serif`
        ctx.fillStyle = sideIndex === 1 ? text : muted
        for (const line of lines) {
          if (itemY > y + height - 36) break
          ctx.fillText(line, px + 84, itemY)
          itemY += 46
        }
        itemY += 26
        if (itemY > y + height - 60) break
      }
    })
    return
  }

  if (layout === 'checklist') {
    ctx.strokeStyle = accent
    ctx.lineWidth = 2
    ctx.setLineDash([14, 12])
    ctx.beginPath()
    ctx.roundRect(x, y, width, height, 32)
    ctx.stroke()
    ctx.setLineDash([])
    const items = parseItemLines(slide.checklistItems).slice(0, 7)
    let itemY = y + 78
    for (const item of items) {
      ctx.font = `500 40px ${bodyFont}, Inter, sans-serif`
      const lines = wrapText(ctx, item.label, width - 190).slice(0, 2)
      ctx.strokeStyle = accent
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.roundRect(x + 44, itemY - 38, 46, 46, 10)
      ctx.stroke()
      if (item.checked) {
        ctx.fillStyle = accent
        ctx.font = `700 40px ${bodyFont}, Inter, sans-serif`
        ctx.fillText('✓', x + 52, itemY)
      }
      ctx.font = `500 40px ${bodyFont}, Inter, sans-serif`
      ctx.fillStyle = text
      for (const line of lines) {
        if (itemY > y + height - 30) break
        ctx.fillText(line, x + 126, itemY)
        itemY += 52
      }
      itemY += 34
      if (itemY > y + height - 70) break
    }
    return
  }

  if (layout === 'card') {
    const chips = parseChips(slide.cardChips)
    const chipsHeight = chips.length ? 118 : 24
    const frameHeight = Math.max(240, height - chipsHeight)
    ctx.fillStyle = panelFill
    ctx.beginPath()
    ctx.roundRect(x, y, width, frameHeight, 28)
    ctx.fill()
    ctx.strokeStyle = accent
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.roundRect(x, y, width, frameHeight, 28)
    ctx.stroke()
    // Aba do frame de seleção
    const tabLabel = String(slide.cardLabel || 'COPIA E COLA').toUpperCase()
    ctx.font = '700 28px "JetBrains Mono", monospace'
    const tabWidth = ctx.measureText(tabLabel).width + 44
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.roundRect(x, y - 26, tabWidth, 52, 12)
    ctx.fill()
    ctx.fillStyle = textColorFor(accent)
    ctx.textBaseline = 'middle'
    ctx.fillText(tabLabel, x + 22, y + 2)
    ctx.textBaseline = 'alphabetic'
    // Alças nos cantos
    ctx.fillStyle = accent
    for (const [hx, hy] of [
      [x, y],
      [x + width, y],
      [x, y + frameHeight],
      [x + width, y + frameHeight],
    ]) {
      ctx.beginPath()
      ctx.roundRect(hx - 13, hy - 13, 26, 26, 6)
      ctx.fill()
    }
    ctx.font = '500 37px "JetBrains Mono", monospace'
    ctx.fillStyle = text
    let textY = y + 92
    for (const line of wrapText(ctx, slide.cardText || '', width - 96).slice(0, 9)) {
      if (textY > y + frameHeight - 40) break
      ctx.fillText(line, x + 48, textY)
      textY += 56
    }
    // Chips mono CHAVE: valor
    let chipX = x
    const chipY = y + frameHeight + 34
    ctx.font = '600 27px "JetBrains Mono", monospace'
    for (const chip of chips) {
      const label = chip.key ? `${chip.key}: ${chip.value}` : chip.value
      const chipWidth = ctx.measureText(label).width + 44
      if (chipX + chipWidth > x + width) break
      ctx.strokeStyle = panelBorder
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.roundRect(chipX, chipY, chipWidth, 56, 28)
      ctx.stroke()
      ctx.fillStyle = muted
      ctx.textBaseline = 'middle'
      ctx.fillText(label, chipX + 22, chipY + 30)
      ctx.textBaseline = 'alphabetic'
      chipX += chipWidth + 18
    }
  }
}

/* ---- v19: exportação do layout Cinema (camadas de pôster) ---- */

function drawCoverZoom(ctx, img, zoom, posX, posY) {
  const scale =
    Math.max(EXPORT_WIDTH / img.naturalWidth, EXPORT_HEIGHT / img.naturalHeight) * (zoom / 100)
  const w = img.naturalWidth * scale
  const h = img.naturalHeight * scale
  const dx = ((EXPORT_WIDTH - w) * posX) / 100
  const dy = ((EXPORT_HEIGHT - h) * posY) / 100
  ctx.drawImage(img, dx, dy, w, h)
}

function drawCinema(ctx, { slide, index, total, client, image, charImage, identity }) {
  const c = cinemaOf(slide)
  const accent = identity.accent
  const margin = 64

  ctx.fillStyle = identity.background
  ctx.fillRect(0, 0, EXPORT_WIDTH, EXPORT_HEIGHT)

  // 1) Fundo cheio com zoom/posição + escurecimento
  if (image) {
    drawCoverZoom(ctx, image, c.bgZoom, c.bgX, slideFocalY(slide))
    const darken = slideDarken(slide) / 100
    const gradient = ctx.createLinearGradient(0, 0, 0, EXPORT_HEIGHT)
    gradient.addColorStop(0, `rgba(0,0,0,${(darken * 0.55).toFixed(3)})`)
    gradient.addColorStop(0.5, `rgba(0,0,0,${(darken * 0.35).toFixed(3)})`)
    gradient.addColorStop(1, `rgba(0,0,0,${darken.toFixed(3)})`)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, EXPORT_WIDTH, EXPORT_HEIGHT)
  }

  // 2) Brilho atrás do personagem (cor de destaque do cliente)
  if (c.glow > 0) {
    const gx = (EXPORT_WIDTH * c.charX) / 100
    const gy = EXPORT_HEIGHT * 0.62
    const radius = EXPORT_WIDTH * 0.62
    const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, radius)
    glow.addColorStop(0, hexToRgba(accent, (c.glow / 100) * 0.5))
    glow.addColorStop(1, hexToRgba(accent, 0))
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, EXPORT_WIDTH, EXPORT_HEIGHT)
  }

  // 3) Título gigante ATRÁS do personagem (Anton condensada)
  const tokens = titleTokens(slide.title || '')
  const maxWidth = EXPORT_WIDTH - margin * 2
  let size = Math.round(168 * (c.titleSize / 100))
  let wrapped = { lines: [], spaceWidth: 0 }
  while (size > 44) {
    ctx.font = `${size}px Anton, Archivo, sans-serif`
    wrapped = wrapTitleTokens(ctx, tokens, maxWidth)
    const widest = Math.max(
      0,
      ...wrapped.lines.map(line =>
        line.reduce((sum, t) => sum + t.width, 0) + wrapped.spaceWidth * (line.length - 1),
      ),
    )
    if (widest <= maxWidth && wrapped.lines.length <= 4) break
    size -= 8
  }
  ctx.font = `${size}px Anton, Archivo, sans-serif`
  const lineHeight = size * 0.98
  let titleY = (EXPORT_HEIGHT * c.titleY) / 100 + size
  const titleTop = titleY - size
  for (const line of wrapped.lines) {
    const lineWidth =
      line.reduce((sum, t) => sum + t.width, 0) + wrapped.spaceWidth * (line.length - 1)
    let x = c.titleAlign === 'left' ? margin : (EXPORT_WIDTH - lineWidth) / 2
    for (const token of line) {
      ctx.save()
      ctx.shadowColor = 'rgba(0,0,0,0.55)'
      ctx.shadowBlur = 26
      ctx.shadowOffsetY = 10
      if (token.highlight || c.titleStyle === 'destaque') {
        ctx.fillStyle = accent
        ctx.fillText(token.word, x, titleY)
      } else if (c.titleStyle === 'contorno') {
        ctx.shadowBlur = 0
        ctx.strokeStyle = '#F2F0EB'
        ctx.lineWidth = Math.max(2, size / 42)
        ctx.strokeText(token.word, x, titleY)
      } else if (c.titleStyle === 'metalico') {
        const metal = ctx.createLinearGradient(0, titleY - size, 0, titleY)
        metal.addColorStop(0, '#FFFFFF')
        metal.addColorStop(0.45, '#E8E6DF')
        metal.addColorStop(0.72, '#9B978C')
        metal.addColorStop(1, '#F5F3EC')
        ctx.fillStyle = metal
        ctx.fillText(token.word, x, titleY)
      } else {
        ctx.fillStyle = '#F2F0EB'
        ctx.fillText(token.word, x, titleY)
      }
      ctx.restore()
      x += token.width + wrapped.spaceWidth
    }
    titleY += lineHeight
  }

  // Kicker pequeno acima do título
  if (slide.kicker?.trim()) {
    ctx.font = '600 30px "JetBrains Mono", monospace'
    const kicker = slide.kicker.trim().toUpperCase()
    ctx.fillStyle = accent
    const kx =
      c.titleAlign === 'left' ? margin : (EXPORT_WIDTH - ctx.measureText(kicker).width) / 2
    ctx.fillText(kicker, kx, Math.max(122, titleTop - 34))
  }

  // 4) Personagem recortado NA FRENTE do título
  if (charImage?.naturalWidth) {
    const w = (EXPORT_WIDTH * c.charScale) / 100
    const h = (w / charImage.naturalWidth) * charImage.naturalHeight
    const x = (EXPORT_WIDTH * c.charX) / 100 - w / 2
    const y = EXPORT_HEIGHT - (EXPORT_HEIGHT * c.charY) / 100 - h
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.5)'
    ctx.shadowBlur = 44
    ctx.shadowOffsetY = 18
    ctx.drawImage(charImage, x, y, w, h)
    ctx.restore()
  }

  // 5) Palavra script manuscrita na frente de tudo
  if (c.scriptWord.trim()) {
    const scriptSize = Math.round(150 * (c.scriptSize / 100))
    ctx.save()
    ctx.translate(EXPORT_WIDTH / 2, (EXPORT_HEIGHT * c.scriptY) / 100)
    ctx.rotate((-4 * Math.PI) / 180)
    ctx.font = `700 ${scriptSize}px Caveat, cursive`
    ctx.textAlign = 'center'
    ctx.shadowColor = 'rgba(0,0,0,0.6)'
    ctx.shadowBlur = 22
    ctx.shadowOffsetY = 8
    ctx.fillStyle = accent
    ctx.fillText(c.scriptWord.trim(), 0, 0)
    ctx.restore()
    ctx.textAlign = 'left'
  }

  // 6) Subtítulo serifado elegante + corpo curto (sem estourar a largura)
  {
    const maxW = EXPORT_WIDTH - margin * 2
    let cursorY = EXPORT_HEIGHT - 150
    if (slide.body?.trim()) {
      ctx.font = `400 38px ${identity.bodyFont}, Inter, sans-serif`
      const lines = wrapText(ctx, slide.body.trim(), maxW).slice(0, 3)
      ctx.fillStyle = 'rgba(242,240,235,0.88)'
      ctx.textAlign = 'center'
      lines.forEach((line, i) =>
        ctx.fillText(line, EXPORT_WIDTH / 2, cursorY - (lines.length - 1 - i) * 52),
      )
      ctx.textAlign = 'left'
      cursorY -= lines.length * 52 + 18
    }
    if (c.subtitle.trim()) {
      let subSize = 74
      ctx.font = `italic 600 ${subSize}px "Playfair Display", Georgia, serif`
      while (subSize > 34 && ctx.measureText(c.subtitle.trim()).width > maxW) {
        subSize -= 4
        ctx.font = `italic 600 ${subSize}px "Playfair Display", Georgia, serif`
      }
      ctx.save()
      ctx.textAlign = 'center'
      ctx.shadowColor = 'rgba(0,0,0,0.65)'
      ctx.shadowBlur = 20
      ctx.fillStyle = '#F2F0EB'
      ctx.fillText(c.subtitle.trim(), EXPORT_WIDTH / 2, cursorY)
      ctx.restore()
      ctx.textAlign = 'left'
    }
  }

  // 7) Vinheta + grão de filme
  if (c.vignette > 0) {
    const v = ctx.createRadialGradient(
      EXPORT_WIDTH / 2, EXPORT_HEIGHT / 2, EXPORT_HEIGHT * 0.32,
      EXPORT_WIDTH / 2, EXPORT_HEIGHT / 2, EXPORT_HEIGHT * 0.78,
    )
    v.addColorStop(0, 'rgba(0,0,0,0)')
    v.addColorStop(1, `rgba(0,0,0,${((c.vignette / 100) * 0.82).toFixed(3)})`)
    ctx.fillStyle = v
    ctx.fillRect(0, 0, EXPORT_WIDTH, EXPORT_HEIGHT)
  }
  if (c.grain > 0) {
    // Grão determinístico (mesma exportação = mesmo grão)
    let seed = 1234567
    const rand = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed / 2147483648
    }
    const dots = Math.round((c.grain / 100) * 9000)
    for (let i = 0; i < dots; i += 1) {
      const alpha = 0.04 + rand() * 0.12
      ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`
      ctx.fillRect(rand() * EXPORT_WIDTH, rand() * EXPORT_HEIGHT, 2, 2)
    }
  }

  // 8) Moldura editorial: @ no topo, numeração e "arrasta pro lado"
  const signature = client?.instagram?.trim() || client?.name || 'MB Design'
  if (c.frame) {
    ctx.font = '600 30px "JetBrains Mono", monospace'
    ctx.fillStyle = 'rgba(242,240,235,0.92)'
    ctx.fillText(signature, margin, 72)
    const counter = `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`
    ctx.fillText(counter, EXPORT_WIDTH - margin - ctx.measureText(counter).width, 72)
  }
  if (c.swipe && index < total - 1) {
    const label = 'arrasta pro lado →'
    ctx.font = '600 32px Inter, sans-serif'
    const w = ctx.measureText(label).width + 56
    const x = EXPORT_WIDTH - margin - w
    const y = EXPORT_HEIGHT - 104
    ctx.fillStyle = 'rgba(10,10,10,0.55)'
    ctx.beginPath()
    ctx.roundRect(x, y, w, 58, 29)
    ctx.fill()
    ctx.strokeStyle = 'rgba(242,240,235,0.4)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(x, y, w, 58, 29)
    ctx.stroke()
    ctx.fillStyle = '#F2F0EB'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, x + 28, y + 31)
    ctx.textBaseline = 'alphabetic'
  }
  // Barra de progresso
  const barY = EXPORT_HEIGHT - 34
  ctx.fillStyle = 'rgba(242,240,235,0.25)'
  ctx.fillRect(margin, barY, EXPORT_WIDTH - margin * 2, 7)
  ctx.fillStyle = accent
  ctx.fillRect(margin, barY, ((EXPORT_WIDTH - margin * 2) * (index + 1)) / total, 7)
}

/* ---- v19: layout Editorial Claro (interno claro + print de prova) ---- */
function drawEditorial(ctx, { slide, index, total, client, image, identity }) {
  const accent = identity.accent
  const ink = '#141310'
  const margin = 72
  ctx.fillStyle = '#F2F0EB'
  ctx.fillRect(0, 0, EXPORT_WIDTH, EXPORT_HEIGHT)

  // Topo: @ // nicho + asterisco decorativo
  const signature = client?.instagram?.trim() || client?.name || 'MB Design'
  ctx.font = '600 30px "JetBrains Mono", monospace'
  ctx.fillStyle = ink
  ctx.fillText(`${signature} // ${(client?.niche || 'conteúdo').toLowerCase()}`, margin, 84)
  ctx.save()
  ctx.translate(EXPORT_WIDTH - margin - 34, 74)
  ctx.rotate(0.35)
  ctx.font = '120px Archivo, sans-serif'
  ctx.fillStyle = accent
  ctx.textAlign = 'center'
  ctx.fillText('✳', 0, 42)
  ctx.restore()
  ctx.textAlign = 'left'

  // Selo/pill de categoria inclinado (kicker)
  let y = 168
  if (slide.kicker?.trim()) {
    const label = slide.kicker.trim().toUpperCase()
    ctx.font = '700 30px Archivo, Inter, sans-serif'
    const w = ctx.measureText(label).width + 52
    ctx.save()
    ctx.translate(margin + w / 2, y)
    ctx.rotate((-3 * Math.PI) / 180)
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.roundRect(-w / 2, -34, w, 68, 34)
    ctx.fill()
    ctx.fillStyle = textColorFor(accent)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, 0, 2)
    ctx.restore()
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    y += 92
  }

  // Título em duas fontes: sans pesada caixa baixa + *palavra* serifada itálica
  const tokens = titleTokens(slide.title || '')
  const maxWidth = EXPORT_WIDTH - margin * 2
  const sansSize = 96
  const serifSize = 112
  const setFont = token =>
    (ctx.font = token.highlight
      ? `italic 600 ${serifSize}px "Playfair Display", Georgia, serif`
      : `800 ${sansSize}px Archivo, Inter, sans-serif`)
  const lines = []
  let line = []
  let lineWidth = 0
  for (const token of tokens) {
    const word = token.highlight ? token.word.toLowerCase() : token.word.toLowerCase()
    setFont(token)
    const w = ctx.measureText(word).width
    const space = line.length ? 26 : 0
    if (line.length && lineWidth + space + w > maxWidth) {
      lines.push(line)
      line = [{ ...token, word, width: w }]
      lineWidth = w
    } else {
      line.push({ ...token, word, width: w })
      lineWidth += space + w
    }
  }
  if (line.length) lines.push(line)
  y += 96
  for (const row of lines.slice(0, 4)) {
    let x = margin
    for (const token of row) {
      setFont(token)
      ctx.fillStyle = token.highlight ? accent : ink
      // destaque lima sobre creme precisa de contorno escuro sutil p/ leitura
      if (token.highlight && luminance(accent) > 0.35) {
        ctx.strokeStyle = 'rgba(20,19,16,0.55)'
        ctx.lineWidth = 2
        ctx.strokeText(token.word, x, y)
      }
      ctx.fillText(token.word, x, y)
      x += token.width + 26
    }
    y += 112
  }

  // Texto curto (coluna estreita, respiro editorial)
  if (slide.body?.trim()) {
    ctx.font = `400 40px ${identity.bodyFont}, Inter, sans-serif`
    ctx.fillStyle = 'rgba(20,19,16,0.72)'
    y += 18
    for (const row of wrapText(ctx, slide.body.trim(), maxWidth * 0.72).slice(0, 4)) {
      ctx.fillText(row, margin, y)
      y += 58
    }
  }

  // Print de prova grande, cantos arredondados e sombra
  const panelY = Math.max(y + 36, 760)
  const panelHeight = EXPORT_HEIGHT - 170 - panelY
  if (panelHeight >= 180) {
    ctx.save()
    ctx.shadowColor = 'rgba(20,19,16,0.35)'
    ctx.shadowBlur = 44
    ctx.shadowOffsetY = 22
    ctx.fillStyle = '#FFFFFF'
    ctx.beginPath()
    ctx.roundRect(margin, panelY, maxWidth, panelHeight, 38)
    ctx.fill()
    ctx.restore()
    if (image) {
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(margin, panelY, maxWidth, panelHeight, 38)
      ctx.clip()
      drawCover(ctx, image, margin, panelY, maxWidth, panelHeight, slideFocalY(slide))
      ctx.restore()
    } else {
      ctx.strokeStyle = 'rgba(20,19,16,0.35)'
      ctx.setLineDash([16, 14])
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.roundRect(margin + 18, panelY + 18, maxWidth - 36, panelHeight - 36, 28)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.font = '600 34px "JetBrains Mono", monospace'
      ctx.fillStyle = 'rgba(20,19,16,0.55)'
      ctx.textAlign = 'center'
      ctx.fillText('PRINT DE PROVA AQUI', EXPORT_WIDTH / 2, panelY + panelHeight / 2)
      ctx.textAlign = 'left'
    }
  }

  // Rodapé + progresso
  const footerY = EXPORT_HEIGHT - 96
  ctx.font = `600 32px ${identity.bodyFont}, Inter, sans-serif`
  ctx.fillStyle = ink
  ctx.fillText(signature, margin, footerY)
  ctx.font = '600 30px "JetBrains Mono", monospace'
  ctx.fillStyle = 'rgba(20,19,16,0.6)'
  const counter = `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`
  ctx.fillText(counter, EXPORT_WIDTH - margin - ctx.measureText(counter).width, footerY)
  ctx.fillStyle = 'rgba(20,19,16,0.16)'
  ctx.fillRect(margin, EXPORT_HEIGHT - 48, maxWidth, 8)
  ctx.fillStyle = accent
  ctx.fillRect(margin, EXPORT_HEIGHT - 48, (maxWidth * (index + 1)) / total, 8)
}


function drawPapel(ctx, { slide, index, total, client, charImage: charImg, identity }) {
  const accent = identity?.accent || client?.primaryColor || '#D8FF3E'
  const papel = papelOf(slide)
  const cinema = cinemaOf(slide)
  const ink = '#14120E'
  const W = 1080
  const H = 1350
  ctx.fillStyle = '#F2F0EB'
  ctx.fillRect(0, 0, W, H)
  if (papel.grid) {
    ctx.strokeStyle = 'rgba(20,18,14,0.09)'
    ctx.lineWidth = 1.5
    for (let x = 54; x < W; x += 54) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke() }
    for (let y = 54; y < H; y += 54) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke() }
  }
  ctx.strokeStyle = 'rgba(20,18,14,0.16)'
  ctx.lineWidth = 2
  ctx.beginPath(); ctx.roundRect(26, 26, W - 52, H - 52, 44)
  ctx.stroke()
  ctx.textBaseline = 'middle'
  if (papel.pagePill) {
    const label = `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`
    ctx.font = '600 27px "JetBrains Mono", monospace'
    const w = ctx.measureText(label).width + 52
    ctx.fillStyle = '#0A0A0A'
    ctx.beginPath(); ctx.roundRect(84, 76, w, 58, 29)
    ctx.fill()
    ctx.fillStyle = '#F2F0EB'
    ctx.textAlign = 'left'
    ctx.fillText(label, 110, 106)
  }
  const handle = client?.instagram || client?.handle || ''
  if (handle) {
    ctx.font = '600 27px "JetBrains Mono", monospace'
    ctx.fillStyle = 'rgba(20,18,14,0.65)'
    ctx.textAlign = 'right'
    ctx.fillText(handle, W - 84, 106)
  }
  let y = 236
  const kicker = (slide.kicker || '').trim()
  if (kicker) {
    ctx.font = '600 28px "JetBrains Mono", monospace'
    ctx.fillStyle = 'rgba(20,18,14,0.6)'
    ctx.textAlign = 'left'
    ctx.fillText(kicker.toUpperCase().split('').join('\u2009'), 84, y)
    y += 54
  }
  const words = (slide.title || 'Título do slide').split(/(\*[^*]+\*)/g).filter(Boolean)
  ctx.font = '800 76px Archivo, Inter, sans-serif'
  const titleLines = []
  let line = []
  let lineW = 0
  words.forEach(part => {
    const starred = part.startsWith('*') && part.endsWith('*')
    const text = starred ? part.slice(1, -1) : part
    text.split(/(\s+)/).filter(Boolean).forEach(token => {
      const w = ctx.measureText(token).width
      if (lineW + w > W - 168 && line.length) { titleLines.push(line); line = []; lineW = 0 }
      line.push({ token, starred })
      lineW += w
    })
  })
  if (line.length) titleLines.push(line)
  titleLines.slice(0, 3).forEach(tokens => {
    let x = 84
    tokens.forEach(({ token, starred }) => {
      ctx.fillStyle = starred ? accent : ink
      ctx.textAlign = 'left'
      ctx.fillText(token, x, y + 38)
      if (starred && token.trim()) {
        ctx.strokeStyle = ink
        ctx.lineWidth = 2
        ctx.strokeText(token, x, y + 38)
      }
      x += ctx.measureText(token).width
    })
    y += 88
  })
  y += 26
  const items = papelItems(papel.items).slice(0, 7)
  ctx.font = '500 34px Inter, sans-serif'
  if (papel.variant === 'ranking') {
    items.forEach((item, i) => {
      const top = y + i * 104
      ctx.fillStyle = i === 0 ? accent : '#FFFFFF'
      ctx.shadowColor = 'rgba(20,18,14,0.10)'
      ctx.shadowBlur = 18
      ctx.shadowOffsetY = 6
      ctx.beginPath(); ctx.roundRect(84, top, W - 168, 84, 42)
      ctx.fill()
      ctx.shadowBlur = 0
      ctx.shadowOffsetY = 0
      ctx.fillStyle = '#0A0A0A'
      ctx.font = '800 36px Archivo, Inter, sans-serif'
      ctx.textAlign = 'left'
      ctx.fillText(String(i + 1).padStart(2, '0'), 122, top + 44)
      ctx.font = '600 36px Inter, sans-serif'
      ctx.fillText(item.label, 196, top + 44)
      if (item.value) {
        ctx.font = '800 40px Archivo, Inter, sans-serif'
        ctx.textAlign = 'right'
        ctx.fillText(item.value, W - 128, top + 44)
      }
    })
    y += items.length * 104 + 10
  } else if (papel.variant === 'etapas') {
    items.forEach((item, i) => {
      const top = y + i * 104
      ctx.fillStyle = item.checked ? '#0A0A0A' : '#FFFFFF'
      ctx.shadowColor = 'rgba(20,18,14,0.10)'
      ctx.shadowBlur = 18
      ctx.shadowOffsetY = 6
      ctx.beginPath(); ctx.roundRect(84, top, W - 168, 84, 42)
      ctx.fill()
      ctx.shadowBlur = 0
      ctx.shadowOffsetY = 0
      ctx.beginPath()
      ctx.arc(138, top + 42, 26, 0, Math.PI * 2)
      ctx.fillStyle = item.checked ? accent : 'rgba(20,18,14,0.08)'
      ctx.fill()
      ctx.fillStyle = '#0A0A0A'
      ctx.font = '800 30px Archivo, Inter, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(item.checked ? '✓' : String(i + 1), 138, top + 44)
      ctx.font = '600 36px Inter, sans-serif'
      ctx.fillStyle = item.checked ? '#F2F0EB' : ink
      ctx.textAlign = 'left'
      ctx.fillText(item.label, 192, top + 44)
    })
    y += items.length * 104 + 10
  } else if (papel.variant === 'timeline') {
    const lineX = 252
    ctx.strokeStyle = 'rgba(20,18,14,0.22)'
    ctx.lineWidth = 3
    ctx.setLineDash([2, 10])
    ctx.beginPath()
    ctx.moveTo(lineX, y + 20)
    ctx.lineTo(lineX, y + Math.max(0, items.length - 1) * 118 + 20)
    ctx.stroke()
    ctx.setLineDash([])
    items.forEach((item, i) => {
      const cy = y + i * 118 + 20
      ctx.font = '700 34px "JetBrains Mono", monospace'
      ctx.fillStyle = 'rgba(20,18,14,0.65)'
      ctx.textAlign = 'right'
      ctx.fillText(item.value ? item.label : '', lineX - 44, cy)
      ctx.beginPath()
      ctx.arc(lineX, cy, 15, 0, Math.PI * 2)
      ctx.fillStyle = accent
      ctx.fill()
      ctx.lineWidth = 4
      ctx.strokeStyle = '#0A0A0A'
      ctx.stroke()
      ctx.font = '600 38px Inter, sans-serif'
      ctx.fillStyle = ink
      ctx.textAlign = 'left'
      ctx.fillText(item.value || item.label, lineX + 52, cy)
    })
    y += items.length * 118 + 10
  } else {
    const cardH = Math.min(760, 70 + items.length * 118)
    ctx.fillStyle = '#FFFFFF'
    ctx.shadowColor = 'rgba(20,18,14,0.12)'
    ctx.shadowBlur = 30
    ctx.shadowOffsetY = 12
    ctx.beginPath(); ctx.roundRect(84, y, W - 168, cardH, 40)
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.shadowOffsetY = 0
    let cy = y + 66
    items.forEach(item => {
      const mine = ['eu', 'voce', 'você'].includes(item.who)
      ctx.font = '500 35px Inter, sans-serif'
      const wrapped = wrapText(ctx, item.text, 600)
      const bh = wrapped.length * 46 + 34
      const bw = Math.min(680, Math.max(...wrapped.map(l => ctx.measureText(l).width)) + 56)
      const bx = mine ? W - 84 - 36 - bw : 84 + 36
      ctx.fillStyle = mine ? accent : 'rgba(20,18,14,0.07)'
      ctx.beginPath(); ctx.roundRect(bx, cy - 24, bw, bh, 30)
      ctx.fill()
      ctx.fillStyle = ink
      ctx.textAlign = 'left'
      wrapped.forEach((l, li) => ctx.fillText(l, bx + 28, cy + 12 + li * 46))
      cy += bh + 26
    })
    y += cardH + 10
  }
  const body = (slide.body || '').trim()
  if (body) {
    ctx.font = '500 36px Inter, sans-serif'
    ctx.fillStyle = 'rgba(20,18,14,0.78)'
    ctx.textAlign = 'left'
    wrapText(ctx, body, W - 168).slice(0, 3).forEach((l, i) => ctx.fillText(l, 84, y + 44 + i * 50))
  }
  if (charImg) {
    const baseW = (W * cinema.charScale) / 100
    const baseH = (charImg.naturalHeight / charImg.naturalWidth) * baseW
    const cx = (cinema.charX / 100) * W
    const bottom = H - (cinema.charY / 100) * H
    ctx.shadowColor = 'rgba(20,18,14,0.28)'
    ctx.shadowBlur = 34
    ctx.shadowOffsetY = 14
    ctx.drawImage(charImg, cx - baseW / 2, bottom - baseH, baseW, baseH)
    ctx.shadowBlur = 0
    ctx.shadowOffsetY = 0
  }
  ctx.fillStyle = 'rgba(20,18,14,0.10)'
  ctx.fillRect(84, H - 64, W - 168, 6)
  ctx.fillStyle = accent
  ctx.fillRect(84, H - 64, ((W - 168) * (index + 1)) / total, 6)
}

function drawSlide(canvas, { slide, index, total, client, image, charImage, logoImage }) {
  const ctx = canvas.getContext('2d')
  const identity = resolveIdentity(client)
  const background = identity.background
  const accent = identity.accent
  const mode = image ? effectiveImageMode(slide) : 'none'
  const layout = slideLayout(slide)
  if (layout === 'cinema') {
    drawCinema(ctx, { slide, index, total, client, image, charImage, identity })
    return
  }
  if (layout === 'editorial') {
    drawEditorial(ctx, { slide, index, total, client, image, identity })
    return
  }
  if (layout === 'papel') {
    drawPapel(ctx, { slide, index, total, client, charImage, identity })
    return
  }
  const isBackground = mode === 'background'
  const isPanel = mode === 'panel'
  // Cor de texto manual (v13) vale no fundo da marca; sobre foto de fundo
  // o texto continua claro para não perder leitura.
  const text = isBackground ? '#F2F0EB' : identity.text || textColorFor(background)
  const muted = isBackground
    ? 'rgba(242,240,235,0.8)'
    : identity.text
      ? hexToRgba(identity.text, 0.66)
      : luminance(background) > 0.35
        ? 'rgba(10,10,10,0.62)'
        : 'rgba(242,240,235,0.66)'
  const margin = 84
  const contentWidth = EXPORT_WIDTH - margin * 2

  ctx.fillStyle = background
  ctx.fillRect(0, 0, EXPORT_WIDTH, EXPORT_HEIGHT)

  if (isBackground) {
    drawCover(ctx, image, 0, 0, EXPORT_WIDTH, EXPORT_HEIGHT, slideFocalY(slide))
    const darken = slideDarken(slide) / 100
    const gradient = ctx.createLinearGradient(0, 0, 0, EXPORT_HEIGHT)
    gradient.addColorStop(0, `rgba(0,0,0,${(darken * 0.5).toFixed(3)})`)
    gradient.addColorStop(0.55, `rgba(0,0,0,${(darken * 0.78).toFixed(3)})`)
    gradient.addColorStop(1, `rgba(0,0,0,${darken.toFixed(3)})`)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, EXPORT_WIDTH, EXPORT_HEIGHT)
  }

  // Barra de destaque no topo
  ctx.fillStyle = accent
  ctx.fillRect(0, 0, EXPORT_WIDTH, 14)

  // Kicker (rótulo mono)
  let y = 132
  if (slide.kicker?.trim()) {
    ctx.font = '600 30px "JetBrains Mono", monospace'
    const kicker = slide.kicker.trim().toUpperCase()
    const kickerWidth = ctx.measureText(kicker).width
    ctx.strokeStyle = accent
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(margin, y - 44, kickerWidth + 44, 62, 31)
    ctx.stroke()
    ctx.fillStyle = accent
    ctx.textBaseline = 'middle'
    ctx.fillText(kicker, margin + 22, y - 12)
    ctx.textBaseline = 'alphabetic'
    y += 66
  }

  // Passo numerado: número gigante em Syne antes do título
  if (layout === 'passo') {
    const step = String(slide.stepNumber || index + 1).padStart(2, '0')
    ctx.font = `800 190px ${identity.titleFont}, Syne, Inter, sans-serif`
    ctx.fillStyle = accent
    y += 168
    ctx.fillText(step, margin, y)
    y += 34
  }

  // Título Syne uppercase, com *palavra* na cor de destaque
  const startSize =
    layout === 'passo'
      ? 84
      : layout !== 'padrao'
        ? 76
        : slide.type === 'Capa'
          ? 104
          : slide.type === 'CTA'
            ? 92
            : 80
  const titleMaxHeight = isPanel ? 380 : layout !== 'padrao' && layout !== 'passo' ? 320 : 560
  const { size, lines, spaceWidth } = fitTitle(
    ctx,
    slide.title || '',
    contentWidth,
    titleMaxHeight,
    startSize,
    identity.titleFont,
  )
  ctx.font = `800 ${size}px ${identity.titleFont}, Syne, Inter, sans-serif`
  y += size
  for (const line of lines) {
    let x = margin
    for (const token of line) {
      ctx.fillStyle = token.highlight ? accent : text
      ctx.fillText(token.word, x, y)
      x += token.width + spaceWidth
    }
    y += size * 1.04
  }

  // Linha de destaque sob o título
  y += 26
  ctx.fillStyle = accent
  ctx.fillRect(margin, y, 120, 10)
  y += 72

  // Corpo na fonte de texto do cliente
  if (slide.body?.trim()) {
    ctx.font = `400 42px ${identity.bodyFont}, Inter, sans-serif`
    ctx.fillStyle = muted
    const bodyLines = wrapText(ctx, slide.body.trim(), contentWidth)
    for (const line of bodyLines.slice(0, isPanel ? 4 : layout === 'padrao' || layout === 'passo' ? 8 : 2)) {
      ctx.fillText(line, margin, y)
      y += 62
    }
  }

  // Rodapé: assinatura + número do slide
  const footerY = EXPORT_HEIGHT - 118

  // Conteúdo estruturado dos layouts internos
  if (layout === 'comparacao' || layout === 'checklist' || layout === 'card') {
    const contentY = y + 18
    const contentHeight = footerY - 88 - contentY
    if (contentHeight >= 220) {
      drawLayoutContent(ctx, {
        slide,
        layout,
        x: margin,
        y: contentY,
        width: contentWidth,
        height: contentHeight,
        accent,
        text,
        muted,
        background: isBackground ? '#0A0A0A' : background,
        bodyFont: identity.bodyFont,
      })
    }
  }

  // Painel de imagem (modo Destaque): espaço livre entre texto e assinatura
  if (isPanel) {
    const panelY = y + 14
    const panelHeight = footerY - 72 - panelY
    if (panelHeight >= 160) {
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(margin, panelY, contentWidth, panelHeight, 36)
      ctx.clip()
      drawCover(ctx, image, margin, panelY, contentWidth, panelHeight, slideFocalY(slide))
      ctx.restore()
      ctx.strokeStyle = accent
      ctx.globalAlpha = 0.45
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.roundRect(margin, panelY, contentWidth, panelHeight, 36)
      ctx.stroke()
      ctx.globalAlpha = 1
    }
  }

  // Logo do cliente (v13) à esquerda da assinatura, contida sem distorcer.
  let signatureX = margin
  if (logoImage?.naturalWidth) {
    const logoHeight = 58
    const logoWidth = Math.min(190, (logoImage.naturalWidth / logoImage.naturalHeight) * logoHeight)
    ctx.drawImage(logoImage, margin, footerY - 46, logoWidth, logoHeight)
    signatureX = margin + logoWidth + 26
  }
  ctx.font = `600 32px ${identity.bodyFont}, Inter, sans-serif`
  ctx.fillStyle = text
  const signature = client?.instagram?.trim() || client?.name || 'MB Design'
  ctx.fillText(signature, signatureX, footerY)
  if (client?.name && client?.instagram?.trim()) {
    ctx.font = `400 28px ${identity.bodyFont}, Inter, sans-serif`
    ctx.fillStyle = muted
    ctx.fillText(client.name, signatureX, footerY + 42)
  }

  ctx.font = '600 30px "JetBrains Mono", monospace'
  ctx.fillStyle = muted
  const counter = `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`
  ctx.fillText(counter, EXPORT_WIDTH - margin - ctx.measureText(counter).width, footerY)

  // Barra de progresso
  const barY = EXPORT_HEIGHT - 44
  ctx.fillStyle =
    isBackground || luminance(background) <= 0.35
      ? 'rgba(242,240,235,0.25)'
      : 'rgba(10,10,10,0.18)'
  ctx.fillRect(margin, barY, contentWidth, 8)
  ctx.fillStyle = accent
  ctx.fillRect(margin, barY, (contentWidth * (index + 1)) / total, 8)
}

/* ------------------------------------------------------------------ */
/* Editor                                                              */
/* ------------------------------------------------------------------ */


function CinemaSlider({ label, value, min, max, suffix = '', onChange }) {
  return (
    <label className="editor-field slider-field">
      <span>
        {label} <strong>{Math.round(value)}{suffix}</strong>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step="1"
        value={Math.round(value)}
        onChange={event => onChange(Number(event.target.value))}
      />
    </label>
  )
}

function Editor({ project, clients, onChange, onBack, onGoClients, onSaveTemplate, onRequestApproval }) {
  const { toast, confetti } = useFeedback()
  const [selected, setSelected] = useState(0)
  const [exporting, setExporting] = useState(false)
  const [motionOpen, setMotionOpen] = useState(false)
  const [motionFormat, setMotionFormat] = useState('reel')
  const [motionSecs, setMotionSecs] = useState(2.5)
  const [motionProgress, setMotionProgress] = useState(0)
  const [motionBusy, setMotionBusy] = useState(false)
  const motionCancelRef = useRef(false)
  const [message, setMessage] = useState('')
  const [imageBusy, setImageBusy] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [importText, setImportText] = useState('')
  const [importMode, setImportMode] = useState('replace')
  const [importMessage, setImportMessage] = useState('')
  const fileInputRef = useRef(null)
  const charInputRef = useRef(null)
  const [playingPreview, setPlayingPreview] = useState(false)
  const [slideDirection, setSlideDirection] = useState(1)
  const [lastSlideIndex, setLastSlideIndex] = useState(0)

  const client = useMemo(
    () => clients.find(item => item.id === project.clientId) || null,
    [clients, project.clientId],
  )

  const slides = project.slides?.length ? project.slides : []
  const slideIndex = Math.min(selected, Math.max(slides.length - 1, 0))
  const slide = slides[slideIndex]

  if (slideIndex !== lastSlideIndex) {
    setSlideDirection(slideIndex > lastSlideIndex ? 1 : -1)
    setLastSlideIndex(slideIndex)
  }

  /* Prévia animada (v17): slides passam sozinhos com transição, tipo
     Reel. Só prévia na tela — exportação PNG não muda nada. */
  useEffect(() => {
    if (!playingPreview || slides.length < 2) return undefined
    const timer = window.setInterval(() => {
      setSelected(current => (current + 1) % slides.length)
    }, 1700)
    return () => window.clearInterval(timer)
  }, [playingPreview, slides.length])

  const parsedImport = useMemo(() => parseRoteiro(importText), [importText])

  const identity = resolveIdentity(client)
  const background = identity.background
  const accent = identity.accent
  const layout = slide ? slideLayout(slide) : 'padrao'
  const mode = slide ? effectiveImageMode(slide) : 'none'
  const isBackground = mode === 'background'
  const previewText = isBackground ? '#F2F0EB' : identity.text || textColorFor(background)
  const previewMuted = isBackground
    ? 'rgba(242,240,235,0.8)'
    : identity.text
      ? hexToRgba(identity.text, 0.66)
      : luminance(background) > 0.35
        ? 'rgba(10,10,10,0.62)'
        : 'rgba(242,240,235,0.66)'
  const darken = slide ? slideDarken(slide) / 100 : 0.55
  const focalY = slide ? slideFocalY(slide) : 50
  const cinema = slide ? cinemaOf(slide) : cinemaOf(null)
  const papel = slide ? papelOf(slide) : papelOf(null)
  const cinemaDragRef = useRef(null)

  // Arrastar no preview Cinema: personagem move X/Y, fundo move enquadramento.
  function startCinemaDrag(kind, event) {
    const stage = event.currentTarget.closest('.cinema-stage')
    if (!stage || !slide) return
    event.preventDefault()
    const rect = stage.getBoundingClientRect()
    cinemaDragRef.current = {
      kind,
      startX: event.clientX,
      startY: event.clientY,
      rect,
      initial: cinemaOf(slide),
      focalY: slideFocalY(slide),
    }
    const move = moveEvent => {
      const drag = cinemaDragRef.current
      if (!drag) return
      const dx = ((moveEvent.clientX - drag.startX) / drag.rect.width) * 100
      const dy = ((moveEvent.clientY - drag.startY) / drag.rect.height) * 100
      if (drag.kind === 'char') {
        patchSlide({
          cinema: {
            ...drag.initial,
            charX: Math.min(100, Math.max(0, drag.initial.charX + dx)),
            charY: Math.min(55, Math.max(-25, drag.initial.charY - dy)),
          },
        })
      } else {
        patchSlide({
          imageFocalY: Math.min(100, Math.max(0, drag.focalY + dy)),
          cinema: {
            ...drag.initial,
            bgX: Math.min(100, Math.max(0, drag.initial.bgX + dx)),
          },
        })
      }
    }
    const up = () => {
      cinemaDragRef.current = null
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  const titleLength = plainTitle(slide?.title).length
  const titleSizeClass =
    titleLength > 72 ? 'is-xlong' : titleLength > 46 ? 'is-long' : ''

  function patch(changes) {
    onChange({ ...project, ...changes, updatedAt: new Date().toISOString() })
  }

  function patchSlide(changes) {
    patch({
      slides: slides.map((item, index) => (index === slideIndex ? { ...item, ...changes } : item)),
    })
  }

  function blankSlide(type = 'Conteúdo') {
    return {
      id: crypto.randomUUID(),
      type,
      kicker: '',
      title: '',
      body: '',
      layout: 'padrao',
      compareLeftLabel: 'ANTES',
      compareRightLabel: 'DEPOIS',
      compareLeftItems: '',
      compareRightItems: '',
      checklistItems: '',
      cardLabel: 'COPIA E COLA',
      cardText: '',
      cardChips: '',
      stepNumber: '',
      image: '',
      imageMode: 'none',
      imageDarken: 55,
      imageFocalY: 50,
      cinema: blankCinema(),
      papel: blankPapel(),
    }
  }

  function changeLayout(nextLayout) {
    if (!slide) return
    const defaults = { layout: nextLayout }
    if (nextLayout === 'comparacao') {
      if (!slide.compareLeftItems) defaults.compareLeftItems = '✕ Item errado\n✕ Outro erro'
      if (!slide.compareRightItems) defaults.compareRightItems = '✓ Item certo\n✓ Outro acerto'
      defaults.compareLeftLabel = slide.compareLeftLabel || 'ANTES'
      defaults.compareRightLabel = slide.compareRightLabel || 'DEPOIS'
    }
    if (nextLayout === 'checklist' && !slide.checklistItems) {
      defaults.checklistItems = '[ ] Primeiro item\n[ ] Segundo item\n[x] Item já feito'
    }
    if (nextLayout === 'card') {
      if (!slide.cardText) defaults.cardText = 'Cole aqui o prompt ou comando pronto para copiar.'
      if (!slide.cardChips) defaults.cardChips = 'TEMPO: 5 minutos\nSAÍDA: resultado pronto'
      defaults.cardLabel = slide.cardLabel || 'COPIA E COLA'
    }
    if (nextLayout === 'passo' && !slide.stepNumber) {
      defaults.stepNumber = String(slideIndex + 1)
    }
    if (nextLayout === 'editorial' && slide.image) {
      defaults.imageMode = 'panel'
    }
    if (nextLayout === 'papel') {
      defaults.papel = papelOf(slide)
    }
    if (nextLayout === 'cinema') {
      defaults.cinema = cinemaOf(slide)
      if (slide.image) defaults.imageMode = 'background'
      if (!slide.kicker) defaults.kicker = ''
    }
    patchSlide(defaults)
  }

  function addSlide() {
    const next = [
      ...slides,
      {
        ...blankSlide(),
        kicker: `${String(slides.length + 1).padStart(2, '0')} — NOVO PONTO`,
        title: 'Título do slide',
        body: 'Um ponto por slide, com prova real.',
      },
    ]
    patch({ slides: next })
    setSelected(next.length - 1)
  }

  function duplicateSlide() {
    if (!slide) return
    const copy = { ...slide, id: crypto.randomUUID() }
    const next = [...slides.slice(0, slideIndex + 1), copy, ...slides.slice(slideIndex + 1)]
    patch({ slides: next })
    setSelected(slideIndex + 1)
  }

  function deleteSlide() {
    if (slides.length <= 1) return
    if (!window.confirm('Excluir este slide?')) return
    const next = slides.filter((_, index) => index !== slideIndex)
    patch({ slides: next })
    setSelected(Math.max(0, slideIndex - 1))
  }

  function moveSlide(direction) {
    const target = slideIndex + direction
    if (target < 0 || target >= slides.length) return
    const next = [...slides]
    const [moved] = next.splice(slideIndex, 1)
    next.splice(target, 0, moved)
    patch({ slides: next })
    setSelected(target)
  }

  async function handleImageFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !slide) return

    setImageBusy(true)
    setMessage('')
    try {
      const processed = await processImageFile(file)

      const projected =
        storageChars() - (slide.image?.length || 0) + processed.dataUrl.length
      if (projected > MAX_STORAGE_CHARS) {
        setMessage(
          'O armazenamento do navegador está quase cheio — essa imagem não coube com segurança. ' +
            'Remova imagens de outros slides/projetos ou exporte e exclua projetos antigos, depois tente de novo. ' +
            'Nada foi alterado neste slide.',
        )
        return
      }

      patchSlide({
        image: processed.dataUrl,
        imageMode: mode === 'none' ? 'panel' : mode,
        imageDarken: slideDarken(slide),
        imageFocalY: slideFocalY(slide),
      })
      const storedBytes = Math.round((processed.dataUrl.length * 3) / 4)
      setMessage(
        `Imagem adicionada ao slide ${slideIndex + 1} (${processed.width}×${processed.height}, ` +
          `${formatBytes(storedBytes)} salvos` +
          `${storedBytes < file.size ? `, comprimida de ${formatBytes(file.size)}` : ''}` +
          `${processed.hasAlpha ? ', transparência preservada' : ''}). ` +
          'Escolha Fundo ou Destaque e ajuste o enquadramento.',
      )
    } catch (error) {
      setMessage(error?.message || 'Não consegui processar essa imagem. Tente outra.')
    } finally {
      setImageBusy(false)
    }
  }

  function removeImage() {
    patchSlide({ image: '', imageMode: 'none' })
    setMessage(`Imagem removida do slide ${slideIndex + 1}.`)
  }

  function patchCinema(changes) {
    patchSlide({ cinema: { ...cinemaOf(slide), ...changes } })
  }

  function patchPapel(patch) {
    patchSlide({ papel: { ...papelOf(slide), ...patch } })
  }

  async function handleCharFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !slide) return
    setImageBusy(true)
    setMessage('')
    try {
      const processed = await processImageFile(file)
      const current = cinemaOf(slide)
      const projected =
        storageChars() - (current.charImage?.length || 0) + processed.dataUrl.length
      if (projected > MAX_STORAGE_CHARS) {
        setMessage(
          'O armazenamento do navegador está quase cheio — o personagem não coube com segurança. ' +
            'Remova imagens de outros slides/projetos e tente de novo. Nada foi alterado.',
        )
        return
      }
      patchCinema({ charImage: processed.dataUrl })
      setMessage(
        processed.hasAlpha
          ? 'Personagem recortado adicionado — arraste no preview ou ajuste tamanho e posição nos controles Cinema.'
          : 'Personagem adicionado, mas a imagem NÃO tem transparência: ela vai cobrir o título como um retângulo. ' +
              'Para o efeito em camadas, envie um PNG recortado (fundo transparente).',
      )
    } catch (error) {
      setMessage(error?.message || 'Não consegui processar essa imagem. Tente outra.')
    } finally {
      setImageBusy(false)
    }
  }

  function openImport() {
    setImportMessage('')
    setImportOpen(true)
  }

  async function copyRoteiroModel() {
    try {
      await navigator.clipboard.writeText(ROTEIRO_MODEL)
      setImportMessage('Modelo copiado — cole numa IA, peça o roteiro do tema e traga a resposta pra cá.')
    } catch {
      setImportMessage('Não consegui copiar automaticamente — o formato está descrito acima da caixa de texto.')
    }
  }

  function applyImport() {
    if (parsedImport.slides.length === 0) {
      setImportMessage(
        'Não detectei nenhum slide nesse texto. Separe os slides com uma linha "---" ' +
          'ou comece cada um com "Slide 1", "Slide 2"… e tente de novo. Nada foi alterado.',
      )
      return
    }

    const defaultKicker =
      client?.niche?.trim().toUpperCase() || slide?.kicker?.trim() || ''
    const imported = parsedImport.slides.map((item, itemIndex) => ({
      ...blankSlide(item.type),
      kicker: item.kicker || defaultKicker,
      title: item.title,
      body: item.body,
      layout: item.layout || 'padrao',
      compareLeftLabel: item.compareLeftLabel || 'ANTES',
      compareRightLabel: item.compareRightLabel || 'DEPOIS',
      compareLeftItems: item.compareLeftItems || '',
      compareRightItems: item.compareRightItems || '',
      checklistItems: item.checklistItems || '',
      cardLabel: item.cardLabel || 'COPIA E COLA',
      cardText: item.cardText || '',
      cardChips: item.cardChips || '',
      stepNumber: item.stepNumber || (item.layout === 'passo' ? String(itemIndex + 1) : ''),
    }))

    const nextSlides =
      importMode === 'append' ? [...slides, ...imported] : imported
    const changes = { slides: nextSlides }
    if (parsedImport.caption) changes.caption = parsedImport.caption
    patch(changes)
    setSelected(importMode === 'append' ? slides.length : 0)
    setImportOpen(false)
    setImportText('')
    setMessage(
      importMode === 'append'
        ? `${imported.length} slide(s) adicionado(s) ao final${parsedImport.caption ? ' e legenda importada' : ''}.`
        : `Roteiro importado: ${imported.length} slide(s)${parsedImport.caption ? ' e legenda' : ''}. ` +
            'Agora é só revisar e colocar as imagens.',
    )
  }

  async function exportSlides(indexes) {
    if (exporting || indexes.length === 0) return
    setExporting(true)
    setMessage('')
    try {
      await Promise.all([
        document.fonts.load('800 104px Syne'),
        document.fonts.load('400 42px Inter'),
        document.fonts.load('600 42px Inter'),
        document.fonts.load('600 30px "JetBrains Mono"'),
        document.fonts.load(`800 104px "${identity.titleFont}"`),
        document.fonts.load(`400 42px "${identity.bodyFont}"`),
        document.fonts.load(`600 42px "${identity.bodyFont}"`),
        document.fonts.load('168px Anton'),
        document.fonts.load('800 96px Archivo'),
        document.fonts.load('700 150px Caveat'),
        document.fonts.load('italic 600 74px "Playfair Display"'),
      ])
      await document.fonts.ready
      const logoImage = identity.logo ? await loadExportImage(identity.logo) : null

      for (const index of indexes) {
        const current = slides[index]
        const image =
          effectiveImageMode(current) !== 'none' ? await loadExportImage(current.image) : null
        const charImage =
          ['cinema', 'papel'].includes(slideLayout(current)) && cinemaOf(current).charImage
            ? await loadExportImage(cinemaOf(current).charImage)
            : null
        const canvas = document.createElement('canvas')
        canvas.width = EXPORT_WIDTH
        canvas.height = EXPORT_HEIGHT
        drawSlide(canvas, { slide: current, index, total: slides.length, client, image, charImage, logoImage })

        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
        if (!blob) throw new Error('Não foi possível gerar o PNG.')
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = `${slugify(project.title)}-${String(index + 1).padStart(2, '0')}.png`
        document.body.appendChild(link)
        link.click()
        link.remove()
        window.setTimeout(() => URL.revokeObjectURL(url), 4000)
        // Pequena pausa para o navegador aceitar vários downloads seguidos.
        await new Promise(resolve => window.setTimeout(resolve, 350))
      }
      toast(
        indexes.length === 1
          ? 'PNG exportado em 1080×1350. Confira nos downloads.'
          : `${indexes.length} PNGs exportados em 1080×1350, numerados em ordem.`,
      )
      confetti()
    } catch {
      setMessage('Algo deu errado na exportação. Tente de novo.')
    } finally {
      setExporting(false)
    }
  }


  /* Motion exportável (v19): renderiza cada slide no canvas (mesmo
     desenho do PNG) e anima entrada com mola, zoom sutil, varredura de
     brilho (grifo), barra de progresso e transição entre slides.
     Grava com canvas.captureStream + MediaRecorder, sem servidor.
     Formato real depende do navegador: MP4 onde suportado (Safari/
     Chrome recentes), senão WebM — declarado na tela e no arquivo. */
  async function exportMotion() {
    if (motionBusy || slides.length === 0) return
    const canvas = document.createElement('canvas')
    const isReel = motionFormat === 'reel'
    canvas.width = 1080
    canvas.height = isReel ? 1920 : 1350
    if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      setMessage('Este navegador não grava vídeo do canvas (MediaRecorder/captureStream). Tente no Safari/Chrome atualizados ou no computador — nada foi gerado.')
      return
    }
    const mime = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']
      .find(type => { try { return MediaRecorder.isTypeSupported(type) } catch { return false } })
    if (!mime) {
      setMessage('Este navegador não suporta gravar MP4 nem WebM do canvas. Tente no Safari/Chrome atualizados ou no computador — nada foi gerado.')
      return
    }
    setMotionBusy(true)
    setMotionProgress(0)
    motionCancelRef.current = false
    setMessage('')
    try {
      await Promise.all([
        document.fonts.load('800 104px Syne'), document.fonts.load('400 42px Inter'),
        document.fonts.load('600 42px Inter'), document.fonts.load('600 30px "JetBrains Mono"'),
        document.fonts.load(`800 104px "${identity.titleFont}"`),
        document.fonts.load('168px Anton'), document.fonts.load('800 96px Archivo'),
        document.fonts.load('700 150px Caveat'),
        document.fonts.load('italic 600 74px "Playfair Display"'),
      ])
      await document.fonts.ready
      const logoImage = identity.logo ? await loadExportImage(identity.logo) : null
      const frames = []
      for (let i = 0; i < slides.length; i++) {
        const current = slides[i]
        const image = effectiveImageMode(current) !== 'none' ? await loadExportImage(current.image) : null
        const charImage = ['cinema', 'papel'].includes(slideLayout(current)) && cinemaOf(current).charImage
          ? await loadExportImage(cinemaOf(current).charImage) : null
        const c = document.createElement('canvas')
        c.width = EXPORT_WIDTH; c.height = EXPORT_HEIGHT
        drawSlide(c, { slide: current, index: i, total: slides.length, client, image, charImage, logoImage })
        frames.push(c)
      }
      const ctx = canvas.getContext('2d')
      const stream = canvas.captureStream(30)
      const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 })
      const chunks = []
      recorder.ondataavailable = event => { if (event.data?.size) chunks.push(event.data) }
      const stopped = new Promise(resolve => { recorder.onstop = resolve })
      const perSlide = motionSecs * 1000
      const transition = Math.min(450, perSlide * 0.25)
      const totalMs = perSlide * frames.length
      const easeOutBack = t => { const c = 1.70158; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2 }
      const easeOut = t => 1 - (1 - t) ** 3
      const drawFrame = (frame, alpha, scale, dy) => {
        ctx.save()
        ctx.globalAlpha = alpha
        const w = 1080 * scale
        const h = 1350 * scale
        const x = (1080 - w) / 2
        const y = (canvas.height - h) / 2 + dy
        ctx.shadowColor = 'rgba(0,0,0,0.45)'
        ctx.shadowBlur = isReel ? 60 : 0
        ctx.shadowOffsetY = isReel ? 24 : 0
        if (isReel) { ctx.beginPath(); ctx.roundRect(x, y, w, h, 36 * scale); ctx.clip() }
        ctx.drawImage(frame, x, y, w, h)
        ctx.restore()
        return { x, y, w, h }
      }
      recorder.start(200)
      const start = performance.now()
      await new Promise(resolve => {
        const tick = now => {
         try {
          if (motionCancelRef.current) return resolve()
          const elapsed = Math.max(0, now - start)
          if (elapsed >= totalMs) return resolve()
          const idx = Math.min(frames.length - 1, Math.floor(elapsed / perSlide))
          const local = elapsed - idx * perSlide
          // fundo da identidade (Reel) com brilho na cor de destaque
          ctx.fillStyle = identity.background || '#0A0A0A'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
          if (isReel) {
            const glow = ctx.createRadialGradient(540, 960, 80, 540, 960, 900)
            glow.addColorStop(0, hexToRgba(accent, 0.28))
            glow.addColorStop(1, 'rgba(0,0,0,0)')
            ctx.fillStyle = glow
            ctx.fillRect(0, 0, canvas.width, canvas.height)
            ctx.font = '600 34px "JetBrains Mono", monospace'
            ctx.fillStyle = hexToRgba(accent, 0.9)
            ctx.textAlign = 'center'
            ctx.fillText((client?.instagram?.trim() || client?.name || 'MB Design').toUpperCase(), 540, 150)
          }
          const enter = Math.min(1, local / 650)
          const spring = easeOutBack(enter)
          const zoom = 1 + 0.03 * easeOut(Math.min(1, local / perSlide))
          const scale = (0.94 + 0.06 * spring) * zoom
          const dy = (1 - easeOut(enter)) * 56
          if (idx > 0 && local < transition) {
            const t = easeOut(local / transition)
            drawFrame(frames[idx - 1], 1 - t, zoom, -t * 40)
            drawFrame(frames[idx], t, scale, dy + (1 - t) * 40)
          } else {
            drawFrame(frames[idx], 1, scale, dy)
          }
          // varredura de brilho (grifo) logo após a entrada
          const sweep = (local - 500) / 700
          if (sweep > 0 && sweep < 1) {
            ctx.save()
            ctx.globalAlpha = 0.16 * Math.sin(sweep * Math.PI)
            ctx.fillStyle = accent
            const sx = -400 + sweep * (canvas.width + 800)
            ctx.translate(sx, 0)
            ctx.rotate(-0.32)
            ctx.fillRect(0, -400, 220, canvas.height + 800)
            ctx.restore()
          }
          // barra de progresso do vídeo
          ctx.fillStyle = 'rgba(242,240,235,0.22)'
          ctx.fillRect(64, canvas.height - 56, canvas.width - 128, 8)
          ctx.fillStyle = accent
          ctx.fillRect(64, canvas.height - 56, (canvas.width - 128) * (elapsed / totalMs), 8)
          setMotionProgress(Math.round((elapsed / totalMs) * 100))
          requestAnimationFrame(tick)
         } catch (error) { console.error('motion tick', error); resolve() }
        }
        requestAnimationFrame(tick)
      })
      recorder.stop()
      await stopped
      stream.getTracks().forEach(track => track.stop())
      if (motionCancelRef.current) {
        setMessage('Exportação de motion cancelada — nenhum vídeo foi baixado.')
        return
      }
      const ext = mime.includes('mp4') ? 'mp4' : 'webm'
      const blob = new Blob(chunks, { type: mime.split(';')[0] })
      if (!blob.size) throw new Error('vídeo vazio')
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${slugify(project.title)}-motion-${isReel ? '1080x1920' : '1080x1350'}.${ext}`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 4000)
      setMotionProgress(100)
      toast(`Motion exportado: ${isReel ? '1080×1920 (Reel)' : '1080×1350'}, ${ext.toUpperCase()}, ${(totalMs / 1000).toFixed(1).replace('.', ',')}s. Confira nos downloads.`)
      confetti()
    } catch (error) {
      console.error('motion export', error)
      setMessage('Algo deu errado ao gerar o motion. Tente de novo — se repetir, exporte no computador (Chrome) ou reduza o nº de slides.')
    } finally {
      setMotionBusy(false)
    }
  }

  async function copyCaption() {
    if (!project.caption?.trim()) {
      setMessage('Escreva a legenda antes de copiar.')
      return
    }
    try {
      await navigator.clipboard.writeText(project.caption)
      setMessage('Legenda copiada.')
    } catch {
      setMessage('Não consegui copiar automaticamente — selecione o texto e copie manualmente.')
    }
  }

  return (
    <motion.div
      className="editor-page"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      <motion.div className="editor-heading" variants={riseItem}>
        <button type="button" className="back-button" onClick={onBack}>
          ← Meus carrosséis
        </button>
        <div className="editor-heading-actions">
          <motion.button
            type="button"
            className="ghost-button"
            onClick={openImport}
            whileTap={{ scale: 0.98 }}
          >
            Importar roteiro
          </motion.button>
          {onRequestApproval && (
            <motion.button
              type="button"
              className="ghost-button"
              onClick={onRequestApproval}
              whileTap={{ scale: 0.98 }}
            >
              ✓ Pedir aprovação
            </motion.button>
          )}
          {onSaveTemplate && (
            <motion.button
              type="button"
              className="ghost-button"
              onClick={onSaveTemplate}
              whileTap={{ scale: 0.98 }}
            >
              Salvar como template
            </motion.button>
          )}
          <motion.button
            type="button"
            className="ghost-button"
            disabled={exporting || !slide}
            onClick={() => exportSlides([slideIndex])}
            whileTap={{ scale: 0.98 }}
          >
            Exportar slide atual
          </motion.button>
          <motion.button
            type="button"
            className="ghost-button"
            disabled={slides.length === 0}
            onClick={() => setMotionOpen(open => !open)}
            whileTap={{ scale: 0.98 }}
          >
            ▶ Exportar motion
          </motion.button>
          <motion.button
            type="button"
            className="primary-button"
            disabled={exporting || slides.length === 0}
            onClick={() => exportSlides(slides.map((_, index) => index))}
            whileTap={{ scale: 0.98 }}
          >
            {exporting ? 'Exportando…' : 'Exportar todos (PNG)'}
          </motion.button>
        </div>
      </motion.div>

      {motionOpen && (
        <section className="motion-panel" aria-label="Exportar motion">
          <div className="panel-title">MOTION EXPORTÁVEL <span>▶</span></div>
          <p className="field-hint">
            Vídeo dos slides animados (entrada com mola, zoom sutil, brilho e
            transição), gerado no seu aparelho, sem servidor. Formato real:
            MP4 onde o navegador suporta (Safari/Chrome recentes), senão WebM
            — o nome do arquivo mostra qual saiu. A renderização leva o tempo
            do vídeo; não feche a tela durante.
          </p>
          <div className="field-row">
            <label className="editor-field">
              Formato
              <select value={motionFormat} onChange={event => setMotionFormat(event.target.value)} disabled={motionBusy}>
                <option value="reel">Reel vertical 1080×1920</option>
                <option value="feed">Feed 1080×1350</option>
              </select>
            </label>
            <label className="editor-field">
              Segundos por slide
              <select value={motionSecs} onChange={event => setMotionSecs(Number(event.target.value))} disabled={motionBusy}>
                <option value={1.5}>1,5s (rápido)</option>
                <option value={2}>2s</option>
                <option value={2.5}>2,5s</option>
                <option value={3}>3s</option>
              </select>
            </label>
          </div>
          {motionBusy && (
            <div className="motion-progress" role="progressbar" aria-valuenow={motionProgress} aria-valuemin={0} aria-valuemax={100}>
              <span style={{ width: `${motionProgress}%` }} />
              <strong>Renderizando… {motionProgress}%</strong>
            </div>
          )}
          <div className="motion-actions">
            {motionBusy ? (
              <button type="button" className="ghost-button danger" onClick={() => { motionCancelRef.current = true }}>
                Cancelar renderização
              </button>
            ) : (
              <button type="button" className="primary-button" disabled={slides.length === 0} onClick={exportMotion}>
                Gerar vídeo ({slides.length} slides · {(slides.length * motionSecs).toFixed(1).replace('.', ',')}s)
              </button>
            )}
          </div>
        </section>
      )}

      <AnimatePresence>
        {message && (
          <motion.div
            key="editor-message"
            className="editor-message"
            role="status"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            {message}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div className="editor-meta" variants={riseItem}>
        <label className="editor-field grow">
          Título do projeto
          <input
            value={project.title || ''}
            onChange={event => patch({ title: event.target.value })}
            placeholder="Ex.: 5 erros que enfraquecem sua marca"
          />
        </label>
        <label className="editor-field">
          Cliente
          <select
            value={project.clientId || ''}
            onChange={event => patch({ clientId: event.target.value })}
          >
            <option value="">Sem cliente</option>
            {clients.map(item => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="editor-field">
          Status
          <select value={project.status || 'Rascunho'} onChange={event => patch({ status: event.target.value })}>
            {STATUSES.map(status => (
              <option key={status}>{status}</option>
            ))}
          </select>
        </label>
      </motion.div>

      {clients.length === 0 && (
        <div className="editor-warning">
          <span>Nenhum cliente cadastrado — o preview usa as cores da MB por padrão.</span>
          <button type="button" className="text-button" onClick={onGoClients}>
            Cadastrar em Clientes ↗
          </button>
        </div>
      )}

      <motion.div className="editor-layout" variants={riseItem}>
        <section className="slides-panel" aria-label="Slides">
          <div className="panel-title">
            SLIDES <span>{slides.length}</span>
          </div>
          <div className="slides-list">
            <AnimatePresence initial={false}>
            {slides.map((item, index) => (
              <motion.button
                type="button"
                key={item.id}
                layout
                layoutId={`slide-thumb-${item.id}`}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.97 }}
                className={`slide-thumb ${index === slideIndex ? 'selected' : ''}`}
                onClick={() => { setPlayingPreview(false); setSelected(index) }}
              >
                {item.image && effectiveImageMode(item) !== 'none' ? (
                  <img
                    className="slide-thumb-image"
                    src={item.image}
                    alt=""
                    style={{ objectPosition: `50% ${slideFocalY(item)}%` }}
                  />
                ) : (
                  <span className="slide-thumb-number">{String(index + 1).padStart(2, '0')}</span>
                )}
                <span className="slide-thumb-text">
                  <small>
                    {String(index + 1).padStart(2, '0')} · {item.type}
                  </small>
                  <strong>{plainTitle(item.title) || 'Sem título'}</strong>
                </span>
              </motion.button>
            ))}
            </AnimatePresence>
          </div>
          <button type="button" className="ghost-button full" onClick={addSlide}>
            + Adicionar slide
          </button>
        </section>

        <section className="preview-panel" aria-label="Pré-visualização">
          {slide && (
            <motion.div
              key={slide.id}
              initial={{ opacity: 0, x: slideDirection * 12, scale: 0.99 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className={`slide-preview ${isBackground ? 'has-background-image' : ''} ${mode === 'panel' ? 'has-panel-image' : ''}`}
              style={{ background, color: previewText, fontFamily: fontStack(identity.bodyFont), '--slide-accent': accent, '--slide-muted': previewMuted }}
            >
              {layout === 'papel' ? (
                <div className={`papel-stage ${papel.grid ? 'has-grid' : ''}`} style={{ '--slide-accent': accent }}>
                  <div className="papel-top">
                    {papel.pagePill ? (
                      <span className="papel-page-pill">
                        {String(slideIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
                      </span>
                    ) : <span />}
                    <span className="papel-handle">{client?.instagram?.trim() || ''}</span>
                  </div>
                  {slide.kicker?.trim() && <div className="papel-eyebrow">{slide.kicker}</div>}
                  <h2 className="papel-title">{renderPapelTitle(slide.title, accent)}</h2>
                  <div className={`papel-list papel-${papel.variant}`}>
                    {papelItems(papel.items).slice(0, 7).map((item, i) => {
                      if (papel.variant === 'ranking') return (
                        <div key={i} className={`papel-row ${i === 0 ? 'is-first' : ''}`} style={i === 0 ? { background: accent } : undefined}>
                          <strong>{String(i + 1).padStart(2, '0')}</strong>
                          <span>{item.label}</span>
                          {item.value && <b>{item.value}</b>}
                        </div>
                      )
                      if (papel.variant === 'etapas') return (
                        <div key={i} className={`papel-row ${item.checked ? 'is-done' : ''}`}>
                          <span className="papel-step-dot" style={item.checked ? { background: accent } : undefined}>{item.checked ? '✓' : i + 1}</span>
                          <span>{item.label}</span>
                        </div>
                      )
                      if (papel.variant === 'timeline') return (
                        <div key={i} className="papel-time-row">
                          <span className="papel-time">{item.value ? item.label : ''}</span>
                          <span className="papel-time-dot" style={{ background: accent }} />
                          <span>{item.value || item.label}</span>
                        </div>
                      )
                      return (
                        <div key={i} className={`papel-bubble ${['eu', 'voce', 'você'].includes(item.who) ? 'mine' : ''}`} style={['eu', 'voce', 'você'].includes(item.who) ? { background: accent } : undefined}>
                          {item.text}
                        </div>
                      )
                    })}
                  </div>
                  {slide.body?.trim() && <p className="papel-body">{slide.body}</p>}
                  {cinema.charImage && (
                    <img className="papel-object" src={cinema.charImage} alt="" draggable={false}
                      style={{ width: `${cinema.charScale}%`, left: `${cinema.charX}%`, bottom: `${cinema.charY}%` }} />
                  )}
                  <div className="papel-progress"><span style={{ background: accent, width: `${((slideIndex + 1) / slides.length) * 100}%` }} /></div>
                </div>
              ) : layout === 'editorial' ? (
                <div className="editorial-stage" style={{ '--slide-accent': accent }}>
                  <div className="editorial-top">
                    <span>
                      {client?.instagram?.trim() || client?.name || 'MB Design'} //{' '}
                      {(client?.niche || 'conteúdo').toLowerCase()}
                    </span>
                    <span className="editorial-asterisk" style={{ color: accent }}>✳</span>
                  </div>
                  {slide.kicker?.trim() && (
                    <span className="editorial-pill" style={{ background: accent }}>
                      {slide.kicker}
                    </span>
                  )}
                  <h2 className="editorial-title">{renderEditorialTitle(slide.title, accent)}</h2>
                  {slide.body?.trim() && <p className="editorial-body">{slide.body}</p>}
                  <div className="editorial-proof">
                    {slide.image ? (
                      <img src={slide.image} alt="" style={{ objectPosition: `50% ${focalY}%` }} />
                    ) : (
                      <span>PRINT DE PROVA AQUI</span>
                    )}
                  </div>
                  <div className="editorial-footer">
                    <strong>{client?.instagram?.trim() || client?.name || 'MB Design'}</strong>
                    <span>
                      {String(slideIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="editorial-progress">
                    <span style={{ background: accent, width: `${((slideIndex + 1) / slides.length) * 100}%` }} />
                  </div>
                </div>
              ) : layout === 'cinema' ? (
                <div className="cinema-stage">
                  {slide.image && (
                    <img
                      className="cinema-bg"
                      src={slide.image}
                      alt=""
                      draggable={false}
                      style={{
                        objectPosition: `${cinema.bgX}% ${focalY}%`,
                        transform: `scale(${cinema.bgZoom / 100})`,
                      }}
                      onPointerDown={event => startCinemaDrag('bg', event)}
                    />
                  )}
                  <div
                    className="cinema-shade"
                    style={{
                      background:
                        `linear-gradient(180deg, rgba(0,0,0,${(darken * 0.55).toFixed(3)}) 0%, ` +
                        `rgba(0,0,0,${(darken * 0.35).toFixed(3)}) 50%, ` +
                        `rgba(0,0,0,${darken.toFixed(3)}) 100%)`,
                    }}
                  />
                  {cinema.glow > 0 && (
                    <div
                      className="cinema-glow"
                      style={{
                        left: `${cinema.charX}%`,
                        background: `radial-gradient(circle, ${hexToRgba(accent, (cinema.glow / 100) * 0.5)} 0%, transparent 68%)`,
                      }}
                    />
                  )}
                  {slide.kicker?.trim() && (
                    <div
                      className="cinema-kicker"
                      style={{ color: accent, top: `max(9.5%, calc(${cinema.titleY}% - 7cqw))`, textAlign: cinema.titleAlign }}
                    >
                      {slide.kicker}
                    </div>
                  )}
                  <h2
                    className={`cinema-title is-${cinema.titleStyle}`}
                    style={{
                      top: `${cinema.titleY}%`,
                      fontSize: `${15.5 * (cinema.titleSize / 100)}cqw`,
                      textAlign: cinema.titleAlign,
                      '--cinema-accent': accent,
                    }}
                  >
                    {renderTitle(slide.title, accent)}
                  </h2>
                  {cinema.charImage && (
                    <img
                      className="cinema-char"
                      src={cinema.charImage}
                      alt=""
                      draggable={false}
                      style={{
                        width: `${cinema.charScale}%`,
                        left: `${cinema.charX}%`,
                        bottom: `${cinema.charY}%`,
                      }}
                      onPointerDown={event => startCinemaDrag('char', event)}
                    />
                  )}
                  {cinema.scriptWord.trim() && (
                    <div
                      className="cinema-script"
                      style={{
                        top: `${cinema.scriptY}%`,
                        fontSize: `${14 * (cinema.scriptSize / 100)}cqw`,
                        color: accent,
                      }}
                    >
                      {cinema.scriptWord}
                    </div>
                  )}
                  <div className="cinema-bottom">
                    {cinema.subtitle.trim() && (
                      <div className="cinema-subtitle">{cinema.subtitle}</div>
                    )}
                    {slide.body?.trim() && <p className="cinema-body">{slide.body}</p>}
                  </div>
                  {cinema.vignette > 0 && (
                    <div
                      className="cinema-vignette"
                      style={{
                        background: `radial-gradient(ellipse at center, transparent 42%, rgba(0,0,0,${((cinema.vignette / 100) * 0.82).toFixed(3)}) 100%)`,
                      }}
                    />
                  )}
                  {cinema.grain > 0 && (
                    <div className="cinema-grain" style={{ opacity: cinema.grain / 100 }} />
                  )}
                  {cinema.frame && (
                    <div className="cinema-frame">
                      <span>{client?.instagram?.trim() || client?.name || 'MB Design'}</span>
                      <span>
                        {String(slideIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
                      </span>
                    </div>
                  )}
                  {cinema.swipe && slideIndex < slides.length - 1 && (
                    <div className="cinema-swipe">arrasta pro lado →</div>
                  )}
                  <div className="cinema-progress">
                    <span
                      style={{ background: accent, width: `${((slideIndex + 1) / slides.length) * 100}%` }}
                    />
                  </div>
                </div>
              ) : (
                <>
              {isBackground && (
                <>
                  <img
                    className="preview-background-image"
                    src={slide.image}
                    alt=""
                    style={{ objectPosition: `50% ${focalY}%` }}
                  />
                  <div
                    className="preview-background-overlay"
                    style={{
                      background:
                        `linear-gradient(180deg, rgba(0,0,0,${(darken * 0.5).toFixed(3)}) 0%, ` +
                        `rgba(0,0,0,${(darken * 0.78).toFixed(3)}) 55%, ` +
                        `rgba(0,0,0,${darken.toFixed(3)}) 100%)`,
                    }}
                  />
                </>
              )}
              <div className="preview-accent-bar" style={{ background: accent }} />
              <div className="preview-inner">
                {slide.kicker?.trim() && (
                  <span className="preview-kicker" style={{ borderColor: accent, color: accent }}>
                    {slide.kicker}
                  </span>
                )}
                {layout === 'passo' && (
                  <div className="preview-step-number" style={{ color: accent, fontFamily: fontStack(identity.titleFont) }}>
                    {String(slide.stepNumber || slideIndex + 1).padStart(2, '0')}
                  </div>
                )}
                <h2
                  className={`preview-title ${slide.type === 'Capa' ? 'is-cover' : ''} ${titleSizeClass} ${layout !== 'padrao' ? 'is-layout' : ''}`}
                  style={{ fontFamily: fontStack(identity.titleFont) }}
                >
                  {renderTitle(slide.title, accent)}
                </h2>
                <div className="preview-rule" style={{ background: accent }} />
                {slide.body?.trim() && (
                  <p className="preview-body" style={{ color: previewMuted }}>
                    {slide.body}
                  </p>
                )}
                {layout === 'comparacao' && (
                  <div className="preview-compare">
                    {[
                      {
                        label: slide.compareLeftLabel || 'ANTES',
                        symbol: '✕',
                        items: parseItemLines(slide.compareLeftItems),
                        good: false,
                      },
                      {
                        label: slide.compareRightLabel || 'DEPOIS',
                        symbol: '✓',
                        items: parseItemLines(slide.compareRightItems),
                        good: true,
                      },
                    ].map(side => (
                      <div
                        key={side.label + side.symbol}
                        className={`preview-compare-panel ${side.good ? 'is-good' : 'is-bad'}`}
                      >
                        <div className="preview-compare-head">
                          {side.symbol} {side.label}
                        </div>
                        {side.items.slice(0, 6).map((item, itemIndex) => (
                          <div className="preview-compare-item" key={itemIndex}>
                            <span>{side.symbol}</span>
                            <p>{item.label}</p>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
                {layout === 'checklist' && (
                  <div className="preview-checklist">
                    {parseItemLines(slide.checklistItems)
                      .slice(0, 7)
                      .map((item, itemIndex) => (
                        <div className="preview-check-item" key={itemIndex}>
                          <span className={`preview-checkbox ${item.checked ? 'checked' : ''}`}>
                            {item.checked ? '✓' : ''}
                          </span>
                          <p>{item.label}</p>
                        </div>
                      ))}
                  </div>
                )}
                {layout === 'card' && (
                  <div className="preview-card-wrap">
                    <div className="preview-card-frame">
                      <span className="preview-card-tab">{slide.cardLabel || 'COPIA E COLA'}</span>
                      <span className="preview-handle tl" />
                      <span className="preview-handle tr" />
                      <span className="preview-handle bl" />
                      <span className="preview-handle br" />
                      <p className="preview-card-text">{slide.cardText}</p>
                    </div>
                    {parseChips(slide.cardChips).length > 0 && (
                      <div className="preview-chips">
                        {parseChips(slide.cardChips).map((chip, chipIndex) => (
                          <span key={chipIndex}>
                            {chip.key ? `${chip.key}: ${chip.value}` : chip.value}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {mode === 'panel' && (
                  <div className="preview-image-panel" style={{ borderColor: accent }}>
                    <img
                      src={slide.image}
                      alt=""
                      style={{ objectPosition: `50% ${focalY}%` }}
                    />
                  </div>
                )}
                <div className="preview-footer">
                  <div className="preview-signature">
                    {identity.logo && <img className="preview-logo" src={identity.logo} alt="" />}
                    <span>
                    <strong>{client?.instagram?.trim() || client?.name || 'MB Design'}</strong>
                    {client?.name && client?.instagram?.trim() && (
                      <small style={{ color: previewMuted }}>{client.name}</small>
                    )}
                    </span>
                  </div>
                  <span className="preview-counter" style={{ color: previewMuted }}>
                    {String(slideIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
                  </span>
                </div>
                <div
                  className="preview-progress"
                  style={{
                    background:
                      isBackground || luminance(background) <= 0.35
                        ? 'rgba(242,240,235,0.25)'
                        : 'rgba(10,10,10,0.18)',
                  }}
                >
                  <motion.span
                    animate={{ width: `${((slideIndex + 1) / slides.length) * 100}%` }}
                    transition={{ type: 'spring', stiffness: 260, damping: 30 }}
                    style={{ background: accent }}
                  />
                </div>
              </div>
                </>
              )}
            </motion.div>
          )}
          <div className="preview-actions">
            <motion.button
              type="button"
              className={`ghost-button preview-play ${playingPreview ? 'is-playing' : ''}`}
              whileTap={{ scale: 0.97 }}
              onClick={() => setPlayingPreview(current => !current)}
              aria-pressed={playingPreview}
            >
              {playingPreview ? '⏸ Pausar prévia' : '▶ Prévia animada'}
            </motion.button>
            <p className="preview-note">Pré-visualização 4:5 · exportação final em 1080×1350 PNG</p>
          </div>
        </section>

        <section className="edit-panel" aria-label="Editar slide">
          {slide && (
            <>
              <div className="panel-title">
                SLIDE {String(slideIndex + 1).padStart(2, '0')} <span>{slide.type}</span>
              </div>

              <label className="editor-field">
                Tipo
                <select value={slide.type} onChange={event => patchSlide({ type: event.target.value })}>
                  {SLIDE_TYPES.map(type => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
              </label>

              <label className="editor-field">
                Layout do slide
                <select value={layout} onChange={event => changeLayout(event.target.value)}>
                  {LAYOUTS.map(option => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <small className="field-hint">
                  Trocar de layout não apaga os textos — cada layout guarda os seus campos.
                </small>
              </label>

              <label className="editor-field">
                Rótulo (kicker)
                <input
                  value={slide.kicker || ''}
                  onChange={event => patchSlide({ kicker: event.target.value })}
                  placeholder="Ex.: 01 — O ERRO"
                />
              </label>

              <label className="editor-field">
                Título
                <textarea
                  rows={3}
                  value={slide.title || ''}
                  onChange={event => patchSlide({ title: event.target.value })}
                  placeholder="Título curto e forte"
                />
                <small className="field-hint">
                  Dica: escreva *palavra* entre asteriscos para ela sair na cor de destaque do cliente.
                </small>
              </label>

              <label className="editor-field">
                Texto de apoio
                <textarea
                  rows={5}
                  value={slide.body || ''}
                  onChange={event => patchSlide({ body: event.target.value })}
                  placeholder="1–2 linhas com prova real, sem inventar número nem caso."
                />
              </label>

              {layout === 'comparacao' && (
                <>
                  <div className="field-row">
                    <label className="editor-field">
                      Rótulo ✕
                      <input
                        value={slide.compareLeftLabel || ''}
                        onChange={event => patchSlide({ compareLeftLabel: event.target.value })}
                        placeholder="ANTES"
                      />
                    </label>
                    <label className="editor-field">
                      Rótulo ✓
                      <input
                        value={slide.compareRightLabel || ''}
                        onChange={event => patchSlide({ compareRightLabel: event.target.value })}
                        placeholder="DEPOIS"
                      />
                    </label>
                  </div>
                  <label className="editor-field">
                    Itens ✕ (um por linha, até 6)
                    <textarea
                      rows={5}
                      value={slide.compareLeftItems || ''}
                      onChange={event => patchSlide({ compareLeftItems: event.target.value })}
                      placeholder={'✕ Título genérico\n✕ Três cards iguais'}
                    />
                  </label>
                  <label className="editor-field">
                    Itens ✓ (um por linha, até 6)
                    <textarea
                      rows={5}
                      value={slide.compareRightItems || ''}
                      onChange={event => patchSlide({ compareRightItems: event.target.value })}
                      placeholder={'✓ Gancho com tensão\n✓ Um ponto por slide'}
                    />
                  </label>
                </>
              )}

              {layout === 'checklist' && (
                <label className="editor-field">
                  Itens do checklist (um por linha, até 7)
                  <textarea
                    rows={7}
                    value={slide.checklistItems || ''}
                    onChange={event => patchSlide({ checklistItems: event.target.value })}
                    placeholder={'[ ] Gancho nos 3 primeiros segundos\n[x] Prova real no meio\n[ ] CTA com palavra-chave'}
                  />
                  <small className="field-hint">
                    Comece com [x] para o item sair marcado, [ ] para desmarcado.
                  </small>
                </label>
              )}

              {layout === 'card' && (
                <>
                  <label className="editor-field">
                    Aba do card
                    <input
                      value={slide.cardLabel || ''}
                      onChange={event => patchSlide({ cardLabel: event.target.value })}
                      placeholder="COPIA E COLA"
                    />
                  </label>
                  <label className="editor-field">
                    Texto do card (prompt/comando)
                    <textarea
                      rows={6}
                      value={slide.cardText || ''}
                      onChange={event => patchSlide({ cardText: event.target.value })}
                      placeholder="Cole aqui o prompt pronto para copiar."
                    />
                  </label>
                  <label className="editor-field">
                    Chips (um por linha, CHAVE: valor, até 4)
                    <textarea
                      rows={4}
                      value={slide.cardChips || ''}
                      onChange={event => patchSlide({ cardChips: event.target.value })}
                      placeholder={'TEMPO: 5 minutos\nSAÍDA: 10 ideias\nUSO: pauta da semana'}
                    />
                  </label>
                </>
              )}

              {layout === 'passo' && (
                <label className="editor-field">
                  Número do passo
                  <input
                    value={slide.stepNumber || ''}
                    onChange={event => patchSlide({ stepNumber: event.target.value })}
                    placeholder={String(slideIndex + 1).padStart(2, '0')}
                  />
                  <small className="field-hint">
                    Vazio usa a posição do slide no carrossel.
                  </small>
                </label>
              )}


              {layout === 'papel' && (
                <div className="cinema-controls">
                  <div className="panel-title">PAPEL — CADERNO <span>✎</span></div>
                  <p className="field-hint">
                    Fundo creme com grade de caderno, pill de paginação e lista em pills.
                    Título com *palavra* na cor do cliente. Objeto 3D recortado (PNG
                    transparente) sangra na borda — ajuste tamanho/posição abaixo.
                  </p>
                  <label className="editor-field">
                    Tipo de lista
                    <select value={papel.variant} onChange={event => patchPapel({ variant: event.target.value })}>
                      <option value="ranking">Ranking com nota</option>
                      <option value="etapas">Etapas em pills</option>
                      <option value="timeline">Timeline de horários</option>
                      <option value="chat">Conversa (chat)</option>
                    </select>
                  </label>
                  <label className="editor-field">
                    Itens (um por linha)
                    <textarea rows={6} value={papel.items} onChange={event => patchPapel({ items: event.target.value })}
                      placeholder={'Ranking: Nome | 88\nEtapas: [x] Eu dou o ok aqui\nTimeline: 09:00 | Começa\nChat: eu: oi / ia: bora'} />
                    <small className="field-hint">
                      Ranking “Nome | 88” · Etapas “[x] texto” destaca · Timeline “09:00 | texto” · Chat “eu: …” e “ia: …”.
                    </small>
                  </label>
                  <input ref={charInputRef} type="file" accept="image/*" hidden onChange={handleCharFile} />
                  {cinema.charImage ? (
                    <div className="image-current">
                      <img src={cinema.charImage} alt="Objeto recortado" className="cinema-char-thumb" />
                      <div className="image-current-actions">
                        <button type="button" className="ghost-button" disabled={imageBusy} onClick={() => charInputRef.current?.click()}>
                          {imageBusy ? 'Processando…' : 'Trocar objeto 3D'}
                        </button>
                        <button type="button" className="ghost-button danger" onClick={() => patchCinema({ charImage: '' })}>Remover</button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" className="ghost-button full" disabled={imageBusy} onClick={() => charInputRef.current?.click()}>
                      {imageBusy ? 'Processando…' : '+ Enviar objeto 3D recortado (PNG transparente)'}
                    </button>
                  )}
                  <CinemaSlider label="Tamanho do objeto" value={cinema.charScale} min={40} max={170} suffix="%" onChange={v => patchCinema({ charScale: v })} />
                  <CinemaSlider label="Objeto horizontal" value={cinema.charX} min={0} max={100} suffix="%" onChange={v => patchCinema({ charX: v })} />
                  <CinemaSlider label="Objeto vertical (base)" value={cinema.charY} min={-25} max={55} suffix="%" onChange={v => patchCinema({ charY: v })} />
                  <div className="cinema-toggles">
                    <label className="cinema-toggle">
                      <input type="checkbox" checked={papel.grid} onChange={event => patchPapel({ grid: event.target.checked })} />
                      <span>Grade de caderno</span>
                    </label>
                    <label className="cinema-toggle">
                      <input type="checkbox" checked={papel.pagePill} onChange={event => patchPapel({ pagePill: event.target.checked })} />
                      <span>Pill de paginação</span>
                    </label>
                  </div>
                </div>
              )}

              {layout === 'editorial' && (
                <div className="cinema-controls">
                  <div className="panel-title">
                    EDITORIAL CLARO <span>✳</span>
                  </div>
                  <p className="field-hint">
                    Slide interno creme: selo inclinado (rótulo), título em duas fontes —
                    marque a palavra serifada com *asteriscos* — texto curto e print de
                    prova grande abaixo (imagem do slide em modo Destaque).
                  </p>
                </div>
              )}

              {layout === 'cinema' && (
                <div className="cinema-controls">
                  <div className="panel-title">
                    CINEMA — CAPA EM CAMADAS <span>🎬</span>
                  </div>
                  <p className="field-hint">
                    Fundo cheio (imagem do slide, abaixo) → título gigante → personagem
                    recortado na frente → palavra script. Arraste o personagem ou o fundo
                    direto no preview, ou use os controles.
                  </p>

                  <input
                    ref={charInputRef}
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={handleCharFile}
                  />
                  {cinema.charImage ? (
                    <div className="image-current">
                      <img src={cinema.charImage} alt="Personagem recortado" className="cinema-char-thumb" />
                      <div className="image-current-actions">
                        <button
                          type="button"
                          className="ghost-button"
                          disabled={imageBusy}
                          onClick={() => charInputRef.current?.click()}
                        >
                          {imageBusy ? 'Processando…' : 'Trocar personagem'}
                        </button>
                        <button
                          type="button"
                          className="ghost-button danger"
                          onClick={() => patchCinema({ charImage: '' })}
                        >
                          Remover
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="ghost-button full"
                      disabled={imageBusy}
                      onClick={() => charInputRef.current?.click()}
                    >
                      {imageBusy ? 'Processando…' : '+ Enviar personagem recortado (PNG transparente)'}
                    </button>
                  )}
                  <small className="field-hint">
                    O recorte vem pronto de fora (IA/removedor de fundo): PNG com
                    transparência. Sem transparência ele cobre o título como retângulo.
                  </small>

                  <CinemaSlider label="Zoom do fundo" value={cinema.bgZoom} min={100} max={250} suffix="%" onChange={v => patchCinema({ bgZoom: v })} />
                  <CinemaSlider label="Fundo horizontal" value={cinema.bgX} min={0} max={100} suffix="%" onChange={v => patchCinema({ bgX: v })} />
                  <CinemaSlider label="Tamanho do personagem" value={cinema.charScale} min={40} max={170} suffix="%" onChange={v => patchCinema({ charScale: v })} />
                  <CinemaSlider label="Personagem horizontal" value={cinema.charX} min={0} max={100} suffix="%" onChange={v => patchCinema({ charX: v })} />
                  <CinemaSlider label="Personagem vertical (base)" value={cinema.charY} min={-25} max={55} suffix="%" onChange={v => patchCinema({ charY: v })} />

                  <div className="field-row">
                    <label className="editor-field">
                      Estilo do título
                      <select value={cinema.titleStyle} onChange={event => patchCinema({ titleStyle: event.target.value })}>
                        <option value="metalico">Metálico (pôster)</option>
                        <option value="solido">Branco sólido</option>
                        <option value="destaque">Cor de destaque</option>
                        <option value="contorno">Contorno</option>
                      </select>
                    </label>
                    <label className="editor-field">
                      Alinhamento
                      <select value={cinema.titleAlign} onChange={event => patchCinema({ titleAlign: event.target.value })}>
                        <option value="center">Centro</option>
                        <option value="left">Esquerda</option>
                      </select>
                    </label>
                  </div>
                  <CinemaSlider label="Tamanho do título" value={cinema.titleSize} min={55} max={150} suffix="%" onChange={v => patchCinema({ titleSize: v })} />
                  <CinemaSlider label="Altura do título" value={cinema.titleY} min={4} max={60} suffix="%" onChange={v => patchCinema({ titleY: v })} />

                  <label className="editor-field">
                    Palavra script (manuscrita, na frente)
                    <input
                      value={cinema.scriptWord}
                      onChange={event => patchCinema({ scriptWord: event.target.value })}
                      placeholder="Ex.: designer, perfeito, nunca mais…"
                    />
                  </label>
                  <CinemaSlider label="Tamanho da script" value={cinema.scriptSize} min={50} max={180} suffix="%" onChange={v => patchCinema({ scriptSize: v })} />
                  <CinemaSlider label="Altura da script" value={cinema.scriptY} min={20} max={90} suffix="%" onChange={v => patchCinema({ scriptY: v })} />

                  <label className="editor-field">
                    Subtítulo serifado elegante
                    <input
                      value={cinema.subtitle}
                      onChange={event => patchCinema({ subtitle: event.target.value })}
                      placeholder="Ex.: Prompts para ensaios executivos"
                    />
                  </label>

                  <CinemaSlider label="Brilho atrás do personagem" value={cinema.glow} min={0} max={100} suffix="%" onChange={v => patchCinema({ glow: v })} />
                  <CinemaSlider label="Vinheta" value={cinema.vignette} min={0} max={100} suffix="%" onChange={v => patchCinema({ vignette: v })} />
                  <CinemaSlider label="Grão de filme" value={cinema.grain} min={0} max={100} suffix="%" onChange={v => patchCinema({ grain: v })} />

                  <div className="cinema-toggles">
                    <label className="cinema-toggle">
                      <input
                        type="checkbox"
                        checked={cinema.frame}
                        onChange={event => patchCinema({ frame: event.target.checked })}
                      />
                      <span>@ e numeração no topo</span>
                    </label>
                    <label className="cinema-toggle">
                      <input
                        type="checkbox"
                        checked={cinema.swipe}
                        onChange={event => patchCinema({ swipe: event.target.checked })}
                      />
                      <span>Selo “arrasta pro lado”</span>
                    </label>
                  </div>
                </div>
              )}

              <div className="image-block">
                <div className="panel-title">
                  {layout === 'cinema' ? 'FUNDO DO CINEMA' : layout === 'editorial' ? 'PRINT DE PROVA' : 'IMAGEM DO SLIDE'} <span>{mode === 'background' ? 'FUNDO' : mode === 'panel' ? 'DESTAQUE' : '—'}</span>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={handleImageFile}
                />

                {slide.image ? (
                  <div className="image-current">
                    <img
                      src={slide.image}
                      alt="Imagem atual do slide"
                      style={{ objectPosition: `50% ${focalY}%` }}
                    />
                    <div className="image-current-actions">
                      <button
                        type="button"
                        className="ghost-button"
                        disabled={imageBusy}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        {imageBusy ? 'Processando…' : 'Trocar imagem'}
                      </button>
                      <button type="button" className="ghost-button danger" onClick={removeImage}>
                        Remover
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="ghost-button full"
                    disabled={imageBusy}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {imageBusy ? 'Processando imagem…' : '+ Enviar imagem do slide'}
                  </button>
                )}

                <div className="segmented" role="group" aria-label="Modo da imagem">
                  {IMAGE_MODES.map(option => (
                    <button
                      type="button"
                      key={option.value}
                      className={mode === option.value ? 'selected' : ''}
                      disabled={(!slide.image && option.value !== 'none') || (layout !== 'padrao' && option.value === 'panel')}
                      onClick={() => patchSlide({ imageMode: option.value })}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>

                {slide.image && mode === 'background' && (
                  <label className="editor-field slider-field">
                    <span>
                      Escurecimento do fundo <strong>{Math.round(darken * 100)}%</strong>
                    </span>
                    <input
                      type="range"
                      min="0"
                      max="92"
                      step="1"
                      value={Math.round(darken * 100)}
                      onChange={event => patchSlide({ imageDarken: Number(event.target.value) })}
                    />
                  </label>
                )}

                {slide.image && mode !== 'none' && (
                  <label className="editor-field slider-field">
                    <span>
                      Posição vertical da imagem <strong>{Math.round(focalY)}%</strong>
                    </span>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="1"
                      value={Math.round(focalY)}
                      onChange={event => patchSlide({ imageFocalY: Number(event.target.value) })}
                    />
                    <small className="field-hint">
                      0% mostra o topo da imagem, 100% mostra a parte de baixo.
                    </small>
                  </label>
                )}

                <small className="field-hint">
                  A imagem é comprimida no navegador (máx. 1080×1350) e fica salva neste
                  computador. PNG recortado mantém a transparência.
                  {layout !== 'padrao' &&
                    ' Nos layouts internos o modo Destaque fica desativado (não cabe junto do conteúdo); use Fundo com escurecimento.'}
                </small>
              </div>

              <div className="slide-actions">
                <button type="button" className="ghost-button" onClick={() => moveSlide(-1)} disabled={slideIndex === 0}>
                  ↑ Subir
                </button>
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => moveSlide(1)}
                  disabled={slideIndex === slides.length - 1}
                >
                  ↓ Descer
                </button>
                <button type="button" className="ghost-button" onClick={duplicateSlide}>
                  Duplicar
                </button>
                <button
                  type="button"
                  className="ghost-button danger"
                  onClick={deleteSlide}
                  disabled={slides.length <= 1}
                >
                  Excluir
                </button>
              </div>
            </>
          )}

          <div className="caption-block">
            <div className="panel-title">LEGENDA DO POST</div>
            <label className="editor-field">
              <span className="sr-only">Legenda</span>
              <textarea
                rows={6}
                value={project.caption || ''}
                onChange={event => patch({ caption: event.target.value })}
                placeholder={'Primeira linha = gancho da capa.\nDesenvolvimento curto, CTA com a palavra-chave e 3–5 hashtags do nicho.'}
              />
            </label>
            <button type="button" className="ghost-button full" onClick={copyCaption}>
              Copiar legenda
            </button>
          </div>
        </section>
      </motion.div>

      <AnimatePresence>
        {importOpen && (
          <motion.div
            className="import-overlay"
            onMouseDown={event => {
              if (event.target === event.currentTarget) setImportOpen(false)
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            <motion.div
              className="import-modal"
              role="dialog"
              aria-modal="true"
              aria-label="Importar roteiro"
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ type: 'spring', stiffness: 340, damping: 30 }}
            >
            <div className="import-header">
              <div>
                <div className="panel-title">IMPORTAR ROTEIRO</div>
                <h2>Cola o roteiro, eu monto os slides.</h2>
              </div>
              <button
                type="button"
                className="import-close"
                aria-label="Fechar"
                onClick={() => setImportOpen(false)}
              >
                ×
              </button>
            </div>

            <p className="import-instructions">
              Separe os slides com uma linha <code>---</code> ou comece cada um com{' '}
              <code>Slide 1</code>, <code>Slide 2</code>… Dentro do slide você pode usar{' '}
              <code>Kicker:</code>, <code>Título:</code>, <code>Corpo:</code> e{' '}
              <code>Tipo:</code> e <code>Layout:</code> (comparacao, checklist, card, passo, cinema) —
              ou só escrever o título na primeira linha e o texto embaixo.
              No título, <code>*palavra*</code> sai na cor de destaque. Termine com{' '}
              <code>LEGENDA:</code> para importar a legenda junto. JSON de slides também funciona.
            </p>

            <div className="import-model-row">
              <span>Vai pedir o roteiro pra uma IA?</span>
              <button type="button" className="ghost-button" onClick={copyRoteiroModel}>
                Copiar modelo
              </button>
            </div>

            <label className="editor-field">
              <span className="sr-only">Roteiro do carrossel</span>
              <textarea
                className="import-textarea"
                rows={12}
                value={importText}
                onChange={event => {
                  setImportText(event.target.value)
                  setImportMessage('')
                }}
                placeholder={'Slide 1\nTipo: capa\nKicker: BRANDING + IA\nTítulo: Sua marca parece *barata?*\nCorpo: O problema não é o teu preço.\n---\nSlide 2\n...'}
                autoFocus
              />
            </label>

            <div
              className={`import-detection ${parsedImport.slides.length > 0 ? 'ok' : ''}`}
              role="status"
            >
              {importText.trim() === ''
                ? 'Cole o roteiro acima para detectar os slides.'
                : parsedImport.slides.length > 0
                  ? `Detectei ${parsedImport.slides.length} slide(s)` +
                    `${parsedImport.caption ? ' + legenda' : ''}: ` +
                    parsedImport.slides
                      .map(item => plainTitle(item.title) || 'Sem título')
                      .join(' · ')
                  : 'Nenhum slide detectado ainda — confira a separação entre os slides.'}
            </div>

            <AnimatePresence>
              {importMessage && (
                <motion.div
                  key="import-message"
                  className="editor-message"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                >
                  {importMessage}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="import-options" role="radiogroup" aria-label="Como importar">
              <label className={importMode === 'replace' ? 'selected' : ''}>
                <input
                  type="radio"
                  name="import-mode"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                />
                <span>
                  <strong>Substituir slides atuais</strong>
                  <small>Apaga os {slides.length} slide(s) de agora, incluindo as imagens deles.</small>
                </span>
              </label>
              <label className={importMode === 'append' ? 'selected' : ''}>
                <input
                  type="radio"
                  name="import-mode"
                  checked={importMode === 'append'}
                  onChange={() => setImportMode('append')}
                />
                <span>
                  <strong>Adicionar ao final</strong>
                  <small>Mantém os slides atuais e entra com os novos depois deles.</small>
                </span>
              </label>
            </div>

            <div className="import-actions">
              <button type="button" className="ghost-button" onClick={() => setImportOpen(false)}>
                Cancelar
              </button>
              <motion.button
                type="button"
                className="primary-button"
                disabled={parsedImport.slides.length === 0}
                onClick={applyImport}
                whileTap={{ scale: 0.98 }}
              >
                {importMode === 'append' ? 'Adicionar slides' : 'Substituir e importar'}
              </motion.button>
            </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

export default Editor
