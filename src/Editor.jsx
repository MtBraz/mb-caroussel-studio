import { useMemo, useState } from 'react'
import './Editor.css'

const SLIDE_TYPES = ['Capa', 'Conteúdo', 'CTA']
const STATUSES = ['Rascunho', 'Em edição', 'Concluído']

const EXPORT_WIDTH = 1080
const EXPORT_HEIGHT = 1350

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

function fitTitle(ctx, text, maxWidth, maxHeight, startSize) {
  let size = startSize
  let lines = []
  while (size > 40) {
    ctx.font = `800 ${size}px Syne, Inter, sans-serif`
    lines = wrapText(ctx, text.toUpperCase(), maxWidth)
    if (lines.length * size * 1.04 <= maxHeight) break
    size -= 6
  }
  return { size, lines }
}

function drawSlide(canvas, { slide, index, total, client }) {
  const ctx = canvas.getContext('2d')
  const background = client?.secondaryColor || '#0A0A0A'
  const accent = client?.primaryColor || '#D8FF3E'
  const text = textColorFor(background)
  const muted = luminance(background) > 0.35 ? 'rgba(10,10,10,0.62)' : 'rgba(242,240,235,0.66)'
  const margin = 84
  const contentWidth = EXPORT_WIDTH - margin * 2

  ctx.fillStyle = background
  ctx.fillRect(0, 0, EXPORT_WIDTH, EXPORT_HEIGHT)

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

  // Título Syne uppercase
  const startSize = slide.type === 'Capa' ? 104 : slide.type === 'CTA' ? 92 : 80
  const { size, lines } = fitTitle(ctx, slide.title || '', contentWidth, 560, startSize)
  ctx.font = `800 ${size}px Syne, Inter, sans-serif`
  ctx.fillStyle = text
  y += size
  for (const line of lines) {
    ctx.fillText(line, margin, y)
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
    for (const line of bodyLines.slice(0, 8)) {
      ctx.fillText(line, margin, y)
      y += 62
    }
  }

  // Rodapé: assinatura + número do slide
  const footerY = EXPORT_HEIGHT - 118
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
  ctx.fillStyle = luminance(background) > 0.35 ? 'rgba(10,10,10,0.18)' : 'rgba(242,240,235,0.18)'
  ctx.fillRect(margin, barY, contentWidth, 8)
  ctx.fillStyle = accent
  ctx.fillRect(margin, barY, (contentWidth * (index + 1)) / total, 8)
}

function Editor({ project, clients, onChange, onBack, onGoClients }) {
  const [selected, setSelected] = useState(0)
  const [exporting, setExporting] = useState(false)
  const [message, setMessage] = useState('')

  const client = useMemo(
    () => clients.find(item => item.id === project.clientId) || null,
    [clients, project.clientId],
  )

  const slides = project.slides?.length ? project.slides : []
  const slideIndex = Math.min(selected, Math.max(slides.length - 1, 0))
  const slide = slides[slideIndex]

  const background = client?.secondaryColor || '#0A0A0A'
  const accent = client?.primaryColor || '#D8FF3E'
  const previewText = textColorFor(background)
  const previewMuted =
    luminance(background) > 0.35 ? 'rgba(10,10,10,0.62)' : 'rgba(242,240,235,0.66)'

  function patch(changes) {
    onChange({ ...project, ...changes, updatedAt: new Date().toISOString() })
  }

  function patchSlide(changes) {
    patch({
      slides: slides.map((item, index) => (index === slideIndex ? { ...item, ...changes } : item)),
    })
  }

  function addSlide() {
    const next = [
      ...slides,
      {
        id: crypto.randomUUID(),
        type: 'Conteúdo',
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
        const canvas = document.createElement('canvas')
        canvas.width = EXPORT_WIDTH
        canvas.height = EXPORT_HEIGHT
        drawSlide(canvas, { slide: slides[index], index, total: slides.length, client })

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
                <span className="slide-thumb-number">{String(index + 1).padStart(2, '0')}</span>
                <span className="slide-thumb-text">
                  <small>{item.type}</small>
                  <strong>{item.title || 'Sem título'}</strong>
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
              className="slide-preview"
              style={{ background, color: previewText }}
            >
              <div className="preview-accent-bar" style={{ background: accent }} />
              <div className="preview-inner">
                {slide.kicker?.trim() && (
                  <span className="preview-kicker" style={{ borderColor: accent, color: accent }}>
                    {slide.kicker}
                  </span>
                )}
                <h2 className={`preview-title ${slide.type === 'Capa' ? 'is-cover' : ''}`}>
                  {slide.title || 'Sem título'}
                </h2>
                <div className="preview-rule" style={{ background: accent }} />
                {slide.body?.trim() && (
                  <p className="preview-body" style={{ color: previewMuted }}>
                    {slide.body}
                  </p>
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
                      luminance(background) > 0.35 ? 'rgba(10,10,10,0.18)' : 'rgba(242,240,235,0.18)',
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
    </div>
  )
}

export default Editor
