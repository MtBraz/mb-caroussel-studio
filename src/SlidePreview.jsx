import './SlidePreview.css'
import { fontStack, resolveIdentity } from './identity'
import { cinemaOf, papelItems, papelOf } from './cinema'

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
  const cinema = cinemaOf(slide)
  const papel = papelOf(slide)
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
      {layout !== 'cinema' && image && slide.imageMode === 'background' && (
        <>
          <img className="mini-slide-bg" src={image} alt="" />
          <span className="mini-slide-shade" />
        </>
      )}
      {layout === 'papel' ? (
        <div className={`mini-papel ${papel.grid ? 'has-grid' : ''}`}>
          <div className="mini-papel-top">
            {papel.pagePill ? <span className="mini-papel-pill">{String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}</span> : <span />}
            <span>{client?.instagram?.trim() || ''}</span>
          </div>
          {slide?.kicker?.trim() && <div className="mini-papel-eyebrow">{slide.kicker}</div>}
          <div className="mini-papel-title">{renderTitle(slide?.title, accent)}</div>
          <div className={`mini-papel-list ${papel.variant === 'chat' ? 'is-chat' : ''}`}>
            {papelItems(papel.items).slice(0, 6).map((item, i) => {
              if (papel.variant === 'ranking') return (
                <div key={i} className="mini-papel-row" style={i === 0 ? { background: accent } : undefined}>
                  <strong>{String(i + 1).padStart(2, '0')}</strong><span>{item.label}</span>{item.value && <b>{item.value}</b>}
                </div>)
              if (papel.variant === 'etapas') return (
                <div key={i} className={`mini-papel-row ${item.checked ? 'is-done' : ''}`}>
                  <span className="mini-papel-dot" style={item.checked ? { background: accent } : undefined}>{item.checked ? '✓' : i + 1}</span><span>{item.label}</span>
                </div>)
              if (papel.variant === 'timeline') return (
                <div key={i} className="mini-papel-time">
                  <span>{item.value ? item.label : ''}</span><i style={{ background: accent }} /><span>{item.value || item.label}</span>
                </div>)
              return (
                <div key={i} className={`mini-papel-bubble ${['eu', 'voce', 'você'].includes(item.who) ? 'mine' : ''}`} style={['eu', 'voce', 'você'].includes(item.who) ? { background: accent } : undefined}>{item.text}</div>)
            })}
          </div>
          {cinema.charImage && <img className="mini-papel-object" src={cinema.charImage} alt="" style={{ width: `${cinema.charScale}%`, left: `${cinema.charX}%`, bottom: `${cinema.charY}%` }} />}
        </div>
      ) : layout === 'editorial' ? (
        <div className="mini-editorial">
          <div className="mini-editorial-top">
            <span>{signature} // {(client?.niche || 'conteúdo').toLowerCase()}</span>
            <span style={{ color: accent }}>✳</span>
          </div>
          {slide?.kicker?.trim() && <span className="mini-editorial-pill" style={{ background: accent }}>{slide.kicker}</span>}
          <div className="mini-editorial-title">{renderTitle(slide?.title?.toLowerCase(), accent)}</div>
          {slide?.body?.trim() && <p className="mini-editorial-body">{slide.body}</p>}
          <div className="mini-editorial-proof">
            {slide?.image ? <img src={slide.image} alt="" /> : <span>PRINT DE PROVA AQUI</span>}
          </div>
          <div className="mini-editorial-footer"><strong>{signature}</strong><span>{String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}</span></div>
        </div>
      ) : layout === 'cinema' ? (
        <div className="mini-cinema">
          {image && (
            <img
              className="mini-cinema-bg"
              src={image}
              alt=""
              style={{ objectPosition: `${cinema.bgX}% ${slide.imageFocalY ?? 50}%`, transform: `scale(${cinema.bgZoom / 100})` }}
            />
          )}
          <span className="mini-slide-shade" />
          {cinema.glow > 0 && (
            <span
              className="mini-cinema-glow"
              style={{ left: `${cinema.charX}%`, background: `radial-gradient(circle, ${accent}66 0%, transparent 68%)`, opacity: cinema.glow / 100 }}
            />
          )}
          <div
            className={`mini-cinema-title is-${cinema.titleStyle}`}
            style={{ top: `${cinema.titleY}%`, fontSize: `${15.5 * (cinema.titleSize / 100)}cqw`, textAlign: cinema.titleAlign, '--mini-accent': accent }}
          >
            {renderTitle(slide?.title, accent)}
          </div>
          {cinema.charImage && (
            <img
              className="mini-cinema-char"
              src={cinema.charImage}
              alt=""
              style={{ width: `${cinema.charScale}%`, left: `${cinema.charX}%`, bottom: `${cinema.charY}%` }}
            />
          )}
          {cinema.scriptWord.trim() && (
            <div className="mini-cinema-script" style={{ top: `${cinema.scriptY}%`, fontSize: `${14 * (cinema.scriptSize / 100)}cqw`, color: accent }}>
              {cinema.scriptWord}
            </div>
          )}
          <div className="mini-cinema-bottom">
            {cinema.subtitle.trim() && <div className="mini-cinema-subtitle">{cinema.subtitle}</div>}
            {slide?.body?.trim() && <p>{slide.body}</p>}
          </div>
          {cinema.vignette > 0 && (
            <span className="mini-cinema-vignette" style={{ background: `radial-gradient(ellipse at center, transparent 42%, rgba(0,0,0,${((cinema.vignette / 100) * 0.82).toFixed(3)}) 100%)` }} />
          )}
          {cinema.frame && (
            <div className="mini-cinema-frame">
              <span>{signature}</span>
              <span>{String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}</span>
            </div>
          )}
          {cinema.swipe && index < total - 1 && <div className="mini-cinema-swipe">arrasta pro lado →</div>}
          <span className="mini-cinema-progress"><i style={{ background: accent, width: `${((index + 1) / Math.max(total, 1)) * 100}%` }} /></span>
        </div>
      ) : (
        <>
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
        </>
      )}
    </div>
  )
}

export default SlidePreview
