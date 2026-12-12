
import { useState } from 'react'
import './App.css'
import Clients from './Clients'

const initialProjects = [
  { id: 1, name: 'O poder de uma boa identidade visual', client: 'MB Design', slides: 8, status: 'Concluído', date: '12 dez, 2026' },
  { id: 2, name: '5 erros que afastam seus clientes', client: 'Projeto demonstração', slides: 7, status: 'Em edição', date: '11 dez, 2026' },
  { id: 3, name: 'Como vender mais pelo Instagram', client: 'Projeto demonstração', slides: 9, status: 'Rascunho', date: '10 dez, 2026' },
]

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

function App() {
  const [active, setActive] = useState('Dashboard')
  const [projects, setProjects] = useState(initialProjects)

  function createProject() {
    const name = prompt('Qual será o tema do novo carrossel?')
    if (!name?.trim()) return

    const project = {
      id: Date.now(),
      name: name.trim(),
      client: 'MB Design',
      slides: 0,
      status: 'Rascunho',
      date: new Date().toLocaleDateString('pt-BR'),
    }

    setProjects(previous => [project, ...previous])
    setActive('Meus carrosséis')
  }

  function selectPage(item) {
    if (item === 'Novo carrossel') {
      createProject()
      return
    }
    setActive(item)
  }

  const completed = projects.filter(p => p.status === 'Concluído').length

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
                  className={`nav-item ${active === item ? 'active' : ''}`}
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
            <div className="plan-title">Seu espaço criativo</div>
            <div className="plan-description">Seus projetos, clientes e ideias em um só lugar.</div>
            <div className="plan-line"><span /></div>
            <small>Workspace local</small>
          </div>
          <div className="profile">
            <div className="avatar">MB</div>
            <div>
              <strong>MB Design</strong>
              <small>Administrador</small>
            </div>
            <span className="profile-menu">•••</span>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">Workspace <span>/</span> {active}</div>
          <div className="topbar-right">
            <span className="status-dot" /> Sistema operacional
            <div className="top-avatar">MB</div>
          </div>
        </header>

        {active === 'Clientes' ? <Clients /> : <div className="page-content">
          <section className="welcome">
            <div>
              <div className="eyebrow">QUINTA-FEIRA, 12 DE DEZEMBRO</div>
              <h1>{active === 'Dashboard' ? 'Seu estúdio criativo.' : active}</h1>
              <p>Transforme ideias em conteúdos que merecem atenção.</p>
            </div>
            <button className="primary-button" onClick={createProject}>
              <span>+</span> Novo carrossel
            </button>
          </section>

          <section className="hero-card">
            <div className="hero-copy">
              <div className="hero-tag">MB DESIGN · CREATIVE WORKSPACE</div>
              <h2>Ideias extraordinárias.<br /><span>Design memorável.</span></h2>
              <p>Seu processo de criação de conteúdo, do primeiro insight à publicação final.</p>
              <button className="hero-button" onClick={createProject}>
                Começar um projeto <span>↗</span>
              </button>
            </div>
            <div className="hero-art">
              <div className="art-orbit orbit-one" />
              <div className="art-orbit orbit-two" />
              <div className="art-object">M</div>
              <div className="art-caption">CREATE<br />WITHOUT LIMITS.</div>
            </div>
            <div className="hero-index">01 — 04</div>
          </section>

          <section className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">TOTAL DE PROJETOS <span>↗</span></div>
              <div className="stat-number">{projects.length.toString().padStart(2, '0')}</div>
              <div className="stat-foot">Projetos no workspace</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">CONCLUÍDOS <span>✓</span></div>
              <div className="stat-number">{completed.toString().padStart(2, '0')}</div>
              <div className="stat-foot">Prontos para publicação</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">EM PRODUÇÃO <span>◷</span></div>
              <div className="stat-number">{projects.filter(p => p.status === 'Em edição').length.toString().padStart(2, '0')}</div>
              <div className="stat-foot">Projetos em andamento</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">CLIENTES <span>◈</span></div>
              <div className="stat-number">01</div>
              <div className="stat-foot">Workspace inicial</div>
            </div>
          </section>

          <section className="projects-section">
            <div className="section-header">
              <div>
                <div className="eyebrow">SEU TRABALHO</div>
                <h2>Projetos recentes</h2>
              </div>
              <button className="text-button" onClick={() => setActive('Meus carrosséis')}>Ver todos ↗</button>
            </div>

            <div className="project-table">
              <div className="table-heading">
                <span>PROJETO</span>
                <span>CLIENTE</span>
                <span>SLIDES</span>
                <span>STATUS</span>
                <span>DATA</span>
              </div>
              {projects.map(project => (
                <div className="project-row" key={project.id}>
                  <div className="project-name">
                    <div className="project-thumbnail">✳</div>
                    <strong>{project.name}</strong>
                  </div>
                  <span className="client-name">{project.client}</span>
                  <span>{project.slides || '—'}</span>
                  <span><span className={`project-status ${project.status.toLowerCase().replace(' ', '-')}`}>{project.status}</span></span>
                  <span className="project-date">{project.date}</span>
                </div>
              ))}
              {projects.length === 0 && <div className="empty-state">Nenhum projeto criado ainda.</div>}
            </div>
          </section>

          <footer className="footer">
            <span>MB CAROUSEL STUDIO © 2026</span>
            <span>DESIGNED FOR CREATIVITY.</span>
          </footer>
        </div>}
      </main>
    </div>
  )
}

export default App