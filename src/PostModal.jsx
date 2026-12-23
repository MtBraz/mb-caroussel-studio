import { useRef, useState } from 'react'
import { motion } from 'motion/react'
import './Calendar.css'
import './PostModal.css'
import { CHECKLIST_SUGGESTIONS, POST_FORMATS, POST_STATUSES, postChecklist } from './posts'
import { PLACAR_FIELDS } from './central'
import { BibliotecaCapas, CapaRealImg } from './capaReal.jsx'
import { capaBanco20 } from './centralV30.js'

/* Capa do card: recorte central 4:3 + compressão JPEG com teto de
   tamanho, mesmo padrão da foto de perfil — a capa viaja no jsonb do
   post (nuvem + backup), então precisa ser leve. */
const COVER_MAX_CHARS = 120000

async function processCoverFile(file) {
  if (!file.type.startsWith('image/')) {
    throw new Error('Esse arquivo não é uma imagem. Escolhe uma foto JPG, PNG ou WebP.')
  }
  const objectUrl = URL.createObjectURL(file)
  try {
    const image = await new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('Não consegui ler essa imagem. Tenta outra.'))
      img.src = objectUrl
    })
    const naturalW = image.naturalWidth
    const naturalH = image.naturalHeight
    if (!naturalW || !naturalH) throw new Error('Não consegui ler essa imagem. Tenta outra.')
    // Recorte central na proporção 4:3 da capa do card.
    const targetRatio = 4 / 3
    let sourceW = naturalW
    let sourceH = naturalW / targetRatio
    if (sourceH > naturalH) {
      sourceH = naturalH
      sourceW = naturalH * targetRatio
    }
    const sourceX = (naturalW - sourceW) / 2
    const sourceY = (naturalH - sourceH) / 2
    for (const width of [640, 512, 400, 320]) {
      const height = Math.round(width / targetRatio)
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')
      context.fillStyle = '#0a0a0a'
      context.fillRect(0, 0, width, height)
      context.drawImage(image, sourceX, sourceY, sourceW, sourceH, 0, 0, width, height)
      for (const quality of [0.82, 0.7, 0.58, 0.45]) {
        const dataUrl = canvas.toDataURL('image/jpeg', quality)
        if (dataUrl.length <= COVER_MAX_CHARS) return dataUrl
      }
    }
    throw new Error('Essa imagem ficou pesada demais mesmo comprimida. Tenta uma menor.')
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

/* Modal de post compartilhado entre Calendário (v9) e Quadro de
   produção (v10): mesmos campos, checklist, capa e vínculo com o
   carrossel do editor. Quem chama decide o que salvar faz. */
/* Kit de postagem (v23): legenda, comentário fixado e roteiro do
   Direct moram no próprio post. Copiar com retorno visual no botão;
   fallback pra navegador sem clipboard API. */
const KIT_FIELDS = [
  {
    key: 'caption',
    label: 'Legenda',
    rows: 5,
    placeholder: 'Legenda pronta pra colar no Instagram, com CTA e hashtags…',
  },
  {
    key: 'pinnedComment',
    label: 'Comentário fixado',
    rows: 2,
    placeholder: 'Comentário pra publicar e fixar logo depois do post…',
  },
  {
    key: 'directScript',
    label: 'Roteiro do Direct',
    rows: 4,
    placeholder: 'Frases pra responder quem comentar a palavra-chave: entrega, pergunta, ponte…',
  },
]

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    let ok
    try {
      ok = document.execCommand('copy')
    } catch {
      ok = false
    }
    area.remove()
    return ok
  }
}

