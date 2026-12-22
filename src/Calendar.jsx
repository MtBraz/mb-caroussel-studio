import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import './Calendar.css'
import { riseItem, staggerContainer, useFeedback } from './anim'
import PostModal from './PostModal'
import Import2027 from './Import2027'
import {
  POST_STATUSES,
  addDays,
  emptyPostForm,
  formatDayLabel,
  monthGrid,
  parseKey,
  sortPosts,
  toKey,
  weekDays,
} from './posts'

const WEEKDAYS = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM']
const FALLBACK_COLOR = '#D8FF3E'


function Calendar({ posts, clients, projects, onChangePosts, onOpenCarousel, focusItem }) {
  const { toast } = useFeedback()
  const todayKey = toKey(new Date())
  const [view, setView] = useState('mes')
  const [cursor, setCursor] = useState(() => new Date())
  const [selectedKey, setSelectedKey] = useState(todayKey)
  const [form, setForm] = useState(null)
  const [search, setSearch] = useState('')
  const [clientFilter, setClientFilter] = useState('todos')
  const [statusFilter, setStatusFilter] = useState('todos')
  const [dragId, setDragId] = useState(null)
  const [dropKey, setDropKey] = useState(null)
  const [navDirection, setNavDirection] = useState(0)

  const clientById = useMemo(
    () => new Map(clients.map(client => [client.id, client])),
    [clients],
  )

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return sortPosts(
      posts.filter(post => {
        if (clientFilter !== 'todos' && (post.clientId || '') !== clientFilter) return false
        if (statusFilter !== 'todos' && post.status !== statusFilter) return false
        if (term && !String(post.title || '').toLowerCase().includes(term)) return false
        return true
      }),
    )
  }, [posts, search, clientFilter, statusFilter])

  const byDay = useMemo(() => {
    const map = new Map()
    for (const post of visible) {
      if (!map.has(post.date)) map.set(post.date, [])
      map.get(post.date).push(post)
    }
    return map
  }, [visible])

  const days = view === 'mes' ? monthGrid(cursor) : weekDays(cursor)
  const selectedPosts = byDay.get(selectedKey) || []

  const periodLabel =
    view === 'mes'
      ? cursor.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
      : `${formatDayLabel(toKey(days[0]))} — ${formatDayLabel(toKey(days[6]))}`

  function navigate(direction) {
    setNavDirection(direction)
    setCursor(current => {
      if (view === 'mes') return new Date(current.getFullYear(), current.getMonth() + direction, 1)
      return addDays(current, direction * 7)
    })
  }

  function goToday() {
    setCursor(new Date())
    setSelectedKey(todayKey)
  }

  function openCreate(dateKey) {
    setSelectedKey(dateKey)
    setForm(emptyPostForm(dateKey))
  }

  // Busca global: abre o post achado já no modal de edição.
  const [handledFocusNonce, setHandledFocusNonce] = useState(null)
  if (focusItem?.type === 'post' && focusItem.nonce !== handledFocusNonce) {
    setHandledFocusNonce(focusItem.nonce)
    const post = posts.find(item => item.id === focusItem.id)
    if (post) {
      setSearch('')
      setClientFilter('todos')
      setStatusFilter('todos')
      setCursor(parseKey(post.date))
      openEdit(post)
    }
  }

  function openEdit(post) {
    setSelectedKey(post.date)
    setForm({ ...emptyPostForm(post.date, post.status), ...post, checklist: post.checklist || [] })
  }

  function handleDayClick(dateKey) {
    setSelectedKey(dateKey)
    // Desktop: clicar no dia cria. Mobile: clicar seleciona e a lista
    // do dia aparece abaixo (criar pelo botão + ou "Novo post").
    if (window.innerWidth > 820) openCreate(dateKey)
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
    toast(form.id ? 'Post atualizado no calendário.' : 'Post agendado no calendário.')
    setSelectedKey(form.date)
    setCursor(parseKey(form.date))
    setForm(null)
  }

  function openCarouselFromModal() {
    if (!form?.id || !form.title.trim()) return
    const { saved, nextPosts } = buildSavedPost()
    setForm(null)
    onOpenCarousel(saved, nextPosts)
  }

  function deletePost() {
    if (!form?.id) return
    if (!window.confirm(`Excluir o post "${form.title}" do calendário?`)) return
    onChangePosts(posts.filter(post => post.id !== form.id))
    setForm(null)
    toast('Post excluído do calendário.')
  }

  function movePost(postId, dateKey) {
    const post = posts.find(item => item.id === postId)
    if (!post || post.date === dateKey) return
    onChangePosts(
      posts.map(item =>
        item.id === postId ? { ...item, date: dateKey, updatedAt: new Date().toISOString() } : item,
      ),
    )
    setSelectedKey(dateKey)
    toast(`"${post.title}" movido para ${formatDayLabel(dateKey)}.`)
  }

  function postColor(post) {
    return clientById.get(post.clientId)?.primaryColor || FALLBACK_COLOR
  }

  function renderChip(post) {
    const client = clientById.get(post.clientId)
    return (
      <button
        key={post.id}
        type="button"
        className={`cal-chip status-${post.status.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')}`}
        style={{ '--post-color': postColor(post) }}
        draggable
        onDragStart={event => {
          setDragId(post.id)
          event.dataTransfer.effectAllowed = 'move'
          event.dataTransfer.setData('text/plain', post.id)
        }}
        onDragEnd={() => {
          setDragId(null)
          setDropKey(null)
        }}
        onClick={event => {
          event.stopPropagation()
          openEdit(post)
        }}
        title={`${post.title}${client ? ` · ${client.name}` : ''} · ${post.status}`}
      >
        <span className="cal-chip-dot" aria-hidden="true" />
        <span className="cal-chip-text">
          {post.time && <small>{post.time}</small>} {post.title}
        </span>
      </button>
    )
  }

  function renderDay(date, { compact = false } = {}) {
    const key = toKey(date)
    const dayPosts = byDay.get(key) || []
    const outside = view === 'mes' && date.getMonth() !== cursor.getMonth()
    return (
      <div
        key={key}
        className={[
          'cal-day',
          outside ? 'outside' : '',
          key === todayKey ? 'today' : '',
          key === selectedKey ? 'selected' : '',
          dropKey === key ? 'drop-target' : '',
        ].join(' ')}
        onClick={() => handleDayClick(key)}
        onDragOver={event => {
          if (!dragId) return
          event.preventDefault()
          setDropKey(key)
        }}
        onDragLeave={() => setDropKey(current => (current === key ? null : current))}
        onDrop={event => {
          event.preventDefault()
          const id = event.dataTransfer.getData('text/plain') || dragId
          setDragId(null)
          setDropKey(null)
          if (id) movePost(id, key)
        }}
      >
        <div className="cal-day-head">
          <span className="cal-day-number">{date.getDate()}</span>
          {compact && <span className="cal-day-weekday">{WEEKDAYS[(date.getDay() + 6) % 7]}</span>}
          <button
            type="button"
            className="cal-day-add"
            aria-label={`Novo post em ${formatDayLabel(key)}`}
            onClick={event => {
              event.stopPropagation()
              openCreate(key)
            }}
          >
            +
          </button>
        </div>
        <div className="cal-day-posts">{dayPosts.map(renderChip)}</div>
        {dayPosts.length > 0 && (
          <div className="cal-day-dots" aria-hidden="true">
            {dayPosts.slice(0, 4).map(post => (
              <span key={post.id} style={{ background: postColor(post) }} />
            ))}
            {dayPosts.length > 4 && <small>+{dayPosts.length - 4}</small>}
          </div>
        )}
      </div>
    )
  }

  return (
    <motion.div
      className="page-content calendar-page"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      <motion.section className="welcome" variants={riseItem}>
        <div>
          <div className="eyebrow">CONTEÚDO · PLANEJAMENTO</div>
          <h1>Calendário.</h1>
          <p>Todo post com data, cliente e estágio — do rascunho de ideia ao postado.</p>
        </div>
        <div className="cal-welcome-actions">
          <Import2027 posts={posts} clients={clients} onChangePosts={onChangePosts} />
          <motion.button
            className="primary-button"
            onClick={() => openCreate(selectedKey)}
            whileTap={{ scale: 0.98 }}
          >
            <span>+</span> Novo post
          </motion.button>
        </div>
      </motion.section>

      <motion.section className="cal-toolbar" variants={riseItem}>
        <div className="cal-nav">
          <button type="button" className="ghost-button cal-nav-btn" onClick={() => navigate(-1)} aria-label="Período anterior">
            ←
          </button>
          <button type="button" className="ghost-button" onClick={goToday}>
            Hoje
          </button>
          <button type="button" className="ghost-button cal-nav-btn" onClick={() => navigate(1)} aria-label="Próximo período">
            →
          </button>
          <h2 className="cal-period">{periodLabel}</h2>
        </div>
        <div className="cal-view-toggle" role="group" aria-label="Visão do calendário">
          <button
            type="button"
            className={view === 'mes' ? 'active' : ''}
            onClick={() => setView('mes')}
            aria-pressed={view === 'mes'}
          >
            Mês
          </button>
          <button
            type="button"
            className={view === 'semana' ? 'active' : ''}
            onClick={() => setView('semana')}
            aria-pressed={view === 'semana'}
          >
            Semana
          </button>
        </div>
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
          value={statusFilter}
          onChange={event => setStatusFilter(event.target.value)}
          aria-label="Filtrar por status"
        >
          <option value="todos">Todos os status</option>
          {POST_STATUSES.map(status => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </motion.section>

      <motion.section className={`cal-board view-${view}`} variants={riseItem}>
        {view === 'mes' && (
          <div className="cal-weekdays" aria-hidden="true">
            {WEEKDAYS.map(day => (
              <span key={day}>{day}</span>
            ))}
          </div>
        )}
        <AnimatePresence mode="popLayout" initial={false} custom={navDirection}>
          <motion.div
            key={`${view}-${toKey(days[0])}`}
            className={view === 'mes' ? 'cal-month-grid' : 'cal-week-grid'}
            initial={{ opacity: 0, x: navDirection * 36 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: navDirection * -36 }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
          >
            {days.map(date => renderDay(date, { compact: view === 'semana' }))}
          </motion.div>
        </AnimatePresence>
        <p className="cal-hint">
          {posts.length === 0
            ? 'Nenhum post agendado ainda. Clica num dia (ou no +) e agenda o primeiro.'
            : 'No desktop, arrasta o post para outro dia para reagendar. Clica no post para editar.'}
        </p>
      </motion.section>

      <motion.section className="cal-selected" variants={riseItem}>
        <div className="section-header">
          <div>
            <div className="eyebrow">DIA SELECIONADO</div>
            <h2>{formatDayLabel(selectedKey)}</h2>
          </div>
          <button className="text-button" onClick={() => openCreate(selectedKey)}>
            Novo post <span className="btn-arrow">+</span>
          </button>
        </div>
        {selectedPosts.length === 0 ? (
          <div className="followup-empty">Nenhum post neste dia{search || clientFilter !== 'todos' || statusFilter !== 'todos' ? ' com os filtros atuais' : ''}.</div>
        ) : (
          <div className="cal-selected-list">
            {selectedPosts.map(post => {
              const client = clientById.get(post.clientId)
              return (
                <button
                  key={post.id}
                  type="button"
                  className="cal-selected-row"
                  style={{ '--post-color': postColor(post) }}
                  onClick={() => openEdit(post)}
                >
                  <span className="cal-chip-dot" aria-hidden="true" />
                  <span className="cal-selected-main">
                    <strong>{post.title}</strong>
                    <small>
                      {[
                        post.time,
                        post.caption?.trim() ? 'Kit pronto ✓' : '',
                        post.status === 'Postado'
                          ? post.placar && Object.values(post.placar).some(v => v !== null && v !== '' && typeof v === 'number')
                            ? 'Placar ✓'
                            : 'Sem placar'
                          : '',
                        post.format,
                        client?.name || 'Sem cliente',
                        post.cta ? `CTA: ${post.cta}` : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  </span>
                  <span className="cal-status-pill">{post.status}</span>
                </button>
              )
            })}
          </div>
        )}
      </motion.section>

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

export default Calendar
