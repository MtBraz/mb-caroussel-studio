import { useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import './Identity.css'
import SlidePreview from './SlidePreview'
import { riseItem, staggerContainer, useFeedback } from './anim'
import {
  FONT_OPTIONS,
  applyIdentityDraft,
  compressLogoFile,
  fontStack,
  identityDraft,
  isHexColor,
  normalizeHex,
} from './identity'

/* Identidade visual por cliente (v13): cores de destaque/fundo/texto,
   fontes de título e texto, logo comprimida, nome e @ — com prévia ao
   vivo de capa + conteúdo. Salvar grava no cadastro do cliente (campos
   antigos + novos opcionais) e o editor/exportação passam a respeitar. */

const PREVIEW_SLIDES = [
  {
    id: 'identity-cover',
    type: 'Capa',
    kicker: 'BRANDING + IA',
    title: 'Título que para o *scroll*',
    body: 'A capa nasce com a cara da marca: cor, fonte e logo no lugar.',
    layout: 'padrao',
  },
  {
    id: 'identity-content',
    type: 'Conteúdo',
    kicker: '01 — O PONTO',
    title: 'Um ponto por *slide*',
    body: 'O texto de apoio usa a fonte de texto e a cor que você escolher aqui.',
    layout: 'padrao',
  },
]

function ColorField({ label, hint, value, onChange }) {
  const safe = normalizeHex(value, '#0A0A0A')
  return (
    <label className="identity-field">
      {label}
      <span className="identity-color-row">
        <input
          type="color"
          value={safe}
          onChange={event => onChange(event.target.value.toUpperCase())}
          aria-label={`${label} (seletor de cor)`}
        />
        <input
          value={value}
          onChange={event => onChange(event.target.value.toUpperCase())}
          placeholder="#D8FF3E"
          aria-label={`${label} (hexadecimal)`}
          spellCheck={false}
        />
      </span>
      {hint && <small>{hint}</small>}
    </label>
  )
}

function Identity({ clients, initialClientId, onChangeClients, onGoClients }) {
  const { toast } = useFeedback()
  const [selectedId, setSelectedId] = useState(initialClientId || clients[0]?.id || '')
  const client = clients.find(item => item.id === selectedId) || clients[0] || null
  const [draft, setDraft] = useState(() => (client ? identityDraft(client) : null))
  const [draftClientId, setDraftClientId] = useState(client?.id || '')
  const [logoBusy, setLogoBusy] = useState(false)
  const [error, setError] = useState('')
  const logoInputRef = useRef(null)

  // Trocar de cliente (seletor ou atalho do card) recarrega o rascunho.
  if (client && client.id !== draftClientId) {
    setDraftClientId(client.id)
    setDraft(identityDraft(client))
    setError('')
  }

  const dirty = useMemo(() => {
    if (!client || !draft) return false
    return JSON.stringify(draft) !== JSON.stringify(identityDraft(client))
  }, [client, draft])

  if (!client || !draft) {
    return (
      <motion.div className="identity-page" variants={staggerContainer} initial="hidden" animate="show">
        <motion.div className="identity-heading" variants={riseItem}>
          <div>
            <div className="eyebrow">CRIAÇÃO · IDENTIDADE</div>
            <h1>Identidade visual.</h1>
            <p>Cadastre um cliente primeiro — a identidade dele (cores, fontes e logo) é editada aqui e aplicada em todo carrossel.</p>
          </div>
        </motion.div>
        <motion.div className="identity-empty" variants={riseItem}>
          <h3>Nenhum cliente ainda.</h3>
          <p>O cadastro leva um minuto e o editor já nasce com a cara da marca.</p>
          <button type="button" className="primary-button" onClick={onGoClients}>
            Cadastrar em Clientes ↗
          </button>
        </motion.div>
      </motion.div>
    )
  }

  const previewIdentity = {
    accent: normalizeHex(draft.accent, '#D8FF3E'),
    background: normalizeHex(draft.background, '#0A0A0A'),
    text: isHexColor(draft.textColor) ? draft.textColor.toUpperCase() : null,
    titleFont: draft.titleFont,
    bodyFont: draft.bodyFont,
    logo: draft.logo,
  }
  const previewClient = { name: draft.name || client.name, instagram: draft.instagram }

  function update(field, value) {
    setDraft(previous => ({ ...previous, [field]: value }))
  }

  async function handleLogo(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')
    setLogoBusy(true)
    try {
      const dataUrl = await compressLogoFile(file)
      update('logo', dataUrl)
      toast('Logo comprimida e pronta — confere na prévia e salva.')
    } catch (logoError) {
      setError(logoError.message || 'Não consegui processar essa logo. Tenta outra.')
    } finally {
      setLogoBusy(false)
    }
  }

  function save(event) {
    event.preventDefault()
    if (!draft.name.trim()) {
      setError('O nome da marca não pode ficar vazio.')
      return
    }
    if (!isHexColor(draft.accent) || !isHexColor(draft.background)) {
      setError('Confere as cores: destaque e fundo precisam estar em hexadecimal, tipo #D8FF3E.')
      return
    }
    if (draft.textColor && !isHexColor(draft.textColor)) {
      setError('A cor de texto precisa estar em hexadecimal — ou marca "Automática".')
      return
    }
    setError('')
    onChangeClients(
      clients.map(item => (item.id === client.id ? applyIdentityDraft(item, draft) : item)),
    )
    toast(`Identidade de ${draft.name.trim()} salva — o editor e a exportação já usam ela.`)
  }

  function discard() {
    setDraft(identityDraft(client))
    setError('')
  }

  return (
    <motion.div className="identity-page" variants={staggerContainer} initial="hidden" animate="show">
      <motion.div className="identity-heading" variants={riseItem}>
        <div>
          <div className="eyebrow">CRIAÇÃO · IDENTIDADE</div>
          <h1>Identidade visual.</h1>
          <p>
            Cores, fontes e logo por cliente, com prévia ao vivo. Salvar grava no cadastro e vale
            pro editor e pra exportação em PNG.
          </p>
        </div>
        <label className="identity-client-select">
          Cliente
          <select value={client.id} onChange={event => setSelectedId(event.target.value)}>
            {clients.map(item => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      </motion.div>

      <div className="identity-layout">
        <motion.form className="identity-form" onSubmit={save} variants={riseItem}>
          <div className="identity-section-title">01 — MARCA</div>
          <div className="identity-logo-row">
            <div className="identity-logo-preview" style={{ background: previewIdentity.background }}>
              {draft.logo ? <img src={draft.logo} alt={`Logo de ${draft.name || client.name}`} /> : <span>LOGO</span>}
            </div>
            <div className="identity-logo-actions">
              <button
                type="button"
                className="ghost-button"
                disabled={logoBusy}
                onClick={() => logoInputRef.current?.click()}
              >
                {logoBusy ? 'Comprimindo…' : draft.logo ? 'Trocar logo' : 'Enviar logo'}
              </button>
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={handleLogo}
                aria-label="Enviar logo do cliente"
              />
              {draft.logo && (
                <button type="button" className="ghost-button danger" onClick={() => update('logo', '')}>
                  Remover
                </button>
              )}
              <small>PNG, JPG, WebP ou SVG · comprimida automaticamente (máx. 512px)</small>
            </div>
          </div>

          <div className="identity-grid">
            <label className="identity-field">
              Nome da marca *
              <input value={draft.name} onChange={event => update('name', event.target.value)} required />
            </label>
            <label className="identity-field">
              Instagram (@)
              <input
                value={draft.instagram}
                onChange={event => update('instagram', event.target.value)}
                placeholder="@nomedamarca"
              />
            </label>
          </div>

          <div className="identity-section-title">02 — CORES</div>
          <div className="identity-grid">
            <ColorField
              label="Cor de destaque"
              hint="Grifo do título, kicker, barra e progresso."
              value={draft.accent}
              onChange={value => update('accent', value)}
            />
            <ColorField
              label="Cor de fundo"
              hint="Fundo de todos os slides do cliente."
              value={draft.background}
              onChange={value => update('background', value)}
            />
            <div className="identity-field">
              <span>Cor de texto</span>
              <label className="identity-auto-row">
                <input
                  type="checkbox"
                  checked={!draft.textColor}
                  onChange={event =>
                    update('textColor', event.target.checked ? '' : '#F2F0EB')
                  }
                />
                Automática (contraste com o fundo)
              </label>
              {draft.textColor && (
                <span className="identity-color-row">
                  <input
                    type="color"
                    value={normalizeHex(draft.textColor, '#F2F0EB')}
                    onChange={event => update('textColor', event.target.value.toUpperCase())}
                    aria-label="Cor de texto (seletor de cor)"
                  />
                  <input
                    value={draft.textColor}
                    onChange={event => update('textColor', event.target.value.toUpperCase())}
                    placeholder="#F2F0EB"
                    aria-label="Cor de texto (hexadecimal)"
                    spellCheck={false}
                  />
                </span>
              )}
              <small>Manual vale pro título e assinatura; o apoio sai dela com transparência.</small>
            </div>
          </div>

          <div className="identity-section-title">03 — TIPOGRAFIA</div>
          <div className="identity-grid">
            <label className="identity-field">
              Fonte de título
              <select
                value={draft.titleFont}
                onChange={event => update('titleFont', event.target.value)}
                style={{ fontFamily: fontStack(draft.titleFont) }}
              >
                {FONT_OPTIONS.map(font => (
                  <option key={font} value={font} style={{ fontFamily: fontStack(font) }}>
                    {font}
                  </option>
                ))}
              </select>
            </label>
            <label className="identity-field">
              Fonte de texto
              <select
                value={draft.bodyFont}
                onChange={event => update('bodyFont', event.target.value)}
                style={{ fontFamily: fontStack(draft.bodyFont) }}
              >
                {FONT_OPTIONS.map(font => (
                  <option key={font} value={font} style={{ fontFamily: fontStack(font) }}>
                    {font}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {error && (
            <div className="identity-error" role="alert">
              {error}
            </div>
          )}

          <div className="identity-actions">
            <span className="identity-dirty" role="status">
              {dirty ? 'Alterações não salvas — a prévia já mostra como fica.' : 'Tudo salvo.'}
            </span>
            <button type="button" className="ghost-button" onClick={discard} disabled={!dirty}>
              Descartar
            </button>
            <button type="submit" className="primary-button" disabled={!dirty}>
              Salvar identidade
            </button>
          </div>
        </motion.form>

        <motion.aside className="identity-preview" variants={riseItem} aria-label="Prévia ao vivo da identidade">
          <div className="identity-preview-title">
            PRÉVIA AO VIVO <span>{dirty ? 'RASCUNHO' : 'SALVA'}</span>
          </div>
          <div className="identity-preview-slides">
            {PREVIEW_SLIDES.map((slide, index) => (
              <SlidePreview
                key={slide.id}
                slide={slide}
                client={previewClient}
                identity={previewIdentity}
                index={index}
                total={PREVIEW_SLIDES.length}
              />
            ))}
          </div>
          <div className="identity-swatches">
            {[
              { label: 'Destaque', value: previewIdentity.accent },
              { label: 'Fundo', value: previewIdentity.background },
              { label: 'Texto', value: previewIdentity.text || 'Automática' },
            ].map(swatch => (
              <span key={swatch.label} className="identity-swatch">
                <i style={{ background: isHexColor(swatch.value) ? swatch.value : 'transparent' }} />
                {swatch.label} · {swatch.value}
              </span>
            ))}
            <span className="identity-swatch">
              {draft.titleFont} + {draft.bodyFont}
            </span>
          </div>
          <p className="identity-preview-note">
            Capa e conteúdo de exemplo. Nos carrosséis reais, a mesma identidade vale pra todos os
            slides e pro PNG exportado.
          </p>
        </motion.aside>
      </div>
    </motion.div>
  )
}

export default Identity
