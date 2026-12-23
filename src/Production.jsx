import { useMemo, useState } from 'react'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import './Production.css'
import { riseItem, staggerContainer, useFeedback } from './anim'
import PostModal from './PostModal'
import { CapaRealImg } from './capaReal.jsx'
import { capaBanco20 } from './centralV30.js'
import { ApprovalStatusChip } from './Approvals'
import { latestApprovalFor } from './approvals'
import {
  POST_FORMATS,
  POST_STATUSES,
  checklistProgress,
  emptyPostForm,
  formatDayLabel,
  isOverduePost,
  isTodayPost,
  sortPosts,
  toKey,
} from './posts'

const FALLBACK_COLOR = '#D8FF3E'

/* Quadro de produção (v10): os MESMOS posts do calendário, em colunas
   por estágio. Arrastar muda o status e sincroniza; o calendário
   reflete na hora porque é a mesma coleção. */
function Production({ posts, clients, projects, approvals = [], onChangePosts, onOpenCarousel, onRequestApproval }) {
  const { toast } = useFeedback()
  const todayKey = toKey(new Date())
  const [form, setForm] = useState(null)
  const [search, setSearch] = useState('')
  const [clientFilter, setClientFilter] = useState('todos')
  const [formatFilter, setFormatFilter] = useState('todos')
  const [dragId, setDragId] = useState(null)
  const [dragOverStatus, setDragOverStatus] = useState('')

  const clientById = useMemo(
    () => new Map(clients.map(client => [client.id, client])),
    [clients],
  )

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return sortPosts(
      posts.filter(post => {
        if (clientFilter !== 'todos' && (post.clientId || '') !== clientFilter) return false
        if (formatFilter !== 'todos' && post.format !== formatFilter) return false
        if (term && !String(post.title || '').toLowerCase().includes(term)) return false
        return true
      }),
    )
  }, [posts, search, clientFilter, formatFilter])

  const byStatus = useMemo(() => {
    const map = new Map(POST_STATUSES.map(status => [status, []]))
    for (const post of visible) {
      if (!map.has(post.status)) map.set(post.status, [])
      map.get(post.status).push(post)
    }
    return map
  }, [visible])

  const overdueCount = posts.filter(post => isOverduePost(post, todayKey)).length

  function openCreate(status) {
    setForm(emptyPostForm(todayKey, status))
  }

  function openEdit(post) {
    setForm({ ...emptyPostForm(post.date, post.status), ...post, checklist: post.checklist || [] })
  }

  function buildSavedPost() {
    const title = form.title.trim()
    const now = new Date().toISOString()
    if (form.id) {
      const saved = { ...form, title, updatedAt: now }
      return {
        saved,
        nextPosts: posts.map(post => (post.id === form.id ? { ...post, ...saved } : post)),
      }
    }
    const saved = { ...form, id: crypto.randomUUID(), title, createdAt: now, updatedAt: now }
    return { saved, nextPosts: [...posts, saved] }
  }

  function savePost(event) {
    event.preventDefault()
    if (!form.title.trim()) return
    const { nextPosts } = buildSavedPost()
    onChangePosts(nextPosts)
    toast(form.id ? 'Post atualizado.' : 'Post criado no quadro.')
    setForm(null)
  }

  function deletePost() {
    if (!form?.id) return
    if (!window.confirm(`Excluir o post "${form.title}"? Ele sai do quadro e do calendário.`)) return
    onChangePosts(posts.filter(post => post.id !== form.id))
    setForm(null)
    toast('Post excluído.')
  }

  function movePost(postId, status) {
    const post = posts.find(item => item.id === postId)
    if (!post || post.status === status) return
    onChangePosts(
      posts.map(item =>
        item.id === postId
          ? { ...item, status, updatedAt: new Date().toISOString() }
          : item,
      ),
    )
    toast(`"${post.title}" agora está em ${status}.`)
  }

  /* Salva as edições do modal antes de abrir/criar o carrossel, para o
     vínculo projectId nunca sobrescrever o que foi editado. */
  function openCarouselFromModal() {
    if (!form?.id || !form.title.trim()) return
    const { saved, nextPosts } = buildSavedPost()
    setForm(null)
    onOpenCarousel(saved, nextPosts)
  }

  function postColor(post) {
    return clientById.get(post.clientId)?.primaryColor || FALLBACK_COLOR
  }

  function renderCard(post) {
    const client = clientById.get(post.clientId)
    const overdue = isOverduePost(post, todayKey)
    const today = isTodayPost(post, todayKey)
    const progress = checklistProgress(post)
    const linked = projects.some(project => project.id === post.projectId)
    return (
      <motion.article
        key={post.id}
        layout
        layoutId={`prod-card-${post.id}`}
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.94 }}
        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
        whileHover={{ y: -2 }}
        className={[
          'prod-card',
          overdue ? 'overdue' : '',
          today ? 'today' : '',
          post.status === 'Postado' ? 'posted' : '',
          dragId === post.id ? 'dragging' : '',
        ].join(' ')}
        style={{ '--post-color': postColor(post) }}
        draggable
        onDragStart={event => {
          setDragId(post.id)
          event.dataTransfer.effectAllowed = 'move'
          event.dataTransfer.setData('text/plain', post.id)
        }}
        onDragEnd={() => {
          setDragId(null)
          setDragOverStatus('')
        }}
        onClick={() => openEdit(post)}
      >
        {post.cover ? (
          <img className="prod-card-cover" src={post.cover} alt="" />
        ) : capaBanco20(post.coverId) ? (
          <CapaRealImg coverId={post.coverId} className="prod-card-cover" alt="" />
        ) : (
          <div className="prod-card-cover auto" aria-hidden="true">
            <span>{post.format}</span>
          </div>
        )}
        <div className="prod-card-body">
          <strong>{post.title}</strong>
          <div className="prod-card-meta">
            <span className="prod-client">
              <span className="cal-chip-dot" aria-hidden="true" />
              {client?.name || 'Sem cliente'}
            </span>
            <span>{post.format}</span>
            {post.cta && <span className="prod-cta">CTA: {post.cta}</span>}
          </div>
          <div className={`prod-card-when ${overdue ? 'overdue' : today ? 'today' : ''}`}>
            {overdue
              ? `ATRASADO · ${formatDayLabel(post.date)}${post.time ? ` · ${post.time}` : ''}`
              : today
                ? `HOJE${post.time ? ` · ${post.time}` : ''}`
                : `${formatDayLabel(post.date)}${post.time ? ` · ${post.time}` : ''}`}
          </div>
          {latestApprovalFor(approvals, { postId: post.id, projectId: post.projectId }) && (
            <div className="prod-approval">
              <ApprovalStatusChip
                approval={latestApprovalFor(approvals, { postId: post.id, projectId: post.projectId })}
              />
            </div>
          )}
          {progress.total > 0 && (
            <div className="prod-check-progress">
              <div className="post-checklist-bar" aria-hidden="true">
                <span style={{ width: `${(progress.done / progress.total) * 100}%` }} />
              </div>
              <small>
                ✓ {progress.done}/{progress.total}
              </small>
            </div>
          )}
          <div className="prod-card-actions" onClick={event => event.stopPropagation()}>
            <label className="prod-move">
              <span>Mover</span>
              <select
                value={post.status}
                aria-label={`Mover "${post.title}" de estágio`}
                onChange={event => movePost(post.id, event.target.value)}
              >
                {POST_STATUSES.map(status => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="prod-open"
              onClick={() => onOpenCarousel(post, posts)}
            >
              {linked ? 'Abrir carrossel ↗' : 'Criar carrossel ↗'}
            </button>
            {linked && onRequestApproval && (
              <button
                type="button"
                className="prod-open"
                onClick={() => onRequestApproval(post)}
              >
                ✓ Pedir aprovação
              </button>
            )}
          </div>
        </div>
      </motion.article>
    )
  }

  return (
    <motion.div
      className="page-content production-page"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      <motion.section className="welcome" variants={riseItem}>
        <div>
          <div className="eyebrow">CONTEÚDO · PRODUÇÃO</div>
          <h1>Produção.</h1>
          <p>
            Os mesmos posts do calendário, andando de estágio em estágio.
            {overdueCount > 0
              ? ` ${overdueCount} atrasado(s) esperando atenção.`
              : ' Nada atrasado por aqui.'}
          </p>
        </div>
        <motion.button
          className="primary-button"
          onClick={() => openCreate('Ideia')}
          whileTap={{ scale: 0.98 }}
        >
          <span>+</span> Novo post
        </motion.button>
      </motion.section>

      <motion.section className="cal-filters" variants={riseItem}>
        <input
          type="search"
          placeholder="Buscar por título…"
          value={search}
          onChange={event => setSearch(event.target.value)}
          aria-label="Buscar post por título"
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
        <select
          value={formatFilter}
          onChange={event => setFormatFilter(event.target.value)}
          aria-label="Filtrar por formato"
        >
          <option value="todos">Todos os formatos</option>
          {POST_FORMATS.map(format => (
            <option key={format} value={format}>
              {format}
            </option>
          ))}
        </select>
      </motion.section>

      <LayoutGroup>
      <motion.section className="prod-board" variants={riseItem}>
        {POST_STATUSES.map(status => {
          const columnPosts = byStatus.get(status) || []
          return (
            <div
              key={status}
              className={`prod-column ${dragOverStatus === status ? 'drag-over' : ''}`}
              onDragOver={event => {
                if (!dragId) return
                event.preventDefault()
                setDragOverStatus(status)
              }}
              onDragLeave={() =>
                setDragOverStatus(current => (current === status ? '' : current))
              }
              onDrop={event => {
                event.preventDefault()
                const id = event.dataTransfer.getData('text/plain') || dragId
                setDragId(null)
                setDragOverStatus('')
                if (id) movePost(id, status)
              }}
            >
              <div className="prod-column-header">
                <span>{status.toUpperCase()}</span>
                <span className="kanban-count">{columnPosts.length}</span>
                <button
                  type="button"
                  className="prod-column-add"
                  aria-label={`Novo post em ${status}`}
                  onClick={() => openCreate(status)}
                >
                  +
                </button>
              </div>
              <div className="prod-cards">
                {columnPosts.length === 0 ? (
                  <div className="kanban-empty">
                    {posts.length === 0
                      ? 'Nenhum post ainda.'
                      : 'Nada aqui com os filtros atuais.'}
                  </div>
                ) : (
                  <AnimatePresence>{columnPosts.map(renderCard)}</AnimatePresence>
                )}
              </div>
            </div>
          )
        })}
      </motion.section>
      <p className="cal-hint">
        No desktop, arrasta o card para outra coluna para mudar o estágio. No celular, usa o
        seletor Mover do card. Clica no card para editar checklist, capa e detalhes.
      </p>
      </LayoutGroup>

      <AnimatePresence>
        {form && (
          <PostModal
            form={form}
            setForm={setForm}
            clients={clients}
            projects={projects}
            onSave={savePost}
            onDelete={deletePost}
            onClose={() => setForm(null)}
            onOpenCarousel={openCarouselFromModal}
          />
        )}
      </AnimatePresence>
    </motion.div>
  )
}

export default Production
