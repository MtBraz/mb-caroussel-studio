import { useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import './App.css'
import { CountUp, FeedbackProvider } from './feedback'
import { riseItem, spotlightMove, staggerContainer, useFeedback } from './anim'
import Clients from './Clients'
import Editor from './Editor'
import Leads from './Leads'
import Settings from './Settings'
import {
  LEADS_KEY,
  dueLeads,
  followUpState,
  formatDateKey,
  formatMoney,
  leadMetrics,
  overdueDays,
  readLeads,
} from './leads'

const CLIENTS_KEY = 'mb-carousel-clients'
const PROJECTS_KEY = 'mb-carousel-projects'

const navigation = [
  { label: 'Workspace', items: ['Dashboard', 'Meus carrosséis', 'Clientes', 'Leads'] },
  { label: 'Criação', items: ['Novo carrossel', 'Biblioteca de templates', 'Identidade visual'] },
  { label: 'Sistema', items: ['Configurações'] },
]

const icons = {
  Dashboard: '◫',
  'Meus carrosséis': '▤',
  Clientes: '♙',
  Leads: '◎',
  'Novo carrossel': '+',
  'Biblioteca de templates': '▦',
  'Identidade visual': '◈',
  Configurações: '⚙',
}

const placeholderPages = {
  'Biblioteca de templates':
    'Os templates reutilizáveis entram numa próxima fase. Por enquanto, crie um carrossel do zero no editor — ele já nasce com capa, conteúdo e CTA.',
  'Identidade visual':
    'A identidade de cada marca já fica salva no cadastro do cliente (cores de destaque e de fundo) e é aplicada automaticamente no editor. Uma tela dedicada de identidade vem numa próxima fase.',
}

function readStorage(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function defaultSlides() {
  return [
    {
      id: crypto.randomUUID(),
      type: 'Capa',
      kicker: 'BRANDING + IA',
      title: 'Título que para o scroll',
      body: 'Uma promessa ou tensão clara em uma linha. Edite este texto.',
    },
    {
      id: crypto.randomUUID(),
      type: 'Conteúdo',
      kicker: '01 — O PONTO',
      title: 'Um ponto por slide',
      body: 'Desenvolva a ideia com prova real: um número que você mediu, um caso seu ou um passo a passo utilizável.',
    },
    {
      id: crypto.randomUUID(),
      type: 'CTA',
      kicker: 'SALVA PRA DEPOIS',
      title: 'Comenta a palavra-chave',
      body: 'Diga exatamente o que a pessoa recebe no direct ao comentar.',
    },
  ]
}

function formatDate(iso) {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
}

function statusClass(status) {
  if (status === 'Concluído') return 'concluido'
  if (status === 'Em edição') return 'em-edicao'
  return 'rascunho'
}

function AppShell() {
  const { toast } = useFeedback()
  const [active, setActive] = useState('Dashboard')
  const [projects, setProjects] = useState(() => readStorage(PROJECTS_KEY))
  const [leads, setLeads] = useState(() => readLeads())
  const [editingId, setEditingId] = useState(null)
  const [storageError, setStorageError] = useState(false)

  // Clientes são lidos direto do localStorage a cada renderização,
  // para refletir cadastros feitos na página de Clientes.
  const clients = readStorage(CLIENTS_KEY)

  // Salva junto com cada alteração. Se o armazenamento encher (geralmente
  // imagens de slides), a versão salva anteriormente continua intacta no
  // navegador e mostramos um aviso em vez de quebrar o app; remover
  // imagens/projetos libera espaço e o próximo salvamento volta a funcionar.
  function applyProjects(nextProjects) {
    setProjects(nextProjects)
    try {
      localStorage.setItem(PROJECTS_KEY, JSON.stringify(nextProjects))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
  }

  function applyLeads(nextLeads) {
    setLeads(nextLeads)
    try {
      localStorage.setItem(LEADS_KEY, JSON.stringify(nextLeads))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
  }

  // Importação de backup: grava clientes, projetos e leads juntos. Se não
  // couber no armazenamento, restaura os valores anteriores e avisa — nada
  // fica pela metade. nextLeads === null significa "backup antigo, sem o
  // campo leads": os leads atuais são preservados, nunca apagados.
  function importData(nextClients, nextProjects, nextLeads) {
    const previousClients = localStorage.getItem(CLIENTS_KEY)
    const previousProjects = localStorage.getItem(PROJECTS_KEY)
    const previousLeads = localStorage.getItem(LEADS_KEY)
    try {
      localStorage.setItem(CLIENTS_KEY, JSON.stringify(nextClients))
      localStorage.setItem(PROJECTS_KEY, JSON.stringify(nextProjects))
      if (nextLeads !== null) {
        localStorage.setItem(LEADS_KEY, JSON.stringify(nextLeads))
      }
    } catch {
      try {
        if (previousClients === null) localStorage.removeItem(CLIENTS_KEY)
        else localStorage.setItem(CLIENTS_KEY, previousClients)
        if (previousProjects === null) localStorage.removeItem(PROJECTS_KEY)
        else localStorage.setItem(PROJECTS_KEY, previousProjects)
        if (previousLeads === null) localStorage.removeItem(LEADS_KEY)
        else localStorage.setItem(LEADS_KEY, previousLeads)
      } catch {
        // Se nem restaurar couber, o aviso de armazenamento aparece.
        setStorageError(true)
      }
      return false
    }
    setProjects(nextProjects)
    if (nextLeads !== null) setLeads(nextLeads)
    setStorageError(false)
    return true
  }

  function clearData() {
    try {
      localStorage.removeItem(CLIENTS_KEY)
      localStorage.removeItem(PROJECTS_KEY)
      localStorage.removeItem(LEADS_KEY)
    } catch {
      // Sem acesso ao armazenamento, ao menos limpa a tela.
    }
    setProjects([])
    setLeads([])
    setEditingId(null)
    setStorageError(false)
  }

  const editingProject = projects.find(project => project.id === editingId) || null

  function createProject() {
    const now = new Date().toISOString()
    const project = {
      id: crypto.randomUUID(),
      title: 'Novo carrossel',
      clientId: clients[0]?.id || '',
      status: 'Rascunho',
      caption: '',
      slides: defaultSlides(),
      createdAt: now,
      updatedAt: now,
    }
    applyProjects([project, ...projects])
    setEditingId(project.id)
    toast('Carrossel criado — bora montar.')
  }

  function updateProject(updated) {
applyProjects(projects.map(project => (project.id === updated.id ? updated : project)))
  }

  function deleteProject(project) {
    if (!window.confirm(`Excluir o carrossel "${project.title || 'Sem título'}"? Essa ação não tem volta.`)) return
    applyProjects(projects.filter(item => item.id !== project.id))
    if (editingId === project.id) setEditingId(null)
  }

  function selectPage(item) {
    if (item === 'Novo carrossel') {
      createProject()
      return
    }
    setEditingId(null)
    setActive(item)
  }

  function clientName(project) {
    return clients.find(client => client.id === project.clientId)?.name || 'Sem cliente'
  }

  const todayLabel = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
    .format(new Date())
    .toUpperCase()

  const crm = leadMetrics(leads)
  const dueToday = dueLeads(leads)
  const completed = projects.filter(p => p.status === 'Concluído').length
  const inProgress = projects.filter(p => p.status === 'Em edição').length
  const sortedProjects = [...projects].sort(
    (a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0),
  )

  function renderProjectList(list) {
    if (list.length === 0) {
      return (
        <motion.div className="empty-state" variants={riseItem}>
          <motion.div
            className="empty-orbit"
            aria-hidden="true"
            animate={{ y: [0, -9, 0] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
          >
            <span className="empty-orbit-ring" />
            <img className="empty-orbit-core" src={`${import.meta.env.BASE_URL}favicon.png`} alt="" aria-hidden="true" />
            <span className="empty-orbit-dot" />
          </motion.div>
          <h3>Nenhum carrossel ainda.</h3>
          <p>
            {clients.length === 0
              ? 'Cadastre um cliente em Clientes para o editor nascer com a identidade da marca — ou crie o primeiro carrossel agora e associe depois.'
              : 'Crie o primeiro carrossel: ele abre direto no editor, já com capa, conteúdo e CTA.'}
          </p>
          <motion.button
            className="primary-button"
            onClick={createProject}
            whileTap={{ scale: 0.98 }}
          >
            <span>+</span> Criar primeiro carrossel
          </motion.button>
        </motion.div>
      )
    }

    return (
      <motion.div
        className="project-table"
        variants={staggerContainer}
        initial="hidden"
        animate="show"
      >
        <div className="table-heading">
          <span>PROJETO</span>
          <span>CLIENTE</span>
          <span>SLIDES</span>
          <span>STATUS</span>
          <span>ATUALIZADO</span>
          <span aria-hidden="true" />
        </div>
        {list.map(project => (
          <motion.div
            variants={riseItem}
            onMouseMove={spotlightMove}
            className="project-row spotlight"
            key={project.id}
            role="button"
            tabIndex={0}
            onClick={() => setEditingId(project.id)}
            onKeyDown={event => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                setEditingId(project.id)
              }
            }}
          >
            <div className="project-name">
              <div className="project-thumbnail">▤</div>
              <strong>{project.title || 'Sem título'}</strong>
            </div>
            <span className="client-name">{clientName(project)}</span>
            <span>{project.slides?.length || 0}</span>
            <span>
              <span className={`project-status ${statusClass(project.status)}`}>
                {project.status || 'Rascunho'}
              </span>
            </span>
            <span className="project-date">{formatDate(project.updatedAt || project.createdAt)}</span>
            <button
              type="button"
              className="project-delete"
              aria-label={`Excluir ${project.title || 'carrossel'}`}
              onClick={event => {
                event.stopPropagation()
                deleteProject(project)
              }}
            >
              Excluir
            </button>
          </motion.div>
        ))}
      </motion.div>
    )
  }

  function renderDashboard() {
    return (
      <motion.div
        className="page-content"
        variants={staggerContainer}
        initial="hidden"
        animate="show"
      >
        <motion.section className="welcome welcome-ambient" variants={riseItem}>
          <div className="ambient" aria-hidden="true">
            <span className="ambient-orbit" />
            <span className="ambient-halftone" />
          </div>
          <div className="welcome-copy">
            <div className="eyebrow">{todayLabel}</div>
            <h1>
              Seu estúdio{' '}
              <span className="grifo">
                <motion.span
                  className="grifo-bar"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ delay: 0.4, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                />
                <span className="grifo-text">criativo.</span>
              </span>
            </h1>
            <p>Do gancho ao PNG exportado em 1080×1350, na identidade de cada cliente.</p>
          </div>
          <motion.button
            className="primary-button"
            onClick={createProject}
            whileTap={{ scale: 0.98 }}
          >
            <span>+</span> Novo carrossel
          </motion.button>
        </motion.section>

        <motion.section className="stats-grid" variants={staggerContainer}>
          <motion.div
            className="stat-card spotlight"
            variants={riseItem}
            whileHover={{ y: -4 }}
            onMouseMove={spotlightMove}
          >
            <div className="stat-label">CARROSSÉIS <span>↗</span></div>
            <div className="stat-number">
              <CountUp value={projects.length} />
            </div>
            <div className="stat-foot">Projetos salvos neste navegador</div>
          </motion.div>
          <motion.div
            className="stat-card spotlight"
            variants={riseItem}
            whileHover={{ y: -4 }}
            onMouseMove={spotlightMove}
          >
            <div className="stat-label">CONCLUÍDOS <span>✓</span></div>
            <div className="stat-number">
              <CountUp value={completed} />
            </div>
            <div className="stat-foot">Prontos para publicar</div>
          </motion.div>
          <motion.div
            className="stat-card spotlight"
            variants={riseItem}
            whileHover={{ y: -4 }}
            onMouseMove={spotlightMove}
          >
            <div className="stat-label">EM EDIÇÃO <span>◷</span></div>
            <div className="stat-number">
              <CountUp value={inProgress} />
            </div>
            <div className="stat-foot">Projetos em andamento</div>
          </motion.div>
          <motion.div
            className="stat-card spotlight"
            variants={riseItem}
            whileHover={{ y: -4 }}
            onMouseMove={spotlightMove}
          >
            <div className="stat-label">CLIENTES <span>◈</span></div>
            <div className="stat-number">
              <CountUp value={clients.length} />
            </div>
            <div className="stat-foot">Marcas cadastradas</div>
          </motion.div>
        </motion.section>

        <motion.section className="crm-section" variants={riseItem}>
          <div className="section-header">
            <div>
              <div className="eyebrow">CRM · FOLLOW-UP</div>
              <h2>Follow-up de hoje</h2>
            </div>
            <button className="text-button" onClick={() => setActive('Leads')}>
              Abrir Leads <span className="btn-arrow">↗</span>
            </button>
          </div>

          <div className="stats-grid crm-stats">
            <div className="stat-card spotlight" onMouseMove={spotlightMove}>
              <div className="stat-label">LEADS NO FUNIL <span>◎</span></div>
              <div className="stat-number">
                <CountUp value={crm.inFunnel} />
              </div>
              <div className="stat-foot">Novo + Conversando + Proposta</div>
            </div>
            <div className="stat-card spotlight" onMouseMove={spotlightMove}>
              <div className="stat-label">EM NEGOCIAÇÃO <span>R$</span></div>
              <div className="stat-number stat-number-money">
                {formatMoney(crm.pipelineValue)}
              </div>
              <div className="stat-foot">Valor potencial do funil aberto</div>
            </div>
            <div className="stat-card spotlight" onMouseMove={spotlightMove}>
              <div className="stat-label">FOLLOW-UP HOJE <span>◷</span></div>
              <div className="stat-number">
                <CountUp value={crm.dueToday} />
              </div>
              <div className="stat-foot">Vencidos + vencendo hoje</div>
            </div>
            <div className="stat-card spotlight" onMouseMove={spotlightMove}>
              <div className="stat-label">CONVERSÃO DO MÊS <span>✓</span></div>
              <div className="stat-number">
                {crm.conversion === null ? '—' : `${crm.conversion}%`}
              </div>
              <div className="stat-foot">
                {crm.closedThisMonth} fechado(s) de {crm.createdThisMonth} lead(s) do mês
              </div>
            </div>
          </div>

          {dueToday.length > 0 ? (
            <div className="followup-list">
              {dueToday.map(lead => (
                <button
                  key={lead.id}
                  type="button"
                  className="followup-row"
                  onClick={() => setActive('Leads')}
                >
                  <span className="followup-name">
                    <strong>{lead.name}</strong>
                    <small>
                      {lead.stage}
                      {lead.origin ? ` · ${lead.origin}` : ''}
                      {lead.service ? ` · ${lead.service}` : ''}
                    </small>
                  </span>
                  <span
                    className={`followup-when ${followUpState(lead) === 'overdue' ? 'overdue' : 'today'}`}
                  >
                    {followUpState(lead) === 'overdue'
                      ? `VENCIDO HÁ ${overdueDays(lead)} ${overdueDays(lead) === 1 ? 'DIA' : 'DIAS'}`
                      : `HOJE · ${formatDateKey(lead.nextFollowUp)}`}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="followup-empty">
              {leads.length === 0
                ? 'Nenhum lead cadastrado ainda. Quando o primeiro comentário virar conversa, cadastra em Leads e o follow-up se organiza sozinho.'
                : 'Nada vencendo hoje. Funil em dia — próximo follow-up aparece aqui quando chegar a data.'}
            </div>
          )}
        </motion.section>

        <motion.section className="projects-section" variants={riseItem}>
          <div className="section-header">
            <div>
              <div className="eyebrow">SEU TRABALHO</div>
              <h2>Projetos recentes</h2>
            </div>
            {projects.length > 0 && (
              <button className="text-button" onClick={() => setActive('Meus carrosséis')}>
                Ver todos <span className="btn-arrow">↗</span>
              </button>
            )}
          </div>
          {renderProjectList(sortedProjects.slice(0, 5))}
        </motion.section>

        <motion.footer className="footer" variants={riseItem}>
          <span>MB CAROUSEL STUDIO © {new Date().getFullYear()}</span>
          <span>1080×1350 · PRONTO PRA POSTAR</span>
        </motion.footer>
      </motion.div>
    )
  }

  function renderMyCarousels() {
    return (
      <motion.div
        className="page-content"
        variants={staggerContainer}
        initial="hidden"
        animate="show"
      >
        <motion.section className="welcome" variants={riseItem}>
          <div>
            <div className="eyebrow">{todayLabel}</div>
            <h1>Meus carrosséis.</h1>
            <p>Clique num projeto para reabrir no editor. Tudo salva automaticamente.</p>
          </div>
          <motion.button
            className="primary-button"
            onClick={createProject}
            whileTap={{ scale: 0.98 }}
          >
            <span>+</span> Novo carrossel
          </motion.button>
        </motion.section>
        {renderProjectList(sortedProjects)}
      </motion.div>
    )
  }

  function renderPlaceholder() {
    return (
      <motion.div
        className="page-content"
        variants={staggerContainer}
        initial="hidden"
        animate="show"
      >
        <motion.section className="welcome" variants={riseItem}>
          <div>
            <div className="eyebrow">PRÓXIMA FASE</div>
            <h1>{active}.</h1>
          </div>
        </motion.section>
        <motion.div className="empty-state" variants={riseItem}>
          <motion.div
            className="empty-orbit"
            aria-hidden="true"
            animate={{ y: [0, -9, 0] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
          >
            <span className="empty-orbit-ring" />
            <img className="empty-orbit-core" src={`${import.meta.env.BASE_URL}favicon.png`} alt="" aria-hidden="true" />
            <span className="empty-orbit-dot" />
          </motion.div>
          <h3>Ainda não existe — e tá tudo bem.</h3>
          <p>{placeholderPages[active]}</p>
          <motion.button
            className="primary-button"
            onClick={createProject}
            whileTap={{ scale: 0.98 }}
          >
            <span>+</span> Criar carrossel
          </motion.button>
        </motion.div>
      </motion.div>
    )
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <img className="brand-mark" src={`${import.meta.env.BASE_URL}favicon.png`} alt="Logo MB" />
          <div>
            <div className="brand-name">CAROUSEL STUDIO</div>
            <div className="brand-subtitle">BY MB DESIGN</div>
          </div>
        </div>

        <motion.button className="new-button" onClick={createProject} whileTap={{ scale: 0.98 }}>
          <span>+</span> Criar carrossel
        </motion.button>

        <nav className="navigation">
          {navigation.map(group => (
            <div className="nav-group" key={group.label}>
              <div className="nav-heading">{group.label}</div>
              {group.items.map(item => {
                const isActive = active === item && !editingProject
                return (
                  <button
                    key={item}
                    onClick={() => selectPage(item)}
                    className={`nav-item ${isActive ? 'active' : ''}`}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    {isActive && (
                      <motion.span
                        className="nav-pill"
                        layoutId="nav-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      />
                    )}
                    <span className="nav-icon">{icons[item]}</span>
                    <span className="nav-label">{item}</span>
                    {item === 'Leads' && crm.dueToday > 0 && (
                      <span
                        className="nav-badge"
                        aria-label={`${crm.dueToday} follow-up(s) para hoje`}
                      >
                        {crm.dueToday}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="plan-card">
            <div className="plan-title">Workspace local</div>
            <div className="plan-description">
              Clientes, projetos e leads ficam salvos neste navegador. Faça backup em Configurações para não perder nada.
            </div>
          </div>
          <div className="profile">
            <div className="avatar">MB</div>
            <div>
              <strong>MB Design</strong>
              <small>Administrador</small>
            </div>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> {editingProject ? 'Editor' : active}
          </div>
          <div className="topbar-right">
            <span className="status-dot" /> Salvamento automático
            <div className="top-avatar">MB</div>
          </div>
        </header>

        <AnimatePresence>
          {storageError && (
            <motion.div
              className="storage-warning"
              role="alert"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
            O armazenamento do navegador encheu e a última alteração não foi salva.
            Exporte os PNGs importantes e remova imagens de slides ou projetos antigos
              para liberar espaço — o que já estava salvo continua intacto.
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          <motion.div
            key={editingProject ? `editor-${editingProject.id}` : active}
            className="page-transition"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {editingProject ? (
          <Editor
            key={editingProject.id}
            project={editingProject}
            clients={clients}
            onChange={updateProject}
            onBack={() => {
              setEditingId(null)
              setActive('Meus carrosséis')
            }}
            onGoClients={() => {
              setEditingId(null)
              setActive('Clientes')
            }}
          />
        ) : active === 'Clientes' ? (
          <Clients />
        ) : active === 'Leads' ? (
          <Leads
            leads={leads}
            onChangeLeads={applyLeads}
            onGoClients={() => setActive('Clientes')}
          />
        ) : active === 'Configurações' ? (
          <Settings
            clients={clients}
            projects={projects}
            leads={leads}
            onImportData={importData}
            onClearData={clearData}
          />
        ) : active === 'Dashboard' ? (
          renderDashboard()
        ) : active === 'Meus carrosséis' ? (
          renderMyCarousels()
            ) : (
              renderPlaceholder()
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  )
}

function App() {
  return (
    <MotionConfig reducedMotion="user">
      <FeedbackProvider>
        <AppShell />
      </FeedbackProvider>
    </MotionConfig>
  )
}

export default App