import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import './Templates.css'
import SlidePreview from './SlidePreview'
import { riseItem, spotlightMove, staggerContainer, useFeedback } from './anim'
import {
  SYSTEM_TEMPLATES,
  duplicateSystemTemplate,
  templateFromProject,
  templateLayoutLabels,
} from './templates'

/* Biblioteca de templates (v13): templates do usuário (sincronizados na
   nuvem) + templates do sistema baseados nos layouts do editor.
   Usar um template cria um projeto novo com os slides copiados e abre
   direto no editor — o template nunca é alterado pelo uso. */

function formatDate(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
}

function normalize(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function TemplateCard({ template, client, highlighted, onUse, onRename, onDelete, onDuplicate }) {
  const slides = template.slides || []
  return (
    <motion.article
      id={`template-${template.id}`}
      layout
      className={`template-card spotlight ${highlighted ? 'is-highlighted' : ''}`}
      variants={riseItem}
      whileHover={{ y: -4 }}
      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
      onMouseMove={spotlightMove}
    >
      <div className="template-strip" aria-hidden="true">
        {slides.slice(0, 3).map((slide, index) => (
          <SlidePreview
            key={slide.id || index}
            slide={slide}
            client={client}
            index={index}
            total={slides.length}
          />
        ))}
        {slides.length > 3 && <span className="template-strip-more">+{slides.length - 3}</span>}
      </div>
      <div className="template-card-head">
        <h3>{template.name}</h3>
        <span className={`template-badge ${template.system ? 'is-system' : ''}`}>
          {template.system ? 'SISTEMA' : 'MEU TEMPLATE'}
        </span>
      </div>
      {template.description && <p className="template-description">{template.description}</p>}
      <div className="template-meta">
        <span>{slides.length} slides</span>
        <span>{templateLayoutLabels(template).join(' · ')}</span>
        {!template.system && template.updatedAt && <span>{formatDate(template.updatedAt)}</span>}
      </div>
      <div className="template-actions">
        <button type="button" className="primary-button template-use" onClick={() => onUse(template)}>
          Usar template
        </button>
        {template.system ? (
          <button type="button" className="ghost-button" onClick={() => onDuplicate(template)}>
            Duplicar pra mim
          </button>
        ) : (
          <>
            <button type="button" className="ghost-button" onClick={() => onRename(template)}>
              Renomear
            </button>
            <button type="button" className="ghost-button danger" onClick={() => onDelete(template)}>
              Excluir
            </button>
          </>
        )}
      </div>
    </motion.article>
  )
}

function Templates({ templates, clients, projects, onChangeTemplates, onApplyTemplate, focusItem }) {
  const { toast } = useFeedback()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('todos')
  const [applying, setApplying] = useState(null)
  const [applyTitle, setApplyTitle] = useState('')
  const [applyClientId, setApplyClientId] = useState('')
  const [renaming, setRenaming] = useState(null)
  const [renameValue, setRenameValue] = useState('')
  const [sourceProjectId, setSourceProjectId] = useState('')
  const [sourceName, setSourceName] = useState('')
  const [highlightId, setHighlightId] = useState('')
  const handledFocus = useRef(null)

  // Busca global: cai na biblioteca com o template destacado.
  useEffect(() => {
    if (focusItem?.type !== 'template' || focusItem.nonce === handledFocus.current) return
    handledFocus.current = focusItem.nonce
    setSearch('')
    setFilter('todos')
    setHighlightId(focusItem.id)
    const timer = window.setTimeout(() => {
      document
        .getElementById(`template-${focusItem.id}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 80)
    return () => window.clearTimeout(timer)
  }, [focusItem])

  const term = normalize(search)
  const matches = template =>
    !term ||
    normalize(
      `${template.name} ${template.description || ''} ${template.category || ''} ${(template.slides || []).map(s => s.title).join(' ')}`,
    ).includes(term)

  const myTemplates = useMemo(
    () =>
      [...templates]
        .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
        .filter(matches),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [templates, term],
  )
  const systemTemplates = SYSTEM_TEMPLATES.filter(matches)
  const showMine = filter !== 'sistema'
  const showSystem = filter !== 'meus'
  const nothingFound =
    (!showMine || myTemplates.length === 0) && (!showSystem || systemTemplates.length === 0)

  function clientFor(template) {
    return clients.find(client => client.id === template.clientId) || clients[0] || null
  }

  function openApply(template) {
    setApplying(template)
    setApplyTitle(template.name)
    setApplyClientId(
      clients.some(client => client.id === template.clientId) ? template.clientId : clients[0]?.id || '',
    )
  }

  function confirmApply(event) {
    event.preventDefault()
    if (!applying) return
    onApplyTemplate(applying, applyClientId, applyTitle.trim() || applying.name)
    setApplying(null)
  }

  function saveFromProject(event) {
    event.preventDefault()
    const project = projects.find(item => item.id === sourceProjectId) || projects[0]
    if (!project) return
    const template = templateFromProject(project, sourceName.trim() || project.title)
    onChangeTemplates([template, ...templates])
    setSourceName('')
    setFilter('meus')
    toast(`Template "${template.name}" salvo na biblioteca (${template.slides.length} slides).`)
  }

  function duplicate(template) {
    const copy = duplicateSystemTemplate(template)
    onChangeTemplates([copy, ...templates])
    setFilter('meus')
    toast(`"${copy.name}" entrou nos seus templates — renomeia e ajusta como quiser.`)
  }

  function confirmRename(event) {
    event.preventDefault()
    const name = renameValue.trim()
    if (!renaming || !name) return
    onChangeTemplates(
      templates.map(item =>
        item.id === renaming.id ? { ...item, name, updatedAt: new Date().toISOString() } : item,
      ),
    )
    setRenaming(null)
    toast('Template renomeado.')
  }

  function deleteTemplate(template) {
    if (!window.confirm(`Excluir o template "${template.name}"? Os carrosséis já criados a partir dele não são afetados.`)) return
    onChangeTemplates(templates.filter(item => item.id !== template.id))
    toast('Template excluído.')
  }

  return (
    <motion.div className="templates-page" variants={staggerContainer} initial="hidden" animate="show">
      <motion.div className="templates-heading" variants={riseItem}>
        <div>
          <div className="eyebrow">CRIAÇÃO · BIBLIOTECA</div>
          <h1>Biblioteca de templates.</h1>
          <p>
            Estruturas prontas pra reusar: usar um template cria um carrossel novo com os slides
            copiados, na identidade do cliente que você escolher.
          </p>
        </div>
      </motion.div>

      <motion.section className="template-save-card" variants={riseItem}>
        <div>
          <h2>Salvar um carrossel como template</h2>
          <p>
            {projects.length === 0
              ? 'Crie um carrossel primeiro — depois ele vira template daqui ou pelo botão "Salvar como template" no editor.'
              : 'Escolhe um projeto existente. Os slides são copiados; o projeto original não muda.'}
          </p>
        </div>
        {projects.length > 0 && (
          <form className="template-save-form" onSubmit={saveFromProject}>
            <label>
              Projeto
              <select
                value={sourceProjectId || projects[0].id}
                onChange={event => setSourceProjectId(event.target.value)}
              >
                {projects.map(project => (
                  <option key={project.id} value={project.id}>
                    {project.title || 'Sem título'} ({project.slides?.length || 0} slides)
                  </option>
                ))}
              </select>
            </label>
            <label>
              Nome do template
              <input
                value={sourceName}
                onChange={event => setSourceName(event.target.value)}
                placeholder="Ex.: Estrutura de lançamento"
              />
            </label>
            <button type="submit" className="primary-button">
              Salvar como template
            </button>
          </form>
        )}
      </motion.section>

      <motion.div className="templates-toolbar" variants={riseItem}>
        <div className="templates-filters" role="tablist" aria-label="Filtrar templates">
          {[
            { value: 'todos', label: 'Todos' },
            { value: 'meus', label: `Meus (${templates.length})` },
            { value: 'sistema', label: `Do sistema (${SYSTEM_TEMPLATES.length})` },
          ].map(option => (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={filter === option.value}
              className={filter === option.value ? 'active' : ''}
              onClick={() => setFilter(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <input
          className="templates-search"
          type="search"
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Buscar template…"
          aria-label="Buscar template"
        />
      </motion.div>

      {showMine && (
        <motion.section variants={riseItem}>
          <h2 className="templates-section-title">Meus templates</h2>
          {myTemplates.length > 0 ? (
            <div className="templates-grid">
              {myTemplates.map(template => (
                <TemplateCard
                  key={template.id}
                  template={template}
                  client={clientFor(template)}
                  highlighted={highlightId === template.id}
                  onUse={openApply}
                  onRename={item => {
                    setRenaming(item)
                    setRenameValue(item.name)
                  }}
                  onDelete={deleteTemplate}
                  onDuplicate={duplicate}
                />
              ))}
            </div>
          ) : (
            <div className="templates-empty">
              {search
                ? 'Nenhum template seu com esse nome.'
                : 'Nenhum template seu ainda. Salva um carrossel existente acima, pelo editor, ou duplica um do sistema.'}
            </div>
          )}
        </motion.section>
      )}

      {showSystem && (
        <motion.section variants={riseItem}>
          <h2 className="templates-section-title">Templates do sistema</h2>
          {systemTemplates.length > 0 ? (
            <div className="templates-grid">
              {systemTemplates.map(template => (
                <TemplateCard
                  key={template.id}
                  template={template}
                  client={clients[0] || null}
                  highlighted={highlightId === template.id}
                  onUse={openApply}
                  onRename={() => {}}
                  onDelete={() => {}}
                  onDuplicate={duplicate}
                />
              ))}
            </div>
          ) : (
            <div className="templates-empty">Nenhum template do sistema com esse nome.</div>
          )}
        </motion.section>
      )}

      {nothingFound && search && (
        <div className="templates-empty">Nada encontrado para “{search}”. Tenta outro termo.</div>
      )}

      <AnimatePresence>
        {applying && (
          <motion.div
            className="template-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={event => {
              if (event.target === event.currentTarget) setApplying(null)
            }}
          >
            <motion.form
              className="template-modal"
              onSubmit={confirmApply}
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ type: 'spring', stiffness: 340, damping: 30 }}
            >
              <div className="template-modal-head">
                <div>
                  <div className="eyebrow">USAR TEMPLATE</div>
                  <h2>{applying.name}</h2>
                </div>
                <button type="button" className="template-modal-close" onClick={() => setApplying(null)} aria-label="Fechar">
                  ×
                </button>
              </div>
              <div className="template-strip template-strip-modal" aria-hidden="true">
                {(applying.slides || []).slice(0, 4).map((slide, index) => (
                  <SlidePreview
                    key={slide.id || index}
                    slide={slide}
                    client={clients.find(client => client.id === applyClientId) || null}
                    index={index}
                    total={applying.slides.length}
                  />
                ))}
              </div>
              <label className="template-field">
                Título do novo carrossel
                <input value={applyTitle} onChange={event => setApplyTitle(event.target.value)} />
              </label>
              <label className="template-field">
                Cliente (identidade aplicada no editor)
                <select value={applyClientId} onChange={event => setApplyClientId(event.target.value)}>
                  <option value="">Sem cliente</option>
                  {clients.map(client => (
                    <option key={client.id} value={client.id}>
                      {client.name}
                    </option>
                  ))}
                </select>
              </label>
              <p className="template-modal-note">
                Cria um projeto novo com {applying.slides?.length || 0} slides copiados e abre no
                editor. O template continua intacto pra reusar.
              </p>
              <div className="template-modal-actions">
                <button type="button" className="ghost-button" onClick={() => setApplying(null)}>
                  Cancelar
                </button>
                <button type="submit" className="primary-button">
                  Criar e abrir no editor
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {renaming && (
          <motion.div
            className="template-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={event => {
              if (event.target === event.currentTarget) setRenaming(null)
            }}
          >
            <motion.form
              className="template-modal"
              onSubmit={confirmRename}
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ type: 'spring', stiffness: 340, damping: 30 }}
            >
              <div className="template-modal-head">
                <div>
                  <div className="eyebrow">RENOMEAR TEMPLATE</div>
                  <h2>{renaming.name}</h2>
                </div>
                <button type="button" className="template-modal-close" onClick={() => setRenaming(null)} aria-label="Fechar">
                  ×
                </button>
              </div>
              <label className="template-field">
                Novo nome
                <input
                  value={renameValue}
                  onChange={event => setRenameValue(event.target.value)}
                  autoFocus
                />
              </label>
              <div className="template-modal-actions">
                <button type="button" className="ghost-button" onClick={() => setRenaming(null)}>
                  Cancelar
                </button>
                <button type="submit" className="primary-button" disabled={!renameValue.trim()}>
                  Salvar nome
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

export default Templates
