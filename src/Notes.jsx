import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import './Notes.css'
import { riseItem, staggerContainer, useFeedback } from './anim'
import { NOTE_TYPES, briefingTemplate, emptyNoteForm, parseTags, sortNotes } from './notes'

/* Markdown leve e seguro: negrito, itálico, código, listas, títulos e
   links clicáveis. Nada de HTML cru — tudo vira elemento React, e link
   só aceita http/https. */
function renderInline(text, keyPrefix) {
  const parts = []
  const pattern =
    /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s)]+)/g
  let last = 0
  let match
  let index = 0
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index))
    const token = match[0]
    const key = `${keyPrefix}-${index++}`
    if (token.startsWith('**')) {
      parts.push(<strong key={key}>{token.slice(2, -2)}</strong>)
    } else if (token.startsWith('`')) {
      parts.push(<code key={key}>{token.slice(1, -1)}</code>)
    } else if (token.startsWith('[')) {
      const label = token.slice(1, token.indexOf(']'))
      const url = token.slice(token.indexOf('(') + 1, -1)
      parts.push(
        <a key={key} href={url} target="_blank" rel="noreferrer">
          {label}
        </a>,
      )
    } else if (token.startsWith('http')) {
      parts.push(
        <a key={key} href={token} target="_blank" rel="noreferrer">
          {token}
        </a>,
      )
    } else {
      parts.push(<em key={key}>{token.slice(1, -1)}</em>)
    }
    last = match.index + token.length
  }
  if (last < text.length) parts.push(text.slice(last))
  return parts
}

