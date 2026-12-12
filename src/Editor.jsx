import { useMemo, useRef, useState } from 'react'
import './Editor.css'

const SLIDE_TYPES = ['Capa', 'Conteúdo', 'CTA']
const STATUSES = ['Rascunho', 'Em edição', 'Concluído']
const IMAGE_MODES = [
  { value: 'none', label: 'Sem imagem' },
  { value: 'background', label: 'Fundo' },
  { value: 'panel', label: 'Destaque' },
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
  if (!String(title).trim() && !String(body).trim()) return null
  return {
    kicker: String(kicker || '').trim(),
    title: cleanMarkdownLine(String(title || '')),
    body: cleanBody(String(body || '')),
    type,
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

const FIELD_PATTERN = /^(kicker|rótulo|rotulo|título|titulo|corpo|texto|tipo)\s*:\s*(.*)$/i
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
    const fields = { kicker: '', title: '', body: '', type: '' }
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
                : 'body'
        fields[activeField] = fieldMatch[2].trim()
      } else if (activeField) {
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

    const title = cleanMarkdownLine(fields.title || '')
    const body = cleanBody(fields.body || '')
    if (!title && !body) continue

    slides.push({
      kicker: (fields.kicker || '').trim(),
      title,
      body,
      type: normalizeType(fields.type) || block.typeHint || '',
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

function fitTitle(ctx, text, maxWidth, maxHeight, startSize) {
  const tokens = titleTokens(text)
  let size = startSize
  let wrapped = { lines: [], spaceWidth: 0 }
  while (size > 40) {
    ctx.font = `800 ${size}px Syne, Inter, sans-serif`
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

function drawSlide(canvas, { slide, index, total, client, image }) {
  const ctx = canvas.getContext('2d')
  const background = client?.secondaryColor || '#0A0A0A'
  const accent = client?.primaryColor || '#D8FF3E'
  const mode = image ? slideImageMode(slide) : 'none'
  const isBackground = mode === 'background'
  const isPanel = mode === 'panel'
  const text = isBackground ? '#F2F0EB' : textColorFor(background)
  const muted = isBackground
    ? 'rgba(242,240,235,0.8)'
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

  // Título Syne uppercase, com *palavra* na cor de destaque
  const startSize = slide.type === 'Capa' ? 104 : slide.type === 'CTA' ? 92 : 80
  const titleMaxHeight = isPanel ? 380 : 560
  const { size, lines, spaceWidth } = fitTitle(
    ctx,
    slide.title || '',
    contentWidth,
    titleMaxHeight,
    startSize,
  )
  ctx.font = `800 ${size}px Syne, Inter, sans-serif`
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

  // Corpo Inter
  if (slide.body?.trim()) {
    ctx.font = '400 42px Inter, sans-serif'
    ctx.fillStyle = muted
    const bodyLines = wrapText(ctx, slide.body.trim(), contentWidth)
    for (const line of bodyLines.slice(0, isPanel ? 4 : 8)) {
      ctx.fillText(line, margin, y)
      y += 62
    }
  }

  // Rodapé: assinatura + número do slide
  const footerY = EXPORT_HEIGHT - 118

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

  ctx.font = '600 32px Inter, sans-serif'
  ctx.fillStyle = text
  const signature = client?.instagram?.trim() || client?.name || 'MB Design'
  ctx.fillText(signature, margin, footerY)
  if (client?.name && client?.instagram?.trim()) {
    ctx.font = '400 28px Inter, sans-serif'
    ctx.fillStyle = muted
    ctx.fillText(client.name, margin, footerY + 42)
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

function Editor({ project, clients, onChange, onBack, onGoClients }) {
  const [selected, setSelected] = useState(0)
  const [exporting, setExporting] = useState(false)
  const [message, setMessage] = useState('')
  const [imageBusy, setImageBusy] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [importText, setImportText] = useState('')
  const [importMode, setImportMode] = useState('replace')
  const [importMessage, setImportMessage] = useState('')
  const fileInputRef = useRef(null)

  const client = useMemo(
    () => clients.find(item => item.id === project.clientId) || null,
    [clients, project.clientId],
  )

  const slides = project.slides?.length ? project.slides : []
  const slideIndex = Math.min(selected, Math.max(slides.length - 1, 0))
  const slide = slides[slideIndex]

  const parsedImport = useMemo(() => parseRoteiro(importText), [importText])

  const background = client?.secondaryColor || '#0A0A0A'
  const accent = client?.primaryColor || '#D8FF3E'
  const mode = slide ? slideImageMode(slide) : 'none'
  const isBackground = mode === 'background'
  const previewText = isBackground ? '#F2F0EB' : textColorFor(background)
  const previewMuted = isBackground
    ? 'rgba(242,240,235,0.8)'
    : luminance(background) > 0.35
      ? 'rgba(10,10,10,0.62)'
      : 'rgba(242,240,235,0.66)'
  const darken = slide ? slideDarken(slide) / 100 : 0.55
  const focalY = slide ? slideFocalY(slide) : 50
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
      image: '',
      imageMode: 'none',
      imageDarken: 55,
      imageFocalY: 50,
    }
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
    const imported = parsedImport.slides.map(item => ({
      ...blankSlide(item.type),
      kicker: item.kicker || defaultKicker,
      title: item.title,
      body: item.body,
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
      ])
      await document.fonts.ready

      for (const index of indexes) {
        const current = slides[index]
        const image =
          slideImageMode(current) !== 'none' ? await loadExportImage(current.image) : null
        const canvas = document.createElement('canvas')
        canvas.width = EXPORT_WIDTH
        canvas.height = EXPORT_HEIGHT
        drawSlide(canvas, { slide: current, index, total: slides.length, client, image })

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
      setMessage(
        indexes.length === 1
          ? 'PNG exportado em 1080×1350. Confira na pasta de downloads.'
          : `${indexes.length} PNGs exportados em 1080×1350, numerados em ordem.`,
      )
    } catch {
      setMessage('Algo deu errado na exportação. Tente de novo.')
    } finally {
      setExporting(false)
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
    <div className="editor-page">
      <div className="editor-heading">
        <button type="button" className="back-button" onClick={onBack}>
          ← Meus carrosséis
        </button>
        <div className="editor-heading-actions">
          <button type="button" className="ghost-button" onClick={openImport}>
            Importar roteiro
          </button>
          <button
            type="button"
            className="ghost-button"
            disabled={exporting || !slide}
            onClick={() => exportSlides([slideIndex])}
          >
            Exportar slide atual
          </button>
          <button
            type="button"
            className="primary-button"
            disabled={exporting || slides.length === 0}
            onClick={() => exportSlides(slides.map((_, index) => index))}
          >
            {exporting ? 'Exportando…' : 'Exportar todos (PNG)'}
          </button>
        </div>
      </div>

      {message && <div className="editor-message" role="status">{message}</div>}

      <div className="editor-meta">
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
      </div>

      {clients.length === 0 && (
        <div className="editor-warning">
          <span>Nenhum cliente cadastrado — o preview usa as cores da MB por padrão.</span>
          <button type="button" className="text-button" onClick={onGoClients}>
            Cadastrar em Clientes ↗
          </button>
        </div>
      )}

      <div className="editor-layout">
        <section className="slides-panel" aria-label="Slides">
          <div className="panel-title">
            SLIDES <span>{slides.length}</span>
          </div>
          <div className="slides-list">
            {slides.map((item, index) => (
              <button
                type="button"
                key={item.id}
                className={`slide-thumb ${index === slideIndex ? 'selected' : ''}`}
                onClick={() => setSelected(index)}
              >
                {item.image && slideImageMode(item) !== 'none' ? (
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
              </button>
            ))}
          </div>
          <button type="button" className="ghost-button full" onClick={addSlide}>
            + Adicionar slide
          </button>
        </section>

        <section className="preview-panel" aria-label="Pré-visualização">
          {slide && (
            <div
              className={`slide-preview ${isBackground ? 'has-background-image' : ''} ${mode === 'panel' ? 'has-panel-image' : ''}`}
              style={{ background, color: previewText }}
            >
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
                <h2
                  className={`preview-title ${slide.type === 'Capa' ? 'is-cover' : ''} ${titleSizeClass}`}
                >
                  {renderTitle(slide.title, accent)}
                </h2>
                <div className="preview-rule" style={{ background: accent }} />
                {slide.body?.trim() && (
                  <p className="preview-body" style={{ color: previewMuted }}>
                    {slide.body}
                  </p>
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
                  <div>
                    <strong>{client?.instagram?.trim() || client?.name || 'MB Design'}</strong>
                    {client?.name && client?.instagram?.trim() && (
                      <small style={{ color: previewMuted }}>{client.name}</small>
                    )}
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
                  <span
                    style={{ background: accent, width: `${((slideIndex + 1) / slides.length) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          )}
          <p className="preview-note">Pré-visualização 4:5 · exportação final em 1080×1350 PNG</p>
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

              <div className="image-block">
                <div className="panel-title">
                  IMAGEM DO SLIDE <span>{mode === 'background' ? 'FUNDO' : mode === 'panel' ? 'DESTAQUE' : '—'}</span>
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
                      disabled={!slide.image && option.value !== 'none'}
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
      </div>

      {importOpen && (
        <div
          className="import-overlay"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setImportOpen(false)
          }}
        >
          <div className="import-modal" role="dialog" aria-modal="true" aria-label="Importar roteiro">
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
              <code>Tipo:</code> — ou só escrever o título na primeira linha e o texto embaixo.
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

            {importMessage && <div className="editor-message">{importMessage}</div>}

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
              <button
                type="button"
                className="primary-button"
                disabled={parsedImport.slides.length === 0}
                onClick={applyImport}
              >
                {importMode === 'append' ? 'Adicionar slides' : 'Substituir e importar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Editor