function PostModal({ form, setForm, clients, projects, onSave, onDelete, onClose, onOpenCarousel }) {
  const [newItem, setNewItem] = useState('')
  const [coverError, setCoverError] = useState('')
  const [processingCover, setProcessingCover] = useState(false)
  const [copiedKey, setCopiedKey] = useState('')
  const coverInputRef = useRef(null)
  const checklist = postChecklist(form)
  const client = clients.find(item => item.id === form.clientId)
  const linkedProject = projects?.find(project => project.id === form.projectId)
  const doneCount = checklist.filter(item => item.done).length

  function setChecklist(next) {
    setForm({ ...form, checklist: next })
  }

  function addItem(text) {
    const clean = text.trim()
    if (!clean) return
    if (checklist.some(item => item.text.toLowerCase() === clean.toLowerCase())) return
    setChecklist([...checklist, { id: crypto.randomUUID(), text: clean, done: false }])
    setNewItem('')
  }

  async function handleCopyKit(field) {
    const text = String(form[field.key] || '').trim()
    if (!text) return
    if (await copyText(text)) {
      setCopiedKey(field.key)
      window.setTimeout(() => setCopiedKey(current => (current === field.key ? '' : current)), 1800)
    }
  }

  async function handleCoverChange(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setCoverError('')
    setProcessingCover(true)
    try {
      const cover = await processCoverFile(file)
      setForm(current => ({ ...current, cover }))
    } catch (error) {
      setCoverError(error.message)
    } finally {
      setProcessingCover(false)
    }
  }

  return (
    <motion.div
      className="cal-modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.form
        className="cal-modal post-modal"
        initial={{ opacity: 0, y: 24, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.99 }}
        transition={{ type: 'spring', stiffness: 340, damping: 30 }}
        onClick={event => event.stopPropagation()}
        onSubmit={onSave}
      >
        {/* v23: cabeçalho e rodapé fixos, só o corpo rola — nada
            desliza pra baixo da barra de status nem some atrás do
            teclado (vídeo 18/12). */}
        <div className="post-modal-head">
          <div>
            <div className="eyebrow">{form.id ? 'EDITAR POST' : 'NOVO POST'}</div>
            <h2>{form.id ? 'Editar post.' : 'Agendar post.'}</h2>
          </div>
          <button type="button" className="post-modal-close" aria-label="Fechar" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="post-modal-body">
        <label className="cal-field">
          <span>Título</span>
          <input
            autoFocus={typeof window !== 'undefined' && window.innerWidth > 820}
            required
            value={form.title}
            onChange={event => setForm({ ...form, title: event.target.value })}
            placeholder="Ex.: 6 sinais de post no piloto automático"
          />
        </label>

        <div className="cal-field-row">
          <label className="cal-field">
            <span>Cliente</span>
            <select
              value={form.clientId || ''}
              onChange={event => setForm({ ...form, clientId: event.target.value })}
            >
              <option value="">Sem cliente</option>
              {clients.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="cal-field">
            <span>Formato</span>
            <select
              value={form.format}
              onChange={event => setForm({ ...form, format: event.target.value })}
            >
              {POST_FORMATS.map(format => (
                <option key={format} value={format}>
                  {format}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="cal-field-row">
          <label className="cal-field">
            <span>Data</span>
            <input
              type="date"
              required
              value={form.date}
              onChange={event => setForm({ ...form, date: event.target.value })}
            />
          </label>
          <label className="cal-field">
            <span>Hora</span>
            <input
              type="time"
              value={form.time || ''}
              onChange={event => setForm({ ...form, time: event.target.value })}
            />
          </label>
          <label className="cal-field">
            <span>Status</span>
            <select
              value={form.status}
              onChange={event => setForm({ ...form, status: event.target.value })}
            >
              {POST_STATUSES.map(status => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="cal-field">
          <span>Palavra-chave CTA</span>
          <input
            value={form.cta || ''}
            onChange={event => setForm({ ...form, cta: event.target.value })}
            placeholder="Ex.: SINAIS"
          />
        </label>

        <label className="cal-field">
          <span>Observação</span>
          <textarea
            rows={4}
            value={form.notes || ''}
            onChange={event => setForm({ ...form, notes: event.target.value })}
            placeholder="Gancho, referência, material do direct…"
          />
        </label>

        <div className="post-kit">
          <div className="post-kit-head">
            <span>Kit de postagem</span>
            <small>cola aqui uma vez, copia na hora de postar</small>
          </div>
          {KIT_FIELDS.map(field => {
            const value = form[field.key] || ''
            return (
              <div className="cal-field" key={field.key}>
                <span className="post-kit-label">
                  {field.label}
                  {field.key === 'caption' && value.length > 0 ? ` · ${value.length}/2200` : ''}
                  <button
                    type="button"
                    className="post-kit-copy"
                    disabled={!value.trim()}
                    onClick={() => handleCopyKit(field)}
                  >
                    {copiedKey === field.key ? 'Copiado ✓' : 'Copiar'}
                  </button>
                </span>
                <textarea
                  rows={field.rows}
                  value={value}
                  onChange={event => setForm({ ...form, [field.key]: event.target.value })}
                  placeholder={field.placeholder}
                  aria-label={field.label}
                />
              </div>
            )
          })}
        </div>

        <div className="post-kit post-placar">
          <div className="post-kit-head">
            <span>Placar de 30 segundos</span>
            <small>depois de postar, digita o que o Instagram mostrou — alimenta a central</small>
          </div>
          <div className="post-placar-grid">
            {PLACAR_FIELDS.map(field => (
              <label className="cal-field" key={field.key}>
                <span>{field.label}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={form.placar?.[field.key] ?? ''}
                  onChange={event => {
                    const raw = event.target.value
                    setForm({
                      ...form,
                      placar: {
                        ...(form.placar || {}),
                        [field.key]: raw === '' ? null : Math.max(0, Number(raw) || 0),
                        updatedAt: new Date().toISOString(),
                      },
                    })
                  }}
                  placeholder="—"
                  aria-label={field.label}
                />
              </label>
            ))}
          </div>
          <small className="post-placar-note">
            {form.status === 'Postado'
              ? 'Com placar preenchido, a central sugere a parte 2, a resposta ou o passo a passo.'
              : 'Pode preencher depois: marca o post como Postado e volta aqui com os números.'}
          </small>
        </div>

        <div className="cal-field">
          <span>
            Checklist de produção
            {checklist.length > 0 ? ` · ${doneCount}/${checklist.length}` : ''}
          </span>
          {checklist.length > 0 && (
            <div className="post-checklist-bar" aria-hidden="true">
              <span style={{ width: `${(doneCount / checklist.length) * 100}%` }} />
            </div>
          )}
          <div className="post-checklist">
            {checklist.map(item => (
              <div key={item.id} className={`post-check-item ${item.done ? 'done' : ''}`}>
                <label>
                  <input
                    type="checkbox"
                    checked={Boolean(item.done)}
                    onChange={() =>
                      setChecklist(
                        checklist.map(entry =>
                          entry.id === item.id ? { ...entry, done: !entry.done } : entry,
                        ),
                      )
                    }
                  />
                  <span>{item.text}</span>
                </label>
                <button
                  type="button"
                  aria-label={`Remover "${item.text}" do checklist`}
                  onClick={() => setChecklist(checklist.filter(entry => entry.id !== item.id))}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <div className="post-check-add">
            <input
              value={newItem}
              onChange={event => setNewItem(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  addItem(newItem)
                }
              }}
              placeholder="Novo item do checklist…"
              aria-label="Novo item do checklist"
            />
            <button type="button" className="ghost-button" onClick={() => addItem(newItem)}>
              Adicionar
            </button>
          </div>
          <div className="post-check-suggestions">
            {CHECKLIST_SUGGESTIONS.filter(
              suggestion =>
                !checklist.some(item => item.text.toLowerCase() === suggestion.toLowerCase()),
            ).map(suggestion => (
              <button key={suggestion} type="button" onClick={() => addItem(suggestion)}>
                + {suggestion}
              </button>
            ))}
          </div>
        </div>

        <div className="cal-field">
          <span>Capa do card</span>
          <div
            className={`post-cover-preview${form.cover || capaBanco20(form.coverId) ? '' : ' auto'}`}
            style={
              form.cover || capaBanco20(form.coverId)
                ? undefined
                : { '--cover-accent': client?.primaryColor || '#D8FF3E' }
            }
          >
            {form.cover ? (
              <img src={form.cover} alt="Capa do post" />
            ) : capaBanco20(form.coverId) ? (
              <CapaRealImg coverId={form.coverId} alt={`Capa real do banco de 20: ${capaBanco20(form.coverId).dominantWord}`} />
            ) : (
              /* Capa gerada com hierarquia MB (v23): título do post
                 em Syne, meta em mono e a diagonal da identidade —
                 nada de blocão vazio. */
              <div className="post-cover-auto">
                <span className="post-cover-auto-meta">
                  {form.format}
                  {form.cta ? ` · CTA ${form.cta}` : ''}
                </span>
                <strong>{form.title.trim() || 'Título do post'}</strong>
                <span className="post-cover-auto-client">
                  {client ? client.name : 'Sem cliente'}
                  {form.date ? ` · ${form.date.split('-').reverse().join('/')}` : ''}
                  {form.time ? ` · ${form.time}` : ''}
                </span>
              </div>
            )}
          </div>
          <div className="post-cover-actions">
            <button
              type="button"
              className="ghost-button"
              disabled={processingCover}
              onClick={() => coverInputRef.current?.click()}
            >
              {processingCover ? 'Comprimindo…' : form.cover ? 'Trocar capa' : 'Enviar capa'}
            </button>
            {(form.cover || capaBanco20(form.coverId)) && (
              <button
                type="button"
                className="ghost-button"
                onClick={() => setForm({ ...form, cover: null, coverId: '' })}
              >
                Remover capa
              </button>
            )}
            <div className="central-field">
              <span>Ou escolhe uma capa real do banco de 20</span>
              <BibliotecaCapas
                value={form.coverId || ''}
                permitirLimpar
                compacta
                onChange={coverId => setForm({ ...form, coverId, cover: coverId ? null : form.cover })}
              />
            </div>
            <input
              ref={coverInputRef}
              type="file"
              accept="image/*"
              hidden
              aria-label="Enviar imagem de capa do post"
              onChange={handleCoverChange}
            />
          </div>
          {coverError && (
            <p className="post-cover-error" role="alert">
              {coverError}
            </p>
          )}
        </div>

        {form.id && onOpenCarousel && (
          <button
            type="button"
            className="ghost-button post-open-carousel"
            onClick={onOpenCarousel}
          >
            {linkedProject
              ? `Abrir carrossel vinculado: ${linkedProject.title || 'Sem título'} ↗`
              : 'Criar carrossel no editor e vincular ↗'}
          </button>
        )}
        </div>

        <div className="cal-modal-actions post-modal-actions">
          {form.id && (
            <button type="button" className="ghost-button danger" onClick={onDelete}>
              Excluir
            </button>
          )}
          <span className="cal-modal-spacer" />
          <button type="button" className="ghost-button" onClick={onClose}>
            Cancelar
          </button>
          <motion.button type="submit" className="primary-button" whileTap={{ scale: 0.98 }}>
            {form.id ? 'Salvar post' : 'Agendar post'}
          </motion.button>
        </div>
      </motion.form>
    </motion.div>
  )
}

export default PostModal
