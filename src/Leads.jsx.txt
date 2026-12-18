import { useMemo, useState } from 'react'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import './Leads.css'
import './Captacao.css'
import { CountUp } from './feedback'
import { riseItem, spotlightMove, staggerContainer, useFeedback } from './anim'
import {
  OPEN_STAGES,
  clientFromLead,
  findClientForLead,
  ORIGINS,
  STAGES,
  addDaysKey,
  applyStageChange,
  followUpState,
  formatDateKey,
  formatMoney,
  leadMetrics,
  overdueDays,
  registerContact,
  whatsappLink,
} from './leads'
import { financeSuggestions, hasTransactionForLead } from './finance'
import {
  PROXIMAS_ACOES,
  TIPOS_RESPOSTA,
  ehLeadCaptacao,
  fraseDoKit,
  marcarAudioEnviado,
  marcarRespondeu,
} from './captacao'

function emptyForm() {
  return {
    name: '',
    whatsapp: '',
    instagram: '',
    origin: 'SINAIS',
    originCustom: '',
    service: '',
    value: '',
    notes: '',
    stage: 'Novo',
    nextFollowUp: addDaysKey(2),
  }
}

function Leads({ leads, clients, onChangeLeads, onAddClient, onGoClients, onCreateProposal, transactions = [], onLaunchFinance, onGoFinance, focusItem, kitPhrases = {}, onNaoAbordar }) {
  const { toast, confetti } = useFeedback()
  const [search, setSearch] = useState('')
  const [originFilter, setOriginFilter] = useState('Todas')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [dragOverStage, setDragOverStage] = useState('')
  // Captação (v22): painel "Respondeu" aberto em um card por vez.
  const [respondeuId, setRespondeuId] = useState(null)
  const [tipoResposta, setTipoResposta] = useState('')
  const [proximaAcao, setProximaAcao] = useState('')
  const [roteiroAbertoId, setRoteiroAbertoId] = useState(null)

  const metrics = leadMetrics(leads)

  const originOptions = useMemo(() => {
    const found = new Set(leads.map(lead => lead.origin).filter(Boolean))
    return ['Todas', ...ORIGINS.filter(origin => origin !== 'Outro'), ...[...found].filter(o => !ORIGINS.includes(o))]
  }, [leads])

  const visibleLeads = leads.filter(lead => {
    const matchesSearch = `${lead.name} ${lead.instagram}`
      .toLowerCase()
      .includes(search.trim().toLowerCase())
    const matchesOrigin = originFilter === 'Todas' || lead.origin === originFilter
    return matchesSearch && matchesOrigin
  })

  function updateLead(updated) {
    onChangeLeads(leads.map(lead => (lead.id === updated.id ? updated : lead)))
  }

  function moveLead(lead, stage) {
    if (lead.stage === stage) return
    updateLead(applyStageChange(lead, stage))
    toast(`${lead.name} → ${stage}.`)
    if (stage === 'Fechado') confetti()
  }

  function handleRegisterContact(lead) {
    const updated = registerContact(lead)
    updateLead(updated)
    toast(
      `Contato registrado. Próximo follow-up em ${formatDateKey(updated.nextFollowUp)} — se não responder, chama de novo.`,
    )
  }

  // Busca global: abre o lead achado já no cadastro do CRM.
  const [handledFocusNonce, setHandledFocusNonce] = useState(null)
  if (focusItem?.type === 'lead' && focusItem.nonce !== handledFocusNonce) {
    setHandledFocusNonce(focusItem.nonce)
    const lead = leads.find(item => item.id === focusItem.id)
    if (lead) {
      setSearch('')
      setOriginFilter('Todas')
      openEdit(lead)
    }
  }

  function openNew() {
    setEditingId(null)
    setForm(emptyForm())
    setModalOpen(true)
  }

  function openEdit(lead) {
    setEditingId(lead.id)
    setForm({
      name: lead.name || '',
      whatsapp: lead.whatsapp || '',
      instagram: lead.instagram || '',
      origin: ORIGINS.includes(lead.origin) ? lead.origin : 'Outro',
      originCustom: ORIGINS.includes(lead.origin) ? '' : lead.origin || '',
      service: lead.service || '',
      value: lead.value ?? '',
      notes: lead.notes || '',
      stage: lead.stage || 'Novo',
      nextFollowUp: lead.nextFollowUp || '',
    })
    setModalOpen(true)
  }

  function updateField(field, value) {
    setForm(previous => ({ ...previous, [field]: value }))
  }

  function saveLead(event) {
    event.preventDefault()
    if (!form.name.trim()) return

    const origin =
      form.origin === 'Outro' ? form.originCustom.trim() || 'Outro' : form.origin
    const value = form.value === '' ? null : Number(String(form.value).replace(',', '.'))
    const base = {
      name: form.name.trim(),
      whatsapp: form.whatsapp.trim(),
      instagram: form.instagram.trim(),
      origin,
      service: form.service.trim(),
      value: Number.isNaN(value) ? null : value,
      notes: form.notes.trim(),
      nextFollowUp: OPEN_STAGES.includes(form.stage) ? form.nextFollowUp : '',
    }

    if (editingId) {
      const current = leads.find(lead => lead.id === editingId)
      const merged = { ...current, ...base }
      updateLead(
        current.stage !== form.stage ? applyStageChange(merged, form.stage) : merged,
      )
      toast('Lead atualizado.')
    } else {
      const lead = applyStageChange(
        {
          ...base,
          id: crypto.randomUUID(),
          stage: 'Novo',
          createdAt: new Date().toISOString(),
          lastContactAt: null,
          contactCount: 0,
          closedAt: null,
          convertedClientId: null,
        },
        form.stage,
      )
      onChangeLeads([lead, ...leads])
      toast(`Lead ${lead.name} no funil. Follow-up sugerido: ${formatDateKey(lead.nextFollowUp)}.`)
    }

    setModalOpen(false)
    setForm(emptyForm())
  }

  function deleteLead(lead) {
    if (!window.confirm(`Excluir o lead "${lead.name}"? Essa ação não tem volta.`)) return
    onChangeLeads(leads.filter(item => item.id !== lead.id))
    toast('Lead excluído.')
  }

  function convertToClient(lead) {
    const existing = findClientForLead(clients, lead)
    let clientId = existing?.id
    if (!existing) {
      const client = clientFromLead(lead)
      clientId = client.id
      onAddClient(client)
    }
    updateLead({ ...lead, convertedClientId: clientId })
    toast(
      existing
        ? `${lead.name} já estava em Clientes — lead marcado como convertido, sem duplicar.`
        : `${lead.name} agora é cliente. Ajusta a identidade dele em Clientes.`,
    )
  }

  function followUpLabel(lead) {
    const state = followUpState(lead)
    if (state === 'overdue') {
      const days = overdueDays(lead)
      return `VENCIDO HÁ ${days} ${days === 1 ? 'DIA' : 'DIAS'}`
    }
    if (state === 'today') return 'FOLLOW-UP HOJE'
    if (state === 'future') return `FOLLOW-UP ${formatDateKey(lead.nextFollowUp)}`
    return ''
  }


  async function copiarCaptacao(texto, mensagem) {
    try {
      await navigator.clipboard.writeText(texto)
      toast(mensagem)
    } catch {
      toast('Não consegui copiar automaticamente — seleciona o texto e copia na mão.')
    }
  }

  function handleAudioEnviado(lead) {
    const updated = marcarAudioEnviado(lead)
    updateLead(updated)
    toast(
      `Áudio registrado. Follow-up dia 2 em ${formatDateKey(updated.nextFollowUp)} — se não responder, chama de novo.`,
    )
  }

  function handleRespondeu(lead) {
    if (!tipoResposta) return
    const updated = marcarRespondeu(lead, tipoResposta, proximaAcao)
    updateLead(updated)
    if (tipoResposta === 'naoQuer') {
      onNaoAbordar?.(lead)
      toast(`${lead.name} foi pra Perdido e entrou na lista de não abordar. Sem insistência.`)
    } else {
      toast(
        `${lead.name} subiu pra Conversando${proximaAcao ? ` · próximo passo: ${proximaAcao}` : ''}.`,
      )
    }
    setRespondeuId(null)
    setTipoResposta('')
    setProximaAcao('')
  }

  function renderCaptacao(lead) {
    const cap = lead.captacao
    const painelAberto = respondeuId === lead.id
    return (
      <div className="lead-captacao">
        {(cap.nota || cap.cidade || cap.nicho) && (
          <div className="lead-captacao-label">
            <span>
              CAPTAÇÃO{cap.nota ? ` · NOTA ${cap.nota}` : ''}
              {cap.cidade ? ` · ${cap.cidade}` : ''}
            </span>
          </div>
        )}
        {cap.elogioVerificado && (
          <div>
            <div className="lead-captacao-label"><span>Elogio verificado</span></div>
            <div className="lead-captacao-text">“{cap.elogioVerificado}”</div>
          </div>
        )}
        {(cap.roteiroAudio || cap.textinhoPosAudio) && (
          <button
            type="button"
            className="lead-captacao-copy"
            style={{ alignSelf: 'flex-start', minHeight: 40 }}
            onClick={() => setRoteiroAbertoId(roteiroAbertoId === lead.id ? null : lead.id)}
          >
            {roteiroAbertoId === lead.id ? 'Fechar roteiro' : 'Ver roteiro + textinho'}
          </button>
        )}
        {roteiroAbertoId === lead.id && cap.roteiroAudio && (
          <div>
            <div className="lead-captacao-label">
              <span>Roteiro do áudio</span>
              <button
                type="button"
                className="lead-captacao-copy"
                onClick={() => copiarCaptacao(cap.roteiroAudio, 'Roteiro copiado.')}
              >
                Copiar
              </button>
            </div>
            <div className="lead-captacao-text">{cap.roteiroAudio}</div>
          </div>
        )}
        {roteiroAbertoId === lead.id && cap.textinhoPosAudio && (
          <div>
            <div className="lead-captacao-label">
              <span>Textinho pós-áudio</span>
              <button
                type="button"
                className="lead-captacao-copy"
                onClick={() => copiarCaptacao(cap.textinhoPosAudio, 'Textinho copiado.')}
              >
                Copiar
              </button>
            </div>
            <div className="lead-captacao-text">{cap.textinhoPosAudio}</div>
          </div>
        )}

        {cap.respondeuEm ? (
          <div className="lead-captacao-state">
            Respondeu em {formatDateKey(cap.respondeuEm)}
            {cap.proximaAcao ? ` · próximo passo: ${cap.proximaAcao}` : ''}
          </div>
        ) : (
          <>
            <div className="lead-captacao-buttons">
              <button
                type="button"
                className="lead-audio-enviado"
                disabled={Boolean(cap.audioEnviadoEm)}
                onClick={() => handleAudioEnviado(lead)}
              >
                {cap.audioEnviadoEm
                  ? `Áudio enviado ${formatDateKey(cap.audioEnviadoEm)} ✓`
                  : 'Áudio enviado'}
              </button>
              <button
                type="button"
                className="lead-respondeu"
                onClick={() => {
                  setRespondeuId(painelAberto ? null : lead.id)
                  setTipoResposta('')
                  setProximaAcao('')
                }}
              >
                Respondeu
              </button>
            </div>
            {!cap.audioEnviadoEm && (
              <div className="lead-captacao-state">
                Ainda não abordado. Follow-up dia 2 e 5 conta do áudio enviado.
              </div>
            )}
          </>
        )}

        {painelAberto && !cap.respondeuEm && (
          <div className="lead-respondeu-panel">
            <div className="lead-captacao-label"><span>Como ele respondeu?</span></div>
            <div className="captacao-chips">
              {TIPOS_RESPOSTA.map(tipo => (
                <button
                  key={tipo.id}
                  type="button"
                  className={`captacao-chip ${tipoResposta === tipo.id ? 'active' : ''}`}
                  onClick={() => setTipoResposta(tipo.id)}
                >
                  {tipo.label}
                </button>
              ))}
            </div>
            {tipoResposta && (
              <>
                <div className="lead-respondeu-frase">
                  <div className="lead-captacao-label">
                    <span>Frase pronta</span>
                    <button
                      type="button"
                      className="lead-captacao-copy"
                      onClick={() =>
                        copiarCaptacao(
                          fraseDoKit(kitPhrases, tipoResposta, lead),
                          'Frase copiada — cola na conversa.',
                        )
                      }
                    >
                      Copiar
                    </button>
                  </div>
                  <div className="lead-captacao-text">
                    {fraseDoKit(kitPhrases, tipoResposta, lead)}
                  </div>
                </div>
                {tipoResposta !== 'naoQuer' && (
                  <>
                    <div className="lead-captacao-label"><span>Próximo passo</span></div>
                    <div className="captacao-chips">
                      {PROXIMAS_ACOES.map(acao => (
                        <button
                          key={acao}
                          type="button"
                          className={`captacao-chip ${proximaAcao === acao ? 'active' : ''}`}
                          onClick={() => setProximaAcao(acao)}
                        >
                          {acao}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <button
                  type="button"
                  className="lead-respondeu"
                  style={{ minHeight: 48, borderRadius: 999, fontWeight: 800, cursor: 'pointer' }}
                  onClick={() => handleRespondeu(lead)}
                >
                  {tipoResposta === 'naoQuer'
                    ? 'Salvar: foi pra Perdido'
                    : 'Salvar: subiu pra Conversando'}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    )
  }

  function renderCard(lead) {
    const state = followUpState(lead)
    const link = whatsappLink(lead)
    return (
      <motion.article
        key={lead.id}
        layout
        layoutId={`lead-card-${lead.id}`}
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.94 }}
        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
        whileHover={{ y: -2 }}
        className={`lead-card spotlight ${state === 'overdue' ? 'overdue' : ''} ${state === 'today' ? 'due-today' : ''}`}
        variants={riseItem}
        onMouseMove={spotlightMove}
        draggable
        onDragStart={event => {
          event.dataTransfer.setData('text/plain', lead.id)
          event.dataTransfer.effectAllowed = 'move'
        }}
      >
        <div className="lead-card-top">
          <strong>{lead.name}</strong>
          {lead.origin && <span className="lead-origin">{lead.origin}</span>}
        </div>
        {lead.instagram && <div className="lead-instagram">{lead.instagram}</div>}
        {lead.service && <div className="lead-service">{lead.service}</div>}

        <div className="lead-meta">
          {lead.value != null && lead.value !== '' && Number(lead.value) > 0 && (
            <span className="lead-value">{formatMoney(lead.value)}</span>
          )}
          {followUpLabel(lead) && (
            <span className={`lead-followup ${state}`}>{followUpLabel(lead)}</span>
          )}
        </div>

        <div className="lead-actions">
          {link ? (
            <a
              className="lead-whatsapp"
              href={link}
              target="_blank"
              rel="noreferrer"
              title="Abre o WhatsApp com a mensagem pronta — você revisa e envia"
            >
              WhatsApp ↗
            </a>
          ) : (
            <button
              type="button"
              className="lead-whatsapp"
              disabled
              title="Cadastre o WhatsApp do lead (Editar) para liberar"
            >
              WhatsApp
            </button>
          )}
          {OPEN_STAGES.includes(lead.stage) && (
            <button
              type="button"
              className="lead-action"
              onClick={() => handleRegisterContact(lead)}
              title="Registra o contato de hoje e reagenda o follow-up"
            >
              Registrar contato
            </button>
          )}
          <button type="button" className="lead-action" onClick={() => openEdit(lead)}>
            Editar
          </button>
          <button
            type="button"
            className="lead-action lead-proposal"
            onClick={() => onCreateProposal?.(lead)}
            title="Abre o gerador de proposta já com nome, serviço e valor deste lead"
          >
            Criar proposta
          </button>
        </div>

        {lead.stage === 'Fechado' &&
          (hasTransactionForLead(transactions, lead.id) ? (
            <button type="button" className="lead-converted" onClick={onGoFinance}>
              ✓ Receita já lançada no Financeiro — ver
            </button>
          ) : financeSuggestions({ leads: [lead], transactions })[0] ? (
            <motion.button
              type="button"
              className="lead-convert"
              onClick={() =>
                onLaunchFinance?.(financeSuggestions({ leads: [lead], transactions })[0])
              }
              whileTap={{ scale: 0.98 }}
            >
              Lançar receita no Financeiro{lead.value ? ` · ${formatMoney(lead.value)}` : ''}
            </motion.button>
          ) : null)}

        {lead.stage === 'Fechado' &&
          (lead.convertedClientId ? (
            <button type="button" className="lead-converted" onClick={onGoClients}>
              ✓ Já é cliente — ver em Clientes
            </button>
          ) : (
            <motion.button
              type="button"
              className="lead-convert"
              onClick={() => convertToClient(lead)}
              whileTap={{ scale: 0.98 }}
            >
              Virar cliente
            </motion.button>
          ))}

        {ehLeadCaptacao(lead) && renderCaptacao(lead)}

        <div className="lead-card-footer">
          <label className="lead-move">
            Mover
            <select
              value={lead.stage}
              onChange={event => moveLead(lead, event.target.value)}
              aria-label={`Mover ${lead.name} de etapa`}
            >
              {STAGES.map(stage => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="lead-delete" onClick={() => deleteLead(lead)}>
            Excluir
          </button>
        </div>
      </motion.article>
    )
  }

  return (
    <motion.div
      className="leads-page"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      <motion.div className="leads-heading" variants={riseItem}>
        <div>
          <div className="eyebrow">CRM LOCAL · FOLLOW-UP DIA 2 E 5</div>
          <h1>Seus leads.</h1>
          <p>
            Quem comentou, chamou no direct ou foi indicado — organizado pra ninguém ficar
            sem resposta. Tudo fica só neste navegador.
          </p>
        </div>
        <motion.button className="primary-button" onClick={openNew} whileTap={{ scale: 0.98 }}>
          <span>+</span> Novo lead
        </motion.button>
      </motion.div>

      <motion.div className="leads-overview" variants={staggerContainer}>
        <motion.div className="lead-metric spotlight" variants={riseItem} onMouseMove={spotlightMove}>
          <span>NO FUNIL</span>
          <strong>
            <CountUp value={metrics.inFunnel} />
          </strong>
          <small>Novo + Conversando + Proposta</small>
        </motion.div>
        <motion.div className="lead-metric spotlight" variants={riseItem} onMouseMove={spotlightMove}>
          <span>EM NEGOCIAÇÃO</span>
          <strong className="lead-metric-money">{formatMoney(metrics.pipelineValue)}</strong>
          <small>Valor potencial do funil aberto</small>
        </motion.div>
        <motion.div className="lead-metric spotlight" variants={riseItem} onMouseMove={spotlightMove}>
          <span>FOLLOW-UP HOJE</span>
          <strong>
            <CountUp value={metrics.dueToday} />
          </strong>
          <small>Vencidos + vencendo hoje</small>
        </motion.div>
        <motion.div className="lead-metric spotlight" variants={riseItem} onMouseMove={spotlightMove}>
          <span>CONVERSÃO DO MÊS</span>
          <strong>{metrics.conversion === null ? '—' : `${metrics.conversion}%`}</strong>
          <small>
            {metrics.closedThisMonth} fechado(s) de {metrics.createdThisMonth} lead(s) do mês
          </small>
        </motion.div>
      </motion.div>

      <motion.div className="leads-toolbar" variants={riseItem}>
        <input
          className="lead-search"
          placeholder="Buscar por nome ou @..."
          value={search}
          onChange={event => setSearch(event.target.value)}
        />
        <label className="lead-filter">
          Origem
          <select value={originFilter} onChange={event => setOriginFilter(event.target.value)}>
            {originOptions.map(origin => (
              <option key={origin} value={origin}>
                {origin}
              </option>
            ))}
          </select>
        </label>
      </motion.div>

      {leads.length === 0 ? (
        <motion.div className="leads-empty" variants={riseItem}>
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
          <h3>Nenhum lead ainda — o funil tá limpo.</h3>
          <p>
            Quando alguém comentar SINAIS, IDEIA ou 2027, ou chamar no direct, cadastra aqui
            em 20 segundos. O Studio sugere o follow-up do dia 2 e do dia 5 pra você nunca
            deixar um lead esfriar sem resposta.
          </p>
          <motion.button className="primary-button" onClick={openNew} whileTap={{ scale: 0.98 }}>
            <span>+</span> Cadastrar primeiro lead
          </motion.button>
        </motion.div>
      ) : visibleLeads.length === 0 ? (
        <motion.div className="leads-empty" variants={riseItem}>
          <h3>Nenhum lead com esse filtro.</h3>
          <p>Limpa a busca ou troca a origem pra ver o funil inteiro.</p>
        </motion.div>
      ) : (
        <LayoutGroup>
        <motion.div className="kanban" variants={riseItem}>
          {STAGES.map(stage => {
            const columnLeads = visibleLeads
              .filter(lead => lead.stage === stage)
              .sort((a, b) =>
                (a.nextFollowUp || '9999').localeCompare(b.nextFollowUp || '9999'),
              )
            const columnValue = columnLeads.reduce(
              (sum, lead) => sum + (Number(lead.value) || 0),
              0,
            )
            return (
              <section
                key={stage}
                className={`kanban-column ${dragOverStage === stage ? 'drag-over' : ''}`}
                onDragOver={event => {
                  event.preventDefault()
                  setDragOverStage(stage)
                }}
                onDragLeave={() => setDragOverStage('')}
                onDrop={event => {
                  event.preventDefault()
                  setDragOverStage('')
                  const lead = leads.find(item => item.id === event.dataTransfer.getData('text/plain'))
                  if (lead) moveLead(lead, stage)
                }}
              >
                <header className="kanban-header">
                  <span>{stage.toUpperCase()}</span>
                  <span className="kanban-count">{columnLeads.length}</span>
                </header>
                {columnValue > 0 && (
                  <div className="kanban-total">{formatMoney(columnValue)}</div>
                )}
                <motion.div
                  className="kanban-cards"
                  variants={staggerContainer}
                  initial="hidden"
                  animate="show"
                >
                  <AnimatePresence>{columnLeads.map(renderCard)}</AnimatePresence>
                  {columnLeads.length === 0 && (
                    <div className="kanban-empty">Arraste um card pra cá</div>
                  )}
                </motion.div>
              </section>
            )
          })}
        </motion.div>
        </LayoutGroup>
      )}

      <AnimatePresence>
        {modalOpen && (
          <motion.div
            className="lead-modal-overlay"
            onMouseDown={event => {
              if (event.target === event.currentTarget) setModalOpen(false)
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            <motion.form
              className="lead-modal"
              onSubmit={saveLead}
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ type: 'spring', stiffness: 340, damping: 30 }}
            >
              <div className="modal-header">
                <div>
                  <div className="eyebrow">WORKSPACE / LEADS</div>
                  <h2>{editingId ? 'Editar lead' : 'Novo lead'}</h2>
                </div>
                <button
                  type="button"
                  className="modal-close"
                  onClick={() => setModalOpen(false)}
                >
                  ×
                </button>
              </div>

              <div className="modal-body">
                <div className="form-grid">
                  <label className="form-field full">
                    Nome *
                    <input
                      required
                      value={form.name}
                      onChange={e => updateField('name', e.target.value)}
                      placeholder="Ex.: Ana da Clínica Aurora"
                    />
                  </label>
                  <label className="form-field">
                    WhatsApp
                    <input
                      value={form.whatsapp}
                      onChange={e => updateField('whatsapp', e.target.value)}
                      placeholder="(61) 99999-9999"
                      inputMode="tel"
                    />
                  </label>
                  <label className="form-field">
                    Instagram
                    <input
                      value={form.instagram}
                      onChange={e => updateField('instagram', e.target.value)}
                      placeholder="@nomedamarca"
                    />
                  </label>
                  <label className="form-field">
                    Origem
                    <select
                      value={form.origin}
                      onChange={e => updateField('origin', e.target.value)}
                    >
                      {ORIGINS.map(origin => (
                        <option key={origin} value={origin}>
                          {origin}
                        </option>
                      ))}
                    </select>
                  </label>
                  {form.origin === 'Outro' ? (
                    <label className="form-field">
                      Qual origem?
                      <input
                        value={form.originCustom}
                        onChange={e => updateField('originCustom', e.target.value)}
                        placeholder="Ex.: feira, grupo, anúncio"
                      />
                    </label>
                  ) : (
                    <label className="form-field">
                      Etapa
                      <select
                        value={form.stage}
                        onChange={e => updateField('stage', e.target.value)}
                      >
                        {STAGES.map(stage => (
                          <option key={stage} value={stage}>
                            {stage}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {form.origin === 'Outro' && (
                    <label className="form-field">
                      Etapa
                      <select
                        value={form.stage}
                        onChange={e => updateField('stage', e.target.value)}
                      >
                        {STAGES.map(stage => (
                          <option key={stage} value={stage}>
                            {stage}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label className="form-field">
                    Serviço desejado
                    <input
                      value={form.service}
                      onChange={e => updateField('service', e.target.value)}
                      placeholder="Ex.: identidade visual"
                    />
                  </label>
                  <label className="form-field">
                    Valor estimado (R$)
                    <input
                      value={form.value}
                      onChange={e => updateField('value', e.target.value)}
                      placeholder="Ex.: 1500"
                      inputMode="decimal"
                    />
                  </label>
                  <label className="form-field">
                    Próximo follow-up
                    <input
                      type="date"
                      value={form.nextFollowUp}
                      onChange={e => updateField('nextFollowUp', e.target.value)}
                    />
                  </label>
                  <label className="form-field full">
                    Observação
                    <textarea
                      value={form.notes}
                      onChange={e => updateField('notes', e.target.value)}
                      placeholder="O que a pessoa pediu, prazo, contexto da conversa..."
                      rows={3}
                    />
                  </label>
                </div>
                <p className="lead-form-hint">
                  Follow-up sugerido: +2 dias ao cadastrar. Ao registrar contato, reagenda
                  +3 dias (dia 5) e depois +7. Você pode mudar a data quando quiser.
                </p>
              </div>

              <div className="modal-footer">
                {editingId && (
                  <button
                    type="button"
                    className="cancel-button"
                    onClick={() => {
                      const lead = leads.find(item => item.id === editingId)
                      setModalOpen(false)
                      if (lead) onCreateProposal?.(lead)
                    }}
                  >
                    Criar proposta
                  </button>
                )}
                <button
                  type="button"
                  className="cancel-button"
                  onClick={() => setModalOpen(false)}
                >
                  Cancelar
                </button>
                <motion.button type="submit" className="primary-button" whileTap={{ scale: 0.98 }}>
                  Salvar lead
                </motion.button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

export default Leads
