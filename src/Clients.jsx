
import { useEffect, useState } from 'react'
import './Clients.css'

const STORAGE_KEY = 'mb-carousel-clients'

const emptyClient = {
  name: '',
  instagram: '',
  niche: '',
  primaryColor: '#111111',
  secondaryColor: '#E8E5DF',
  font: 'Inter',
  tone: '',
  audience: '',
  notes: '',
  logo: '',
}

function Clients() {
  const [clients, setClients] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []
    } catch {
      return []
    }
  })

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [search, setSearch] = useState('')
  const [form, setForm] = useState(emptyClient)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clients))
  }, [clients])

  function openNew() {
    setEditingId(null)
    setForm(emptyClient)
    setModalOpen(true)
  }

  function openEdit(client) {
    setEditingId(client.id)
    setForm({ ...emptyClient, ...client })
    setModalOpen(true)
  }

  function updateField(field, value) {
    setForm(previous => ({ ...previous, [field]: value }))
  }

  function handleLogo(event) {
    const file = event.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      alert('Selecione um arquivo de imagem.')
      return
    }

    if (file.size > 1024 * 1024) {
      alert('A imagem deve ter no máximo 1 MB.')
      return
    }

    const reader = new FileReader()
    reader.onload = () => updateField('logo', reader.result)
    reader.readAsDataURL(file)
  }

  function saveClient(event) {
    event.preventDefault()

    if (!form.name.trim()) return

    if (editingId) {
      setClients(previous =>
        previous.map(client =>
          client.id === editingId
            ? { ...form, id: editingId }
            : client
        )
      )
    } else {
      setClients(previous => [
        ...previous,
        { ...form, id: crypto.randomUUID(), createdAt: new Date().toISOString() },
      ])
    }

    setModalOpen(false)
    setForm(emptyClient)
  }

  function deleteClient(id) {
    if (!window.confirm('Deseja realmente excluir este cliente?')) return
    setClients(previous => previous.filter(client => client.id !== id))
  }

  const filteredClients = clients.filter(client =>
    `${client.name} ${client.instagram} ${client.niche}`
      .toLowerCase()
      .includes(search.toLowerCase())
  )

  return (
    <div className="clients-page">
      <div className="clients-heading">
        <div>
          <div className="eyebrow">GESTÃO DE CONTAS</div>
          <h1>Seus clientes.</h1>
          <p>Organize marcas, identidades visuais e diretrizes criativas.</p>
        </div>

        <button className="primary-button" onClick={openNew}>
          + Novo cliente
        </button>
      </div>

      <div className="clients-overview">
        <div className="client-metric">
          <span>CLIENTES CADASTRADOS</span>
          <strong>{String(clients.length).padStart(2, '0')}</strong>
          <small>Contas no seu workspace</small>
        </div>
        <div className="client-metric">
          <span>IDENTIDADES VISUAIS</span>
          <strong>{String(clients.length).padStart(2, '0')}</strong>
          <small>Perfis de marca cadastrados</small>
        </div>
        <div className="client-metric">
          <span>SEGMENTOS</span>
          <strong>{new Set(clients.map(c => c.niche).filter(Boolean)).size.toString().padStart(2, '0')}</strong>
          <small>Nichos atendidos</small>
        </div>
      </div>

      <div className="clients-toolbar">
        <div>
          <h2>Carteira de clientes</h2>
          <span>{clients.length} marcas cadastradas</span>
        </div>
        <input
          className="client-search"
          placeholder="Buscar cliente..."
          value={search}
          onChange={event => setSearch(event.target.value)}
        />
      </div>

      {filteredClients.length > 0 ? (
        <div className="clients-grid">
          {filteredClients.map(client => (
            <article className="client-card" key={client.id}>
              <div className="client-card-top">
                <div className="client-logo">
                  {client.logo
                    ? <img src={client.logo} alt={`Logo ${client.name}`} />
                    : <span>{client.name.slice(0, 2).toUpperCase()}</span>}
                </div>
                <button className="client-edit" onClick={() => openEdit(client)}>
                  Editar ↗
                </button>
              </div>

              <h3>{client.name}</h3>
              <p className="client-instagram">{client.instagram || 'Instagram não informado'}</p>

              <span className="client-niche">
                {client.niche || 'Segmento não definido'}
              </span>

              <div className="client-colors">
                <div>
                  <span style={{ background: client.primaryColor }} />
                  <span style={{ background: client.secondaryColor }} />
                </div>
                <small>{client.font}</small>
              </div>

              <div className="client-card-footer">
                <button onClick={() => openEdit(client)}>Identidade visual</button>
                <button className="delete-client" onClick={() => deleteClient(client.id)}>Excluir</button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="clients-empty">
          <div className="empty-symbol">◈</div>
          <h3>{search ? 'Nenhum resultado encontrado.' : 'Sua carteira começa aqui.'}</h3>
          <p>
            {search
              ? 'Tente pesquisar por outro nome ou segmento.'
              : 'Cadastre seu primeiro cliente e configure a identidade visual da marca.'}
          </p>
          {!search && (
            <button className="primary-button" onClick={openNew}>
              + Cadastrar primeiro cliente
            </button>
          )}
        </div>
      )}

      {modalOpen && (
        <div className="client-modal-overlay" onMouseDown={event => {
          if (event.target === event.currentTarget) setModalOpen(false)
        }}>
          <form className="client-modal" onSubmit={saveClient}>
            <div className="modal-header">
              <div>
                <div className="eyebrow">WORKSPACE / CLIENTES</div>
                <h2>{editingId ? 'Editar cliente' : 'Novo cliente'}</h2>
              </div>
              <button type="button" className="modal-close" onClick={() => setModalOpen(false)}>×</button>
            </div>

            <div className="modal-body">
              <div className="form-section-title">01 — INFORMAÇÕES DA MARCA</div>

              <div className="logo-upload">
                <div className="logo-preview">
                  {form.logo
                    ? <img src={form.logo} alt="Prévia da logo" />
                    : <span>LOGO</span>}
                </div>
                <div>
                  <label className="upload-button">
                    Enviar logotipo
                    <input type="file" accept="image/*" onChange={handleLogo} hidden />
                  </label>
                  <small>PNG, JPG ou WebP · Máximo 1 MB</small>
                </div>
                {form.logo && (
                  <button type="button" className="remove-logo" onClick={() => updateField('logo', '')}>Remover</button>
                )}
              </div>

              <div className="form-grid">
                <label className="form-field full">
                  Nome da marca *
                  <input required value={form.name} onChange={e => updateField('name', e.target.value)} placeholder="Ex.: Clínica Aurora" />
                </label>
                <label className="form-field">
                  Instagram
                  <input value={form.instagram} onChange={e => updateField('instagram', e.target.value)} placeholder="@nomedamarca" />
                </label>
                <label className="form-field">
                  Segmento / nicho
                  <input value={form.niche} onChange={e => updateField('niche', e.target.value)} placeholder="Ex.: Estética" />
                </label>
              </div>

              <div className="form-section-title">02 — IDENTIDADE VISUAL</div>

              <div className="form-grid">
                <label className="form-field">
                  Cor de destaque
                  <div className="color-input">
                    <input type="color" value={form.primaryColor} onChange={e => updateField('primaryColor', e.target.value)} />
                    <span>{form.primaryColor.toUpperCase()}</span>
                  </div>
                </label>
                <label className="form-field">
                  Cor de fundo
                  <div className="color-input">
                    <input type="color" value={form.secondaryColor} onChange={e => updateField('secondaryColor', e.target.value)} />
                    <span>{form.secondaryColor.toUpperCase()}</span>
                  </div>
                </label>
                <label className="form-field full">
                  Tipografia preferencial
                  <select value={form.font} onChange={e => updateField('font', e.target.value)}>
                    <option>Syne</option>
                    <option>Inter</option>
                    <option>Space Grotesk</option>
                    <option>DM Sans</option>
                    <option>Manrope</option>
                    <option>Playfair Display</option>
                    <option>Instrument Serif</option>
                    <option>Archivo</option>
                    <option>Montserrat</option>
                  </select>
                </label>
              </div>

              <div className="form-section-title">03 — DIRETRIZES DE CONTEÚDO</div>

              <div className="form-grid">
                <label className="form-field full">
                  Tom de voz
                  <input value={form.tone} onChange={e => updateField('tone', e.target.value)} placeholder="Ex.: Sofisticado, acolhedor e profissional" />
                </label>
                <label className="form-field full">
                  Público-alvo
                  <textarea value={form.audience} onChange={e => updateField('audience', e.target.value)} placeholder="Descreva para quem a marca comunica..." rows={2} />
                </label>
                <label className="form-field full">
                  Observações e referências
                  <textarea value={form.notes} onChange={e => updateField('notes', e.target.value)} placeholder="Restrições, referências visuais, preferências e detalhes importantes..." rows={3} />
                </label>
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="cancel-button" onClick={() => setModalOpen(false)}>Cancelar</button>
              <button type="submit" className="primary-button">Salvar cliente</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default Clients