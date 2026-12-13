
import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import './Clients.css'
import { CountUp } from './feedback'
import { riseItem, spotlightMove, staggerContainer, useFeedback } from './anim'
import { FONT_OPTIONS, compressLogoFile, fontStack } from './identity'

const emptyClient = {
  name: '',
  instagram: '',
  niche: '',
  primaryColor: '#111111',
  secondaryColor: '#E8E5DF',
  textColor: '',
  font: 'Syne',
  titleFont: 'Syne',
  bodyFont: 'Inter',
  tone: '',
  audience: '',
  notes: '',
  logo: '',
  logoUrl: '',
}

function Clients({ clients, onChangeClients, onOpenNotes, onOpenIdentity, focusItem }) {
  const { toast } = useFeedback()
  const setClients = onChangeClients

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [search, setSearch] = useState('')
  const [form, setForm] = useState(emptyClient)

  // Busca global: abre o cliente achado já no cadastro.
  const [handledFocusNonce, setHandledFocusNonce] = useState(null)
  if (focusItem?.type === 'client' && focusItem.nonce !== handledFocusNonce) {
    setHandledFocusNonce(focusItem.nonce)
    const client = clients.find(item => item.id === focusItem.id)
    if (client) {
      setSearch('')
      openEdit(client)
    }
  }

  function openNew() {
    setEditingId(null)
    setForm(emptyClient)
    setModalOpen(true)
  }

  function openEdit(client) {
    setEditingId(client.id)
    // Normaliza os campos novos da identidade (v13) sem apagar nada do
    // cadastro antigo: logoUrl espelha logo, fontes têm padrão seguro.
    setForm({
      ...emptyClient,
      ...client,
      textColor: client.textColor || '',
      titleFont: client.titleFont || 'Syne',
      bodyFont: client.bodyFont || 'Inter',
      logo: client.logoUrl || client.logo || '',
      logoUrl: client.logoUrl || client.logo || '',
    })
    setModalOpen(true)
  }

  function updateField(field, value) {
    setForm(previous => ({ ...previous, [field]: value }))
  }

  async function handleLogo(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      // Comprimida com teto (v13): a logo entra leve no cadastro/nuvem.
      const dataUrl = await compressLogoFile(file)
      setForm(previous => ({ ...previous, logo: dataUrl, logoUrl: dataUrl }))
    } catch (logoError) {
      alert(logoError.message || 'Não consegui processar essa logo. Tenta outra.')
    }
  }

  function saveClient(event) {
    event.preventDefault()

    if (!form.name.trim()) return

    // font espelha a fonte de título e logoUrl espelha logo (retrocompat).
    const normalized = { ...form, font: form.titleFont, logoUrl: form.logo }
    if (editingId) {
      setClients(previous =>
        previous.map(client =>
          client.id === editingId
            ? { ...normalized, id: editingId }
            : client
        )
      )
    } else {
      setClients(previous => [
        ...previous,
        { ...normalized, id: crypto.randomUUID(), createdAt: new Date().toISOString() },
      ])
    }

    setModalOpen(false)
    setForm(emptyClient)
    toast(editingId ? 'Cliente atualizado.' : 'Cliente cadastrado.')
  }

  function deleteClient(id) {
    if (!window.confirm('Deseja realmente excluir este cliente?')) return
    setClients(previous => previous.filter(client => client.id !== id))
    toast('Cliente excluído.')
  }

  const filteredClients = clients.filter(client =>
    `${client.name} ${client.instagram} ${client.niche}`
      .toLowerCase()
      .includes(search.toLowerCase())
  )

  return (
    <motion.div
      className="clients-page"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      <motion.div className="clients-heading" variants={riseItem}>
        <div>
          <div className="eyebrow">GESTÃO DE CONTAS</div>
          <h1>Seus clientes.</h1>
          <p>Organize marcas, identidades visuais e diretrizes criativas.</p>
        </div>

        <motion.button className="primary-button" onClick={openNew} whileTap={{ scale: 0.98 }}>
          + Novo cliente
        </motion.button>
      </motion.div>

      <motion.div className="clients-overview" variants={staggerContainer}>
        <motion.div className="client-metric spotlight" variants={riseItem} onMouseMove={spotlightMove}>
          <span>CLIENTES CADASTRADOS</span>
          <strong>
            <CountUp value={clients.length} />
          </strong>
          <small>Contas no seu workspace</small>
        </motion.div>
        <motion.div className="client-metric spotlight" variants={riseItem} onMouseMove={spotlightMove}>
          <span>IDENTIDADES VISUAIS</span>
          <strong>
            <CountUp value={clients.length} />
          </strong>
          <small>Perfis de marca cadastrados</small>
        </motion.div>
        <motion.div className="client-metric spotlight" variants={riseItem} onMouseMove={spotlightMove}>
          <span>SEGMENTOS</span>
          <strong>
            <CountUp value={new Set(clients.map(c => c.niche).filter(Boolean)).size} />
          </strong>
          <small>Nichos atendidos</small>
        </motion.div>
      </motion.div>

      <motion.div className="clients-toolbar" variants={riseItem}>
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
      </motion.div>

      {filteredClients.length > 0 ? (
        <motion.div className="clients-grid" variants={staggerContainer}>
          {filteredClients.map(client => (
            <motion.article
              className="client-card spotlight"
              key={client.id}
              variants={riseItem}
              whileHover={{ y: -4 }}
              onMouseMove={spotlightMove}
            >
              <div className="client-card-top">
                <div className="client-logo">
                  {client.logoUrl || client.logo
                    ? <img src={client.logoUrl || client.logo} alt={`Logo ${client.name}`} />
                    : <span>{client.name.slice(0, 2).toUpperCase()}</span>}
                </div>
                <button className="client-edit" onClick={() => openEdit(client)}>
                  Editar <span className="btn-arrow">↗</span>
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
                  {client.textColor && <span style={{ background: client.textColor }} />}
                </div>
                <small>{client.titleFont || 'Syne'} + {client.bodyFont || 'Inter'}</small>
              </div>

              <div className="client-card-footer">
                <button onClick={() => (onOpenIdentity ? onOpenIdentity(client.id) : openEdit(client))}>Identidade visual</button>
                <button onClick={() => onOpenNotes?.(client.id)}>Notas</button>
                <button className="delete-client" onClick={() => deleteClient(client.id)}>Excluir</button>
              </div>
            </motion.article>
          ))}
        </motion.div>
      ) : (
        <motion.div className="clients-empty" variants={riseItem}>
          <motion.div
            className="empty-orbit"
            aria-hidden="true"
            animate={{ y: [0, -9, 0] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
          >
            <span className="empty-orbit-ring" />
            <span className="empty-orbit-core">MB</span>
            <span className="empty-orbit-dot" />
          </motion.div>
          <h3>{search ? 'Nenhum resultado encontrado.' : 'Sua carteira começa aqui.'}</h3>
          <p>
            {search
              ? 'Tente pesquisar por outro nome ou segmento.'
              : 'Cadastre seu primeiro cliente e configure a identidade visual da marca.'}
          </p>
          {!search && (
            <motion.button
              className="primary-button"
              onClick={openNew}
              whileTap={{ scale: 0.98 }}
            >
              + Cadastrar primeiro cliente
            </motion.button>
          )}
        </motion.div>
      )}

      <AnimatePresence>
        {modalOpen && (
          <motion.div
            className="client-modal-overlay"
            onMouseDown={event => {
              if (event.target === event.currentTarget) setModalOpen(false)
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            <motion.form
              className="client-modal"
              onSubmit={saveClient}
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ type: 'spring', stiffness: 340, damping: 30 }}
            >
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
                  <small>PNG, JPG, WebP ou SVG · comprimida automaticamente</small>
                </div>
                {form.logo && (
                  <button type="button" className="remove-logo" onClick={() => setForm(previous => ({ ...previous, logo: '', logoUrl: '' }))}>Remover</button>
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
                <label className="form-field">
                  Cor de texto
                  <div className="color-input">
                    <input
                      type="color"
                      value={form.textColor || '#F2F0EB'}
                      onChange={e => updateField('textColor', e.target.value)}
                    />
                    <span>{form.textColor ? form.textColor.toUpperCase() : 'AUTOMÁTICA'}</span>
                  </div>
                  {form.textColor && (
                    <button type="button" className="remove-logo" onClick={() => updateField('textColor', '')}>
                      Voltar pra automática
                    </button>
                  )}
                </label>
                <label className="form-field">
                  Fonte de título
                  <select
                    value={form.titleFont}
                    onChange={e => updateField('titleFont', e.target.value)}
                    style={{ fontFamily: fontStack(form.titleFont) }}
                  >
                    {FONT_OPTIONS.map(font => (
                      <option key={font} value={font} style={{ fontFamily: fontStack(font) }}>{font}</option>
                    ))}
                  </select>
                </label>
                <label className="form-field">
                  Fonte de texto
                  <select
                    value={form.bodyFont}
                    onChange={e => updateField('bodyFont', e.target.value)}
                    style={{ fontFamily: fontStack(form.bodyFont) }}
                  >
                    {FONT_OPTIONS.map(font => (
                      <option key={font} value={font} style={{ fontFamily: fontStack(font) }}>{font}</option>
                    ))}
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
              <motion.button type="submit" className="primary-button" whileTap={{ scale: 0.98 }}>
                Salvar cliente
              </motion.button>
            </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

export default Clients