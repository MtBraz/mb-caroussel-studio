import { useState } from 'react'
import './App.css'
import Clients from './Clients'
import Editor from './Editor'
import Settings from './Settings'

const CLIENTS_KEY = 'mb-carousel-clients'
const PROJECTS_KEY = 'mb-carousel-projects'

const navigation = [
  { label: 'Workspace', items: ['Dashboard', 'Meus carrosséis', 'Clientes'] },
  { label: 'Criação', items: ['Novo carrossel', 'Biblioteca de templates', 'Identidade visual'] },
  { label: 'Sistema', items: ['Configurações'] },
]

const icons = {
  Dashboard: '◫',
  'Meus carrosséis': '▤',
  Clientes: '♙',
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

function App() {
  const [active, setActive] = useState('Dashboard')
  const [projects, setProjects] = useState(() => readStorage(PROJECTS_KEY))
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

  // Importação de backup: grava clientes e projetos juntos. Se não couber
  // no armazenamento, restaura os valores anteriores e avisa — nada fica
  // pela metade.
  function importData(nextClients, nextProjects) {
    const previousClients = localStorage.getItem(CLIENTS_KEY)
    const previousProjects = localStorage.getItem(PROJECTS_KEY)
    try {
      localStorage.setItem(CLIENTS_KEY, JSON.stringify(nextClients))
      localStorage.setItem(PROJECTS_KEY, JSON.stringify(nextProjects))
    } catch {
      try {
        if (previousClients === null) localStorage.removeItem(CLIENTS_KEY)
        else localStorage.setItem(CLIENTS_KEY, previousClients)
        if (previousProjects === null) localStorage.removeItem(PROJECTS_KEY)
        else localStorage.setItem(PROJECTS_KEY, previousProjects)
      } catch {
        // Se nem restaurar couber, o aviso de armazenamento aparece.
        setStorageError(true)
      }
      return false
    }
    setProjects(nextProjects)
    setStorageError(false)
    return true
  }

  function clearData() {
    try {
      localStorage.removeItem(CLIENTS_KEY)
      localStorage.removeItem(PROJECTS_KEY)
    } catch {
      // Sem acesso ao armazenamento, ao menos limpa a tela.
    }
    setProjects([])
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

  const completed = projects.filter(p => p.status === 'Concluído').length
  const inProgress = projects.filter(p => p.status === 'Em edição').length
  const sortedProjects = [...projects].sort(
    (a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0),
  )

  function renderProjectList(list) {
    if (list.length === 0) {
      return (
        <div className="empty-state">
          <div className="empty-symbol">▤</div>
          <h3>Nenhum carrossel ainda.</h3>
          <p>
            {clients.length === 0
              ? 'Cadastre um cliente em Clientes para o editor nascer com a identidade da marca — ou crie o primeiro carrossel agora e associe depois.'
              : 'Crie o primeiro carrossel: ele abre direto no editor, já com capa, conteúdo e CTA.'}
          </p>
          <button className="primary-button" onClick={createProject}>
            <span>+</span> Criar primeiro carrossel
          </button>
        </div>
      )
    }

    return (
      <div className="project-table">
        <div className="table-heading">
          <span>PROJETO</span>
          <span>CLIENTE</span>
          <span>SLIDES</span>
          <span>STATUS</span>
          <span>ATUALIZADO</span>
          <span aria-hidden="true" />
        </div>
        {list.map(project => (
          <div
            className="project-row"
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
          </div>
        ))}
      </div>
    )
  }

  function renderDashboard() {
    return (
      <div className="page-content">
        <section className="welcome">
          <div>
            <div className="eyebrow">{todayLabel}</div>
            <h1>Seu estúdio criativo.</h1>
            <p>Do gancho ao PNG exportado em 1080×1350, na identidade de cada cliente.</p>
          </div>
          <button className="primary-button" onClick={createProject}>
            <span>+</span> Novo carrossel
          </button>
        </section>

        <section className="stats-grid">
          <div className="stat-card">
            <div className="stat-label">CARROSSÉIS <span>↗</span></div>
            <div className="stat-number">{String(projects.length).padStart(2, '0')}</div>
            <div className="stat-foot">Projetos salvos neste navegador</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">CONCLUÍDOS <span>✓</span></div>
            <div className="stat-number">{String(completed).padStart(2, '0')}</div>
            <div className="stat-foot">Prontos para publicar</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">EM EDIÇÃO <span>◷</span></div>
            <div className="stat-number">{String(inProgress).padStart(2, '0')}</div>
            <div className="stat-foot">Projetos em andamento</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">CLIENTES <span>◈</span></div>
            <div className="stat-number">{String(clients.length).padStart(2, '0')}</div>
            <div className="stat-foot">Marcas cadastradas</div>
          </div>
        </section>

        <section className="projects-section">
          <div className="section-header">
            <div>
              <div className="eyebrow">SEU TRABALHO</div>
              <h2>Projetos recentes</h2>
            </div>
            {projects.length > 0 && (
              <button className="text-button" onClick={() => setActive('Meus carrosséis')}>
                Ver todos ↗
              </button>
            )}
          </div>
          {renderProjectList(sortedProjects.slice(0, 5))}
        </section>

        <footer className="footer">
          <span>MB CAROUSEL STUDIO © {new Date().getFullYear()}</span>
          <span>1080×1350 · PRONTO PRA POSTAR</span>
        </footer>
      </div>
    )
  }

  function renderMyCarousels() {
    return (
      <div className="page-content">
        <section className="welcome">
          <div>
            <div className="eyebrow">{todayLabel}</div>
            <h1>Meus carrosséis.</h1>
            <p>Clique num projeto para reabrir no editor. Tudo salva automaticamente.</p>
          </div>
          <button className="primary-button" onClick={createProject}>
            <span>+</span> Novo carrossel
          </button>
        </section>
        {renderProjectList(sortedProjects)}
      </div>
    )
  }

  function renderPlaceholder() {
    return (
      <div className="page-content">
        <section className="welcome">
          <div>
            <div className="eyebrow">PRÓXIMA FASE</div>
            <h1>{active}.</h1>
          </div>
        </section>
        <div className="empty-state">
          <div className="empty-symbol">◈</div>
          <h3>Ainda não existe — e tá tudo bem.</h3>
          <p>{placeholderPages[active]}</p>
          <button className="primary-button" onClick={createProject}>
            <span>+</span> Criar carrossel
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">MB</div>
          <div>
            <div className="brand-name">CAROUSEL STUDIO</div>
            <div className="brand-subtitle">BY MB DESIGN</div>
          </div>
        </div>

        <button className="new-button" onClick={createProject}>
          <span>+</span> Criar carrossel
        </button>

        <nav className="navigation">
          {navigation.map(group => (
            <div className="nav-group" key={group.label}>
              <div className="nav-heading">{group.label}</div>
              {group.items.map(item => (
                <button
                  key={item}
                  onClick={() => selectPage(item)}
                  className={`nav-item ${active === item && !editingProject ? 'active' : ''}`}
                >
                  <span className="nav-icon">{icons[item]}</span>
                  {item}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="plan-card">
            <div className="plan-title">Workspace local</div>
            <div className="plan-description">
              Clientes e projetos ficam salvos neste navegador. Faça backup em Configurações para não perder nada.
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

        {storageError && (
          <div className="storage-warning" role="alert">
            O armazenamento do navegador encheu e a última alteração não foi salva.
            Exporte os PNGs importantes e remova imagens de slides ou projetos antigos
            para liberar espaço — o que já estava salvo continua intacto.
          </div>
        )}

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
        ) : active === 'Configurações' ? (
          <Settings
            clients={clients}
            projects={projects}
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
      </main>
    </div>
  )
}

export default App