export function NoteBody({ body }) {
  const lines = String(body || '').split('\n')
  const blocks = []
  let list = null
  function flushList() {
    if (list) {
      blocks.push(
        <ul key={`list-${blocks.length}`}>
          {list.map((item, i) => (
            <li key={i}>{renderInline(item, `li-${blocks.length}-${i}`)}</li>
          ))}
        </ul>,
      )
      list = null
    }
  }
  lines.forEach((line, i) => {
    const trimmed = line.trim()
    if (/^[-*]\s+/.test(trimmed)) {
      if (!list) list = []
      list.push(trimmed.replace(/^[-*]\s+/, ''))
      return
    }
    flushList()
    if (!trimmed) return
    if (/^#{1,3}\s+/.test(trimmed)) {
      blocks.push(<h4 key={i}>{renderInline(trimmed.replace(/^#{1,3}\s+/, ''), `h-${i}`)}</h4>)
    } else {
      blocks.push(<p key={i}>{renderInline(trimmed, `p-${i}`)}</p>)
    }
  })
  flushList()
  return <div className="note-body">{blocks}</div>
}

function formatNoteDate(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
}

/* Notas e briefings (v11): briefing por cliente, banco de ideias com
   captura rápida e "Virar post" ligando nota -> calendário/quadro. */
function Notes({ notes, clients, initialClientId = 'todos', onChangeNotes, onConvertToPost, onGoProduction, focusItem }) {
  const { toast } = useFeedback()
  const [form, setForm] = useState(null)
  const [tagsText, setTagsText] = useState('')
  const [preview, setPreview] = useState(false)
  const [search, setSearch] = useState('')
  const [clientFilter, setClientFilter] = useState(initialClientId)
  const [typeFilter, setTypeFilter] = useState('todos')
  const [quickIdea, setQuickIdea] = useState('')

  const clientById = useMemo(
    () => new Map(clients.map(client => [client.id, client])),
    [clients],
  )

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return sortNotes(
      notes.filter(note => {
        if (clientFilter !== 'todos' && (note.clientId || '') !== clientFilter) return false
        if (typeFilter !== 'todos' && note.type !== typeFilter) return false
        if (term) {
          const haystack = `${note.title || ''} ${note.body || ''} ${(note.tags || []).join(' ')}`.toLowerCase()
          if (!haystack.includes(term)) return false
        }
        return true
      }),
    )
  }, [notes, search, clientFilter, typeFilter])

  /* Agrupa por cliente quando não há filtro de cliente. */
  const groups = useMemo(() => {
    if (clientFilter !== 'todos') return [{ client: clientById.get(clientFilter) || null, items: visible }]
    const map = new Map()
    for (const note of visible) {
      const key = note.clientId || ''
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(note)
    }
    return [...map.entries()]
      .map(([clientId, items]) => ({ client: clientById.get(clientId) || null, items }))
      .sort((a, b) => {
        if (!a.client) return 1
        if (!b.client) return -1
        return a.client.name.localeCompare(b.client.name)
      })
  }, [visible, clientFilter, clientById])

  // Busca global: abre a nota achada já no editor.
  const [handledFocusNonce, setHandledFocusNonce] = useState(null)
  if (focusItem?.type === 'note' && focusItem.nonce !== handledFocusNonce) {
    setHandledFocusNonce(focusItem.nonce)
    const note = notes.find(item => item.id === focusItem.id)
    if (note) {
      setSearch('')
      setClientFilter('todos')
      setTypeFilter('todos')
      openEdit(note)
    }
  }

  function openForm(noteForm) {
    setForm(noteForm)
    setTagsText((noteForm.tags || []).join(', '))
    setPreview(false)
  }

  function openNew() {
    openForm(emptyNoteForm(clientFilter !== 'todos' ? clientFilter : ''))
  }

  function openBriefing() {
    const client = clientFilter !== 'todos' ? clientById.get(clientFilter) : null
    openForm(briefingTemplate(client || null))
  }

  function openEdit(note) {
    openForm({ ...emptyNoteForm(), ...note, tags: note.tags || [] })
  }

  function saveNote(event) {
    event.preventDefault()
    const title = form.title.trim()
    if (!title) return
    const now = new Date().toISOString()
    const saved = { ...form, title, tags: parseTags(tagsText), updatedAt: now }
    if (form.id) {
      onChangeNotes(notes.map(note => (note.id === form.id ? { ...note, ...saved } : note)))
      toast('Nota atualizada.')
    } else {
      onChangeNotes([...notes, { ...saved, id: crypto.randomUUID(), createdAt: now }])
      toast(saved.type === 'Briefing' ? 'Briefing salvo.' : 'Nota criada.')
    }
    setForm(null)
  }

  function deleteNote() {
    if (!form?.id) return
    if (!window.confirm(`Excluir a nota "${form.title}"? Essa ação não tem volta.`)) return
    onChangeNotes(notes.filter(note => note.id !== form.id))
    setForm(null)
    toast('Nota excluída.')
  }

  function togglePin(note) {
    onChangeNotes(
      notes.map(item =>
        item.id === note.id
          ? { ...item, pinned: !item.pinned, updatedAt: new Date().toISOString() }
          : item,
      ),
    )
  }

  /* Captura rápida: Enter cria a ideia e já limpa o campo pra próxima. */
  function captureIdea(event) {
    event.preventDefault()
    const title = quickIdea.trim()
    if (!title) return
    const now = new Date().toISOString()
    onChangeNotes([
      ...notes,
      {
        ...emptyNoteForm(clientFilter !== 'todos' ? clientFilter : '', 'Ideia'),
        id: crypto.randomUUID(),
        title,
        createdAt: now,
        updatedAt: now,
      },
    ])
    setQuickIdea('')
    toast('Ideia capturada no banco de ideias.')
  }

  function renderCard(note) {
    const client = clientById.get(note.clientId)
    return (
      <motion.article
        key={note.id}
        className={`note-card ${note.pinned ? 'pinned' : ''}`}
        variants={riseItem}
        style={{ '--note-color': client?.primaryColor || '#D8FF3E' }}
      >
        <div className="note-card-top">
          <span className="note-type">{note.type || 'Geral'}</span>
          <button
            type="button"
            className={`note-pin ${note.pinned ? 'active' : ''}`}
            aria-label={note.pinned ? 'Desafixar nota' : 'Fixar nota'}
            aria-pressed={Boolean(note.pinned)}
            onClick={() => togglePin(note)}
          >
            {note.pinned ? '★' : '☆'}
          </button>
        </div>
        <button type="button" className="note-card-main" onClick={() => openEdit(note)}>
          <h3>{note.title}</h3>
          {note.body && (
            <div className="note-card-preview">
              <NoteBody body={note.body} />
            </div>
          )}
        </button>
        {(note.tags || []).length > 0 && (
          <div className="note-tags">
            {note.tags.map(tag => (
              <button
                key={tag}
                type="button"
                className="note-tag"
                onClick={() => setSearch(tag)}
              >
                #{tag}
              </button>
            ))}
          </div>
        )}
        <div className="note-card-foot">
          <span className="note-meta">
            {client && (
              <>
                <span className="note-client-dot" aria-hidden="true" />
                {client.name} ·{' '}
              </>
            )}
            {formatNoteDate(note.updatedAt || note.createdAt)}
          </span>
          {note.postId ? (
            <button type="button" className="note-convert done" onClick={onGoProduction}>
              Post criado ✓ Ver no quadro ↗
            </button>
          ) : (
            <button
              type="button"
              className="note-convert"
              onClick={() => onConvertToPost(note)}
            >
              Virar post ↗
            </button>
          )}
        </div>
      </motion.article>
    )
  }

  return (
    <motion.div
      className="page-content notes-page"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      <motion.section className="welcome" variants={riseItem}>
        <div>
          <div className="eyebrow">CONTEÚDO · MEMÓRIA DO ESTÚDIO</div>
          <h1>Notas.</h1>
          <p>Briefing de cada cliente, banco de ideias e referências — tudo num lugar só, sincronizado na sua conta.</p>
        </div>
        <div className="notes-header-actions">
          <button type="button" className="ghost-button" onClick={openBriefing}>
            + Novo briefing
          </button>
          <motion.button className="primary-button" onClick={openNew} whileTap={{ scale: 0.98 }}>
            <span>+</span> Nova nota
          </motion.button>
        </div>
      </motion.section>

      <motion.form className="notes-quick" variants={riseItem} onSubmit={captureIdea}>
        <span className="notes-quick-icon" aria-hidden="true">✦</span>
        <input
          type="text"
          value={quickIdea}
          onChange={event => setQuickIdea(event.target.value)}
          placeholder="Captura rápida de ideia — escreve e aperta Enter"
          aria-label="Captura rápida de ideia"
        />
        <button type="submit" className="primary-button" disabled={!quickIdea.trim()}>
          Capturar
        </button>
      </motion.form>

      <motion.div className="notes-toolbar" variants={riseItem}>
        <input
          type="search"
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Buscar por título, texto ou tag…"
          aria-label="Buscar notas"
        />
        <select
          value={clientFilter}
          onChange={event => setClientFilter(event.target.value)}
          aria-label="Filtrar por cliente"
        >
          <option value="todos">Todos os clientes</option>
          <option value="">Sem cliente</option>
          {clients.map(client => (
            <option key={client.id} value={client.id}>
              {client.name}
            </option>
          ))}
        </select>
        <div className="notes-type-chips" role="group" aria-label="Filtrar por tipo">
          {['todos', ...NOTE_TYPES].map(type => (
            <button
              key={type}
              type="button"
              className={typeFilter === type ? 'active' : ''}
              aria-pressed={typeFilter === type}
              onClick={() => setTypeFilter(type)}
            >
              {type === 'todos' ? 'Todos' : type}
            </button>
          ))}
        </div>
      </motion.div>

      {visible.length === 0 ? (
        <motion.div className="empty-state" variants={riseItem}>
          <h3>{notes.length === 0 ? 'Nenhuma nota ainda.' : 'Nada com esses filtros.'}</h3>
          <p>
            {notes.length === 0
              ? 'Começa pelo briefing do cliente (modelo pronto pra preencher) ou captura uma ideia no campo acima.'
              : 'Tenta outra busca ou limpa os filtros.'}
          </p>
          {notes.length === 0 && (
            <button type="button" className="primary-button" onClick={openBriefing}>
              + Novo briefing
            </button>
          )}
        </motion.div>
      ) : (
        groups.map(group => (
          <motion.section
            key={group.client?.id || 'sem-cliente'}
            className="notes-group"
            variants={riseItem}
          >
            <div className="notes-group-header">
              {group.client && (
                <span
                  className="note-client-dot"
                  style={{ background: group.client.primaryColor || '#D8FF3E' }}
                  aria-hidden="true"
                />
              )}
              <h2>{group.client ? group.client.name : 'Sem cliente'}</h2>
              <span className="notes-group-count">{group.items.length}</span>
            </div>
            <motion.div className="notes-grid" variants={staggerContainer}>
              {group.items.map(renderCard)}
            </motion.div>
          </motion.section>
        ))
      )}

      <AnimatePresence>
        {form && (
          <motion.div
            className="note-modal-overlay"
            onMouseDown={event => {
              if (event.target === event.currentTarget) setForm(null)
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            <motion.form
              className="note-modal"
              onSubmit={saveNote}
              initial={{ opacity: 0, scale: 0.97, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 8 }}
              transition={{ type: 'spring', stiffness: 340, damping: 30 }}
            >
              <div className="note-modal-header">
                <div>
                  <div className="eyebrow">NOTAS / {form.type.toUpperCase()}</div>
                  <h2>{form.id ? 'Editar nota' : 'Nova nota'}</h2>
                </div>
                <button
                  type="button"
                  className="note-modal-close"
                  aria-label="Fechar"
                  onClick={() => setForm(null)}
                >
                  ×
                </button>
              </div>

              <div className="note-modal-body">
                <label className="note-field">
                  Título *
                  <input
                    required
                    value={form.title}
                    onChange={event => setForm({ ...form, title: event.target.value })}
                    placeholder="Ex.: Briefing — MB Design"
                  />
                </label>
                <div className="note-field-row">
                  <label className="note-field">
                    Tipo
                    <select
                      value={form.type}
                      onChange={event => setForm({ ...form, type: event.target.value })}
                    >
                      {NOTE_TYPES.map(type => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="note-field">
                    Cliente
                    <select
                      value={form.clientId || ''}
                      onChange={event => setForm({ ...form, clientId: event.target.value })}
                    >
                      <option value="">Sem cliente</option>
                      {clients.map(client => (
                        <option key={client.id} value={client.id}>
                          {client.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="note-field-row">
                  <label className="note-field">
                    Tags (separadas por vírgula)
                    <input
                      value={tagsText}
                      onChange={event => setTagsText(event.target.value)}
                      placeholder="briefing, lançamento"
                    />
                  </label>
                  <label className="note-pin-toggle">
                    <input
                      type="checkbox"
                      checked={Boolean(form.pinned)}
                      onChange={event => setForm({ ...form, pinned: event.target.checked })}
                    />
                    Fixar no topo
                  </label>
                </div>

                <div className="note-body-head">
                  <span>Texto</span>
                  <div className="note-body-tabs" role="group" aria-label="Escrever ou pré-visualizar">
                    <button
                      type="button"
                      className={!preview ? 'active' : ''}
                      aria-pressed={!preview}
                      onClick={() => setPreview(false)}
                    >
                      Escrever
                    </button>
                    <button
                      type="button"
                      className={preview ? 'active' : ''}
                      aria-pressed={preview}
                      onClick={() => setPreview(true)}
                    >
                      Pré-visualizar
                    </button>
                  </div>
                </div>
                {preview ? (
                  <div className="note-preview-box">
                    {form.body.trim() ? (
                      <NoteBody body={form.body} />
                    ) : (
                      <p className="note-preview-empty">Nada escrito ainda.</p>
                    )}
                  </div>
                ) : (
                  <textarea
                    className="note-textarea"
                    value={form.body}
                    rows={12}
                    onChange={event => setForm({ ...form, body: event.target.value })}
                    placeholder={'**Negrito**, - lista, links viram clicáveis…'}
                    aria-label="Texto da nota"
                  />
                )}
                <p className="note-markdown-hint">
                  Markdown leve: **negrito**, *itálico*, - item de lista, # título, links clicáveis.
                </p>
              </div>

              <div className="note-modal-footer">
                {form.id && (
                  <button type="button" className="ghost-button danger" onClick={deleteNote}>
                    Excluir
                  </button>
                )}
                {form.id && !form.postId && (
                  <button
                    type="button"
                    className="ghost-button"
                    onClick={() => {
                      const note = notes.find(item => item.id === form.id)
                      setForm(null)
                      if (note) onConvertToPost(note)
                    }}
                  >
                    Virar post ↗
                  </button>
                )}
                <span className="note-modal-spacer" />
                <button type="button" className="ghost-button" onClick={() => setForm(null)}>
                  Cancelar
                </button>
                <motion.button type="submit" className="primary-button" whileTap={{ scale: 0.98 }}>
                  Salvar nota
                </motion.button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

export default Notes
