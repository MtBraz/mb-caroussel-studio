import './SlidePreview.css'
import { fontStack, resolveIdentity } from './identity'

/* Miniatura fiel de slide (v13): usada na Biblioteca de templates e na
   prévia ao vivo da Identidade visual. Desenha com a identidade resolvida
   (cores, fontes, logo) e escala por container queries (cqw), então a
   mesma peça serve de miniatura e de prévia grande. */

function luminance(hex) {
  const clean = String(hex || '').replace('#', '')
  const value = Number.parseInt(clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean, 16)
  if (Number.isNaN(value)) return 0
  const channel = v => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel((value >> 16) & 255) + 0.7152 * channel((value >> 8) & 255) + 0.0722 * channel(value & 255)
}

function renderTitle(text, accent) {
  const tokens = []
  const pattern = /\*([^*]+)\*/g
  let lastIndex = 0
  let match = pattern.exec(String(text || ''))
  const push = (chunk, highlight) => {
    for (const word of chunk.replace(/\*/g, '').split(/\s+/).filter(Boolean)) {
      tokens.push({ word, highlight })
    }
  }
  while (match) {
    push(String(text).slice(lastIndex, match.index), false)
    push(match[1], true)
    lastIndex = match.index + match[0].length
    match = pattern.exec(String(text))
  }
  push(String(text || '').slice(lastIndex), false)
  if (tokens.length === 0) return 'Sem título'
  return tokens.map((token, index) => (
    <span key={index}>
      {index > 0 ? ' ' : ''}
      {token.highlight ? <span style={{ color: accent }}>{token.word}</span> : token.word}
    </span>
  ))
}

function itemLines(text) {
  return String(text || '')
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => ({
      checked: /^\[(x|X)\]\s*/.test(line),
      label: line.replace(/^\[(x|X| )\]\s*/, '').replace(/^[-•✕✗×✓✔]\s*/, '').trim(),
    }))
    .filter(item => item.label)
}

function SlidePreview({ slide, client, identity, index = 0, total = 1, className = '' }) {
  const resolved = identity || resolveIdentity(client)
  const { accent, background } = resolved
  const text = resolved.text || (luminance(background) > 0.35 ? '#0A0A0A' : '#F2F0EB')
  const muted = `color-mix(in srgb, ${text} 66%, transparent)`
  const layout = slide?.layout || 'padrao'
  const signature = client?.instagram?.trim() || client?.name || 'MB Design'
  const image = slide?.image && slide?.imageMode && slide.imageMode !== 'none' ? slide.image : ''

  return (
    <div
      className={`mini-slide ${className}`}
      style={{
        background,
        color: text,
        fontFamily: fontStack(resolved.bodyFont),
        '--mini-accent': accent,
        '--mini-muted': muted,
      }}
      aria-hidden="true"
    >
      {image && slide.imageMode === 'background' && (
        <>
          <img className="mini-slide-bg" src={image} alt="" />
          <span className="mini-slide-shade" />
        </>
      )}
      <span className="mini-slide-bar" style={{ background: accent }} />
      <div className="mini-slide-inner">
        {slide?.kicker?.trim() && (
          <span className="mini-slide-kicker" style={{ borderColor: accent, color: accent }}>
            {slide.kicker}
          </span>
        )}
        {layout === 'passo' && (
          <div className="mini-slide-step" style={{ color: accent, fontFamily: fontStack(resolved.titleFont) }}>
            {String(slide.stepNumber || index + 1).padStart(2, '0')}
          </div>
        )}
        <div
          className={`mini-slide-title ${slide?.type === 'Capa' ? 'is-cover' : ''}`}
          style={{ fontFamily: fontStack(resolved.titleFont) }}
        >
          {renderTitle(slide?.title, accent)}
        </div>
        <span className="mini-slide-rule" style={{ background: accent }} />
        {slide?.body?.trim() && (
          <p className="mini-slide-body" style={{ color: muted }}>
            {slide.body}
          </p>
        )}
        {layout === 'comparacao' && (
          <div className="mini-slide-compare">
            {[
              { label: slide.compareLeftLabel || 'ANTES', symbol: '✕', items: itemLines(slide.compareLeftItems), good: false },
              { label: slide.compareRightLabel || 'DEPOIS', symbol: '✓', items: itemLines(slide.compareRightItems), good: true },
            ].map(side => (
              <div key={side.symbol} className={`mini-slide-panel ${side.good ? 'is-good' : 'is-bad'}`}>
                <strong>{side.symbol} {side.label}</strong>
                {side.items.slice(0, 4).map((item, itemIndex) => (
                  <span key={itemIndex}>{side.symbol} {item.label}</span>
                ))}
              </div>
            ))}
          </div>
        )}
        {layout === 'checklist' && (
          <div className="mini-slide-checklist">
            {itemLines(slide.checklistItems).slice(0, 5).map((item, itemIndex) => (
              <span key={itemIndex}>
                <i className={item.checked ? 'checked' : ''}>{item.checked ? '✓' : ''}</i>
                {item.label}
              </span>
            ))}
          </div>
        )}
        {layout === 'card' && (
          <div className="mini-slide-card">
            <em style={{ background: accent }}>{slide.cardLabel || 'COPIA E COLA'}</em>
            <p>{slide.cardText}</p>
          </div>
        )}
        {image && slide.imageMode === 'panel' && (
          <span className="mini-slide-panel-image" style={{ borderColor: accent }}>
            <img src={image} alt="" />
          </span>
        )}
        <div className="mini-slide-footer">
          <span className="mini-slide-signature">
            {resolved.logo && <img src={resolved.logo} alt="" />}
            <span>
              <strong>{signature}</strong>
              {client?.name && client?.instagram?.trim() && <small style={{ color: muted }}>{client.name}</small>}
            </span>
          </span>
          <span className="mini-slide-counter" style={{ color: muted }}>
            {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
          </span>
        </div>
        <span className="mini-slide-progress">
          <i style={{ background: accent, width: `${((index + 1) / Math.max(total, 1)) * 100}%` }} />
        </span>
      </div>
    </div>
  )
}

export default SlidePreview
