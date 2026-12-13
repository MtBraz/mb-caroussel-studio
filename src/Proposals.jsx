import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import './Proposals.css'
import { CountUp } from './feedback'
import { riseItem, spotlightMove, staggerContainer, useFeedback } from './anim'
import { addDaysKey, formatMoney, todayKey, whatsappNumber } from './leads'
import {
  DELIVERY_PRESETS,
  PAYMENT_PRESETS,
  PROPOSAL_STATUSES,
  PROPOSAL_STATUS_LABELS,
  applyProposalStatus,
  approvedInPeriod,
  daysUntilValid,
  effectiveStatus,
  emptyProposalItem,
  formatValidUntil,
  moneyInputValue,
  newProposal,
  parseMoneyInput,
  proposalDiscount,
  proposalFromLead,
  proposalMetrics,
  proposalSubtotal,
  proposalTotal,
  proposalWhatsAppText,
  sortProposals,
} from './proposals'
import { financeSuggestions, hasTransactionForProposal } from './finance'

export function ProposalStatusChip({ proposal }) {
  const status = effectiveStatus(proposal)
  return (
    <span className={`proposal-chip is-${status}`}>{PROPOSAL_STATUS_LABELS[status]}</span>
  )
}

/* Campo de dinheiro pt-BR: digita "1.500,50" ou "1500", guarda número. */
function MoneyInput({ value, onValue, placeholder, ariaLabel, disabled }) {
  const [text, setText] = useState(() => moneyInputValue(value))
  const [focused, setFocused] = useState(false)
  const shown = focused ? text : moneyInputValue(value)
  return (
    <input
      className="proposal-money-input"
      value={shown}
      placeholder={placeholder}
      aria-label={ariaLabel}
      inputMode="decimal"
      disabled={disabled}
      onFocus={() => {
        setText(moneyInputValue(value))
        setFocused(true)
      }}
      onChange={event => {
        setText(event.target.value)
        onValue(parseMoneyInput(event.target.value))
      }}
      onBlur={() => setFocused(false)}
    />
  )
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    let ok
    try {
      ok = document.execCommand('copy')
    } catch {
      ok = false
    }
    area.remove()
    return ok
  }
}

/* Documento da proposta na identidade MB — é o que sai no PDF. */
function ProposalDoc({ proposal }) {
  const items = (proposal.items || []).filter(item => item.description?.trim())
  const discount = proposalDiscount(proposal)
  const createdLabel = proposal.createdAt
    ? new Date(proposal.createdAt).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
    : ''
  return (
    <article className="proposal-doc">
      <header className="proposal-doc-head">
        <div className="proposal-doc-brand">
          <img src={`${import.meta.env.BASE_URL}favicon.png`} alt="" aria-hidden="true" />
          <div>
            <strong>MB DESIGN</strong>
            <span>E DESENVOLVIMENTO</span>
          </div>
        </div>
        <div className="proposal-doc-kicker">PROPOSTA COMERCIAL</div>
      </header>
      <div className="proposal-doc-lima" aria-hidden="true" />

      <div className="proposal-doc-body">
        <h2>{proposal.title?.trim() || 'Proposta comercial'}</h2>
        <div className="proposal-doc-meta">
          <div>
            <span>PREPARADA PARA</span>
            <strong>{proposal.clientName || '—'}</strong>
            {proposal.company && <small>{proposal.company}</small>}
          </div>
          <div>
            <span>DATA</span>
            <strong>{createdLabel || '—'}</strong>
          </div>
          <div>
            <span>VALIDADE</span>
            <strong>{formatValidUntil(proposal) || '—'}</strong>
          </div>
        </div>

        <section className="proposal-doc-section">
          <h3>
            <span>01</span> Escopo
          </h3>
          {items.length > 0 ? (
            <ol className="proposal-doc-items">
              {items.map((item, index) => (
                <li key={item.id || index}>
                  <span className="proposal-doc-item-num">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="proposal-doc-item-desc">{item.description.trim()}</span>
                  {proposal.totalMode !== 'manual' &&
                    item.value !== null &&
                    item.value !== undefined &&
                    item.value !== '' && (
                      <span className="proposal-doc-item-value">{formatMoney(item.value)}</span>
                    )}
                </li>
              ))}
            </ol>
          ) : (
            <p className="proposal-doc-empty">Escopo a detalhar.</p>
          )}
        </section>

        <section className="proposal-doc-invest">
          <div>
            <span>INVESTIMENTO</span>
            {discount > 0 && (
              <small>
                Subtotal {formatMoney(proposalSubtotal(proposal))} · desconto −
                {formatMoney(discount)}
                {proposal.discountType === 'percent' && proposal.discountValue
                  ? ` (${proposal.discountValue}%)`
                  : ''}
              </small>
            )}
          </div>
          <strong>{formatMoney(proposalTotal(proposal))}</strong>
        </section>

        <div className="proposal-doc-terms">
          {proposal.deliveryTime?.trim() && (
            <div>
              <span>PRAZO DE ENTREGA</span>
              <strong>{proposal.deliveryTime.trim()}</strong>
            </div>
          )}
          {proposal.paymentTerms?.trim() && (
            <div>
              <span>CONDIÇÕES DE PAGAMENTO</span>
              <strong>{proposal.paymentTerms.trim()}</strong>
            </div>
          )}
          {formatValidUntil(proposal) && (
            <div>
              <span>VALIDADE DA PROPOSTA</span>
              <strong>
                Até {formatValidUntil(proposal)}
                {proposal.validityDays ? ` (${proposal.validityDays} dias)` : ''}
              </strong>
            </div>
          )}
        </div>

        {proposal.notes?.trim() && (
          <section className="proposal-doc-section">
            <h3>
              <span>02</span> Observações
            </h3>
            <p className="proposal-doc-notes">{proposal.notes.trim()}</p>
          </section>
        )}

        <footer className="proposal-doc-sign">
          <div className="proposal-doc-sign-line" aria-hidden="true" />
          <strong>MB Design e Desenvolvimento</strong>
          <span>Branding + IA · Design que vende todos os dias</span>
        </footer>
      </div>
    </article>
  )
}

/* Imprimir = PDF: isola o documento (portal fora do app) e chama a
   impressão do navegador — "Salvar como PDF", A4, cores fiéis. */
function printProposal() {
  document.body.classList.add('printing-proposal')
  const cleanup = () => document.body.classList.remove('printing-proposal')
  window.addEventListener('afterprint', cleanup, { once: true })
  window.setTimeout(cleanup, 60000)
  window.print()
}

function Proposals({
  proposals,
  leads,
  clients,
  onChangeProposals,
  onProposalSent,
  onConvertLead,
  onGoClients,
  transactions = [],
  onLaunchFinance,
  onGoFinance,
  seed,
  onConsumeSeed,
  focusItem,
}) {
  const { toast, confetti } = useFeedback()
  const [view, setView] = useState('list') // list | edit | preview
  const [draft, setDraft] = useState(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('todas')
  const [period, setPeriod] = useState('mes')

  const metrics = proposalMetrics(proposals)
  const approvedPeriod = approvedInPeriod(proposals, period)

  const visible = useMemo(
    () =>
      sortProposals(proposals).filter(proposal => {
        const term = search.trim().toLowerCase()
        const matchesSearch =
          !term ||
          `${proposal.clientName} ${proposal.company} ${proposal.title}`
            .toLowerCase()
            .includes(term)
        const matchesStatus =
          statusFilter === 'todas' || effectiveStatus(proposal) === statusFilter
        return matchesSearch && matchesStatus
      }),
    [proposals, search, statusFilter],
  )

  function leadOf(proposal) {
    return leads.find(lead => lead.id === proposal.leadId) || null
  }

  function openEditor(proposal) {
    setDraft(JSON.parse(JSON.stringify(proposal)))
    setView('edit')
  }

  // Criar a partir do lead (botão no CRM): abre o editor já preenchido.
  const [handledSeedNonce, setHandledSeedNonce] = useState(null)
  if (seed?.lead && seed.nonce !== handledSeedNonce) {
    setHandledSeedNonce(seed.nonce)
    onConsumeSeed?.()
    openEditor(proposalFromLead(seed.lead))
  }

  // Busca global: abre a proposta achada no editor.
  const [handledFocusNonce, setHandledFocusNonce] = useState(null)
  if (focusItem?.type === 'proposal' && focusItem.nonce !== handledFocusNonce) {
    setHandledFocusNonce(focusItem.nonce)
    const proposal = proposals.find(item => item.id === focusItem.id)
    if (proposal) openEditor(proposal)
  }

  function saveProposal(proposal, { silent = false } = {}) {
    const saved = { ...proposal, updatedAt: new Date().toISOString() }
    const exists = proposals.some(item => item.id === saved.id)
    onChangeProposals(
      exists
        ? proposals.map(item => (item.id === saved.id ? saved : item))
        : [saved, ...proposals],
    )
    if (!silent) toast('Proposta salva na nuvem.')
    return saved
  }

  /* Mudança de status com os vínculos:
     - enviada + lead: move o lead pra "Proposta enviada" (confirma
       antes se ele já passou daí: Fechado/Perdido) e atualiza o
       valor do funil pro total da proposta.
     - aprovada: carimba valor/data (financeiro v16) e sugere virar
       cliente — sem forçar nada. */
  function changeStatus(proposal, status) {
    const next = applyProposalStatus(proposal, status)
    const lead = leadOf(next)
    if (status === 'enviada' && lead) {
      let moveStage = lead.stage !== 'Proposta enviada'
      if (moveStage && ['Fechado', 'Perdido'].includes(lead.stage)) {
        moveStage = window.confirm(
          `O lead ${lead.name} está em "${lead.stage}". Mover de volta pra "Proposta enviada" mesmo assim?`,
        )
      }
      const saved = saveProposal(next, { silent: true })
      onProposalSent(saved, { moveStage })
      toast(
        moveStage
          ? `Proposta enviada — ${lead.name} movido pra "Proposta enviada" no CRM.`
          : 'Proposta marcada como enviada.',
      )
      return saved
    }
    const saved = saveProposal(next, { silent: true })
    if (status === 'aprovada') {
      confetti()
      toast(
        lead && !lead.convertedClientId
          ? `Proposta aprovada 🎉 ${formatMoney(saved.approvedValue)} registrado. Quer transformar ${lead.name} em cliente? O botão tá na proposta.`
          : `Proposta aprovada 🎉 ${formatMoney(saved.approvedValue)} registrado.`,
      )
    } else {
      toast(`Proposta: ${PROPOSAL_STATUS_LABELS[status]}.`)
    }
    return saved
  }

  function deleteProposal(proposal) {
    if (
      !window.confirm(
        `Excluir a proposta de ${proposal.clientName || 'sem nome'}? Essa ação não tem volta.`,
      )
    )
      return
    onChangeProposals(proposals.filter(item => item.id !== proposal.id))
    toast('Proposta excluída.')
  }

  async function copyWhatsApp(proposal) {
    const ok = await copyText(proposalWhatsAppText(proposal))
    toast(
      ok
        ? 'Texto da proposta copiado — cola no WhatsApp e envia.'
        : 'Não consegui copiar automaticamente. Abre a prévia e copia na mão.',
    )
  }

  function convertLead(proposal) {
    const lead = leadOf(proposal)
    if (!lead) return
    const result = onConvertLead(lead)
    toast(
      result.created
        ? `${lead.name} agora é cliente e o lead foi fechado no CRM. Ajusta a identidade dele em Clientes.`
        : `${lead.name} já estava em Clientes — lead fechado e marcado como convertido, sem duplicar.`,
    )
  }

  function dismissConversion(proposal) {
    saveProposal({ ...proposal, conversionDismissed: true }, { silent: true })
    if (draft?.id === proposal.id) setDraft({ ...draft, conversionDismissed: true })
  }

  function conversionBanner(proposal) {
    const lead = leadOf(proposal)
    if (effectiveStatus(proposal) !== 'aprovada' || !lead) return null
    if (lead.convertedClientId) {
      return (
        <button type="button" className="proposal-converted" onClick={onGoClients}>
          ✓ {lead.name} já é cliente — ver em Clientes
        </button>
      )
    }
    if (proposal.conversionDismissed) return null
    return (
      <div className="proposal-convert">
        <span>
          Proposta aprovada! Transformar <strong>{lead.name}</strong> em cliente e fechar o
          lead no CRM?
        </span>
        <div className="proposal-convert-actions">
          <button type="button" className="proposal-action is-primary" onClick={() => convertLead(proposal)}>
            Virar cliente e fechar lead
          </button>
          <button type="button" className="proposal-action" onClick={() => dismissConversion(proposal)}>
            Agora não
          </button>
        </div>
      </div>
    )
  }

  /* Financeiro (v16): proposta aprovada sugere lançar a receita
     (pré-preenchida com approvedValue/cliente). Já lançada vira
     atalho; dispensada some daqui e do Financeiro. */
  function financeBanner(proposal) {
    if (effectiveStatus(proposal) !== 'aprovada') return null
    if (hasTransactionForProposal(transactions, proposal.id)) {
      return (
        <button type="button" className="proposal-converted" onClick={onGoFinance}>
          ✓ Receita já lançada no Financeiro — ver
        </button>
      )
    }
    const suggestion = financeSuggestions({ proposals: [proposal], leads: [], transactions })[0]
    if (!suggestion) return null
    return (
      <div className="proposal-convert">
        <span>
          Proposta aprovada de <strong>{formatMoney(suggestion.amount)}</strong>. Lançar a
          receita no Financeiro?
        </span>
        <div className="proposal-convert-actions">
          <button
            type="button"
            className="proposal-action is-primary"
            onClick={() => onLaunchFinance?.(suggestion)}
          >
            Lançar receita
          </button>
          <button
            type="button"
            className="proposal-action"
            onClick={() => {
              saveProposal({ ...proposal, financeSuggestionDismissed: true }, { silent: true })
              if (draft?.id === proposal.id) {
                setDraft({ ...draft, financeSuggestionDismissed: true })
              }
            }}
          >
            Agora não
          </button>
        </div>
      </div>
    )
  }

  /* ---------------- lista ---------------- */

  function validityLabel(proposal) {
    const status = effectiveStatus(proposal)
    const days = daysUntilValid(proposal)
    if (status === 'expirada') return `Expirou em ${formatValidUntil(proposal)}`
    if (days === null) return ''
    if (days === 0) return 'Validade: hoje'
    if (days === 1) return 'Validade: amanhã'
    return `Validade: ${formatValidUntil(proposal)} (${days} dias)`
  }

  function renderList() {
    return (
      <motion.div
        className="proposals-list-wrap"
        variants={staggerContainer}
        initial="hidden"
        animate="show"
      >
        <motion.div className="proposals-overview" variants={staggerContainer}>
          <motion.div className="proposal-metric spotlight" variants={riseItem} onMouseMove={spotlightMove}>
            <span>EM NEGOCIAÇÃO</span>
            <strong className="proposal-metric-money">{formatMoney(metrics.negotiatingTotal)}</strong>
            <small>
              {metrics.negotiatingCount} proposta(s) enviada(s)
              {metrics.expiringSoonCount > 0
                ? ` · ${metrics.expiringSoonCount} expirando em até 7 dias`
                : ''}
            </small>
          </motion.div>
          <motion.div className="proposal-metric spotlight" variants={riseItem} onMouseMove={spotlightMove}>
            <span>APROVADO NO PERÍODO</span>
            <strong className="proposal-metric-money">{formatMoney(approvedPeriod.total)}</strong>
            <small>
              {approvedPeriod.count} aprovada(s) ·{' '}
              <select
                className="proposal-period"
                value={period}
                onChange={event => setPeriod(event.target.value)}
                aria-label="Período do total aprovado"
              >
                <option value="mes">este mês</option>
                <option value="trimestre">últimos 3 meses</option>
                <option value="ano">este ano</option>
                <option value="tudo">desde sempre</option>
              </select>
            </small>
          </motion.div>
          <motion.div className="proposal-metric spotlight" variants={riseItem} onMouseMove={spotlightMove}>
            <span>RASCUNHOS</span>
            <strong>
              <CountUp value={metrics.draftCount} />
            </strong>
            <small>Começadas e ainda não enviadas</small>
          </motion.div>
        </motion.div>

        <motion.div className="proposals-toolbar" variants={riseItem}>
          <input
            className="proposal-search"
            placeholder="Buscar por cliente, empresa ou título..."
            value={search}
            onChange={event => setSearch(event.target.value)}
          />
          <div className="proposal-filters" role="group" aria-label="Filtrar por status">
            {['todas', ...PROPOSAL_STATUSES].map(status => (
              <button
                key={status}
                type="button"
                className={`proposal-filter ${statusFilter === status ? 'active' : ''}`}
                onClick={() => setStatusFilter(status)}
              >
                {status === 'todas' ? 'Todas' : PROPOSAL_STATUS_LABELS[status]}
              </button>
            ))}
          </div>
        </motion.div>

        {proposals.length === 0 ? (
          <motion.div className="proposals-empty" variants={riseItem}>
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
            <h3>Nenhuma proposta ainda.</h3>
            <p>
              Cria uma avulsa aqui ou direto do card do lead no CRM (botão "Criar proposta") —
              nome, serviço e valor já vêm preenchidos. Depois é só baixar o PDF ou copiar o
              texto pro WhatsApp.
            </p>
            <motion.button
              className="primary-button"
              onClick={() => openEditor(newProposal())}
              whileTap={{ scale: 0.98 }}
            >
              <span>+</span> Nova proposta
            </motion.button>
          </motion.div>
        ) : visible.length === 0 ? (
          <motion.div className="proposals-empty" variants={riseItem}>
            <h3>Nenhuma proposta com esse filtro.</h3>
            <p>Limpa a busca ou troca o status pra ver todas.</p>
          </motion.div>
        ) : (
          <motion.div className="proposal-list" variants={staggerContainer}>
            {visible.map(proposal => {
              const lead = leadOf(proposal)
              const status = effectiveStatus(proposal)
              return (
                <motion.article
                  key={proposal.id}
                  layout
                  className="proposal-card spotlight"
                  variants={riseItem}
                  whileHover={{ y: -3 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  onMouseMove={spotlightMove}
                >
                  <div className="proposal-card-head">
                    <div className="proposal-card-title">
                      <strong>{proposal.title || 'Proposta sem título'}</strong>
                      <small>
                        {[proposal.clientName, proposal.company, lead ? `lead: ${lead.name} (${lead.stage})` : '']
                          .filter(Boolean)
                          .join(' · ')}
                      </small>
                    </div>
                    <ProposalStatusChip proposal={proposal} />
                  </div>
                  <div className="proposal-card-meta">
                    <span className="proposal-card-total">{formatMoney(proposalTotal(proposal))}</span>
                    <span>{validityLabel(proposal)}</span>
                    {status === 'aprovada' && proposal.approvedAt && (
                      <span>
                        Aprovada em{' '}
                        {new Date(proposal.approvedAt).toLocaleDateString('pt-BR')}
                      </span>
                    )}
                  </div>
                  {conversionBanner(proposal)}
                  {financeBanner(proposal)}
                  <div className="proposal-card-actions">
                    <button type="button" className="proposal-action is-primary" onClick={() => openEditor(proposal)}>
                      Abrir
                    </button>
                    <button
                      type="button"
                      className="proposal-action"
                      onClick={() => {
                        setDraft(JSON.parse(JSON.stringify(proposal)))
                        setView('preview')
                      }}
                    >
                      Prévia / PDF
                    </button>
                    <button type="button" className="proposal-action" onClick={() => copyWhatsApp(proposal)}>
                      Copiar WhatsApp
                    </button>
                    <label className="proposal-status-select">
                      Status
                      <select
                        value={status}
                        onChange={event => changeStatus(proposal, event.target.value)}
                        aria-label={`Status da proposta de ${proposal.clientName}`}
                      >
                        {PROPOSAL_STATUSES.map(option => (
                          <option key={option} value={option} disabled={option === 'expirada'}>
                            {PROPOSAL_STATUS_LABELS[option]}
                            {option === 'expirada' ? ' (automática)' : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button type="button" className="proposal-action is-danger" onClick={() => deleteProposal(proposal)}>
                      Excluir
                    </button>
                  </div>
                </motion.article>
              )
            })}
          </motion.div>
        )}
      </motion.div>
    )
  }

  /* ---------------- editor ---------------- */

  function updateDraft(patch) {
    setDraft(previous => ({ ...previous, ...patch }))
  }

  function updateItem(itemId, patch) {
    setDraft(previous => ({
      ...previous,
      items: previous.items.map(item => (item.id === itemId ? { ...item, ...patch } : item)),
    }))
  }

  function moveItem(index, direction) {
    setDraft(previous => {
      const items = [...previous.items]
      const target = index + direction
      if (target < 0 || target >= items.length) return previous
      ;[items[index], items[target]] = [items[target], items[index]]
      return { ...previous, items }
    })
  }

  function handleSaveDraft() {
    if (!draft.clientName.trim()) {
      toast('Preenche o nome do cliente antes de salvar.')
      return null
    }
    const saved = saveProposal(draft)
    setDraft(saved)
    return saved
  }

  function handleDraftStatus(status) {
    if (!draft.clientName.trim()) {
      toast('Preenche o nome do cliente antes de mudar o status.')
      return
    }
    const saved = changeStatus(draft, status)
    setDraft(saved)
  }

  function renderEditor() {
    const status = effectiveStatus(draft)
    const discount = proposalDiscount(draft)
    const lead = leadOf(draft)
    return (
      <motion.div className="proposal-editor" variants={riseItem} initial="hidden" animate="show">
        <div className="proposal-editor-bar">
          <button type="button" className="proposal-action" onClick={() => setView('list')}>
            ← Propostas
          </button>
          <ProposalStatusChip proposal={draft} />
          <div className="proposal-editor-bar-actions">
            <button type="button" className="proposal-action" onClick={() => setView('preview')}>
              Prévia / PDF
            </button>
            <button type="button" className="proposal-action" onClick={() => copyWhatsApp(draft)}>
              Copiar WhatsApp
            </button>
            <motion.button type="button" className="primary-button" onClick={handleSaveDraft} whileTap={{ scale: 0.98 }}>
              Salvar proposta
            </motion.button>
          </div>
        </div>

        {status === 'expirada' && (
          <div className="proposal-alert" role="alert">
            A validade desta proposta passou ({formatValidUntil(draft)}) — ela está marcada
            como <strong>expirada</strong>. Aumenta os dias de validade abaixo pra reativar.
          </div>
        )}
        {conversionBanner(draft)}
        {financeBanner(draft)}

        <div className="proposal-form">
          <section className="proposal-form-card">
            <div className="panel-title">CLIENTE</div>
            <div className="proposal-form-grid">
              <label className="proposal-field">
                Nome do cliente *
                <input
                  value={draft.clientName}
                  onChange={event => updateDraft({ clientName: event.target.value })}
                  placeholder="Ex.: Ana da Clínica Aurora"
                />
              </label>
              <label className="proposal-field">
                Empresa / @
                <input
                  value={draft.company}
                  onChange={event => updateDraft({ company: event.target.value })}
                  placeholder="Ex.: @clinicaaurora"
                />
              </label>
              <label className="proposal-field full">
                Serviço / título da proposta
                <input
                  value={draft.title}
                  onChange={event => updateDraft({ title: event.target.value })}
                  placeholder="Ex.: Proposta — Identidade visual completa"
                />
              </label>
              <label className="proposal-field">
                Lead vinculado (CRM)
                <select
                  value={draft.leadId || ''}
                  onChange={event => updateDraft({ leadId: event.target.value })}
                >
                  <option value="">Sem vínculo</option>
                  {leads.map(item => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({item.stage})
                    </option>
                  ))}
                </select>
              </label>
              <label className="proposal-field">
                Cliente cadastrado
                <select
                  value={draft.clientId || ''}
                  onChange={event => {
                    const client = clients.find(item => item.id === event.target.value)
                    updateDraft({
                      clientId: event.target.value,
                      clientName: draft.clientName || client?.name || '',
                      company: draft.company || client?.instagram || '',
                    })
                  }}
                >
                  <option value="">Sem vínculo</option>
                  {clients.map(item => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              {lead && (
                <p className="proposal-form-hint full">
                  Vinculada ao lead <strong>{lead.name}</strong> ({lead.stage}). Ao marcar como
                  enviada, o lead anda pra "Proposta enviada" no CRM.
                </p>
              )}
            </div>
          </section>

          <section className="proposal-form-card">
            <div className="panel-title">ESCOPO — ITENS</div>
            <div className="proposal-items">
              {draft.items.map((item, index) => (
                <div className="proposal-item-row" key={item.id}>
                  <span className="proposal-item-num">{String(index + 1).padStart(2, '0')}</span>
                  <input
                    className="proposal-item-desc"
                    value={item.description}
                    onChange={event => updateItem(item.id, { description: event.target.value })}
                    placeholder="Ex.: Logo + variações e manual de uso"
                    aria-label={`Descrição do item ${index + 1}`}
                  />
                  <label className="proposal-item-value">
                    R$
                    <MoneyInput
                      value={item.value}
                      onValue={value => updateItem(item.id, { value })}
                      placeholder="opcional"
                      ariaLabel={`Valor do item ${index + 1} (opcional)`}
                    />
                  </label>
                  <div className="proposal-item-tools">
                    <button type="button" onClick={() => moveItem(index, -1)} disabled={index === 0} aria-label="Subir item">
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => moveItem(index, 1)}
                      disabled={index === draft.items.length - 1}
                      aria-label="Descer item"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="is-danger"
                      onClick={() =>
                        updateDraft({ items: draft.items.filter(entry => entry.id !== item.id) })
                      }
                      disabled={draft.items.length === 1}
                      aria-label="Remover item"
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              className="proposal-action"
              onClick={() => updateDraft({ items: [...draft.items, emptyProposalItem()] })}
            >
              + Adicionar item
            </button>
          </section>

          <section className="proposal-form-card">
            <div className="panel-title">INVESTIMENTO</div>
            <div className="proposal-segmented" role="group" aria-label="Como calcular o total">
              <button
                type="button"
                className={draft.totalMode === 'items' ? 'active' : ''}
                onClick={() => updateDraft({ totalMode: 'items' })}
              >
                Somar os itens
              </button>
              <button
                type="button"
                className={draft.totalMode === 'manual' ? 'active' : ''}
                onClick={() => updateDraft({ totalMode: 'manual' })}
              >
                Valor manual
              </button>
            </div>
            <div className="proposal-form-grid">
              {draft.totalMode === 'manual' && (
                <label className="proposal-field">
                  Valor total (R$)
                  <MoneyInput
                    value={draft.manualTotal}
                    onValue={value => updateDraft({ manualTotal: value })}
                    placeholder="Ex.: 2.500"
                    ariaLabel="Valor total manual"
                  />
                </label>
              )}
              <label className="proposal-field">
                Desconto
                <select
                  value={draft.discountType}
                  onChange={event => updateDraft({ discountType: event.target.value })}
                >
                  <option value="none">Sem desconto</option>
                  <option value="percent">Percentual (%)</option>
                  <option value="fixed">Valor fixo (R$)</option>
                </select>
              </label>
              {draft.discountType !== 'none' && (
                <label className="proposal-field">
                  {draft.discountType === 'percent' ? 'Desconto (%)' : 'Desconto (R$)'}
                  {draft.discountType === 'percent' ? (
                    <input
                      value={draft.discountValue ?? ''}
                      inputMode="decimal"
                      placeholder="Ex.: 10"
                      onChange={event =>
                        updateDraft({
                          discountValue:
                            event.target.value === ''
                              ? null
                              : Number(event.target.value.replace(',', '.')) || null,
                        })
                      }
                    />
                  ) : (
                    <MoneyInput
                      value={draft.discountValue}
                      onValue={value => updateDraft({ discountValue: value })}
                      placeholder="Ex.: 300"
                      ariaLabel="Valor do desconto"
                    />
                  )}
                </label>
              )}
            </div>
            <div className="proposal-summary">
              <div>
                <span>Subtotal</span>
                <strong>{formatMoney(proposalSubtotal(draft))}</strong>
              </div>
              {discount > 0 && (
                <div>
                  <span>Desconto</span>
                  <strong>−{formatMoney(discount)}</strong>
                </div>
              )}
              <div className="proposal-summary-total">
                <span>Total da proposta</span>
                <strong>{formatMoney(proposalTotal(draft))}</strong>
              </div>
            </div>
          </section>

          <section className="proposal-form-card">
            <div className="panel-title">PRAZO, PAGAMENTO E VALIDADE</div>
            <div className="proposal-form-grid">
              <label className="proposal-field full">
                Prazo de entrega
                <input
                  value={draft.deliveryTime}
                  onChange={event => updateDraft({ deliveryTime: event.target.value })}
                  placeholder="Ex.: 15 dias úteis após a aprovação"
                />
              </label>
              <div className="proposal-presets full">
                {DELIVERY_PRESETS.map(preset => (
                  <button
                    key={preset}
                    type="button"
                    className={`proposal-preset ${draft.deliveryTime === preset ? 'active' : ''}`}
                    onClick={() => updateDraft({ deliveryTime: preset })}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <label className="proposal-field full">
                Condições de pagamento
                <textarea
                  value={draft.paymentTerms}
                  rows={2}
                  onChange={event => updateDraft({ paymentTerms: event.target.value })}
                  placeholder="Ex.: 50% de entrada + 50% na entrega, via Pix"
                />
              </label>
              <div className="proposal-presets full">
                {PAYMENT_PRESETS.map(preset => (
                  <button
                    key={preset}
                    type="button"
                    className={`proposal-preset ${draft.paymentTerms === preset ? 'active' : ''}`}
                    onClick={() => updateDraft({ paymentTerms: preset })}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <label className="proposal-field">
                Validade (dias)
                <input
                  type="number"
                  min="1"
                  max="365"
                  value={draft.validityDays ?? ''}
                  onChange={event => {
                    const days = Number(event.target.value)
                    updateDraft({
                      validityDays: event.target.value === '' ? null : days,
                      validUntil: days > 0 ? addDaysKey(days) : draft.validUntil,
                    })
                  }}
                />
              </label>
              <label className="proposal-field">
                Válida até
                <input
                  type="date"
                  value={draft.validUntil || ''}
                  onChange={event => {
                    const validUntil = event.target.value
                    const days = validUntil
                      ? Math.max(
                          0,
                          Math.round(
                            (new Date(`${validUntil}T12:00:00`) -
                              new Date(`${todayKey()}T12:00:00`)) /
                              86400000,
                          ),
                        )
                      : draft.validityDays
                    updateDraft({ validUntil, validityDays: days })
                  }}
                />
              </label>
              <label className="proposal-field full">
                Observações
                <textarea
                  value={draft.notes}
                  rows={3}
                  onChange={event => updateDraft({ notes: event.target.value })}
                  placeholder="Ex.: Inclui 2 rodadas de ajuste. Arquivos finais em PNG, PDF e editáveis."
                />
              </label>
            </div>
          </section>

          <section className="proposal-form-card">
            <div className="panel-title">STATUS</div>
            <div className="proposal-status-actions">
              {['rascunho', 'enviada', 'aprovada', 'recusada'].map(option => (
                <button
                  key={option}
                  type="button"
                  className={`proposal-status-button is-${option} ${status === option ? 'active' : ''}`}
                  onClick={() => handleDraftStatus(option)}
                >
                  {option === 'enviada'
                    ? 'Marcar como enviada'
                    : option === 'aprovada'
                      ? 'Marcar como aprovada'
                      : option === 'recusada'
                        ? 'Marcar como recusada'
                        : 'Voltar pra rascunho'}
                </button>
              ))}
            </div>
            <p className="proposal-form-hint">
              Expirada é automática: passou a validade sem aprovação, ela expira sozinha.
              Aprovada guarda valor e data da aprovação (base do financeiro).
            </p>
          </section>
        </div>
      </motion.div>
    )
  }

  /* ---------------- prévia ---------------- */

  function renderPreview() {
    const lead = leadOf(draft)
    const number = lead ? whatsappNumber(lead) : ''
    const waLink = number
      ? `https://wa.me/${number}?text=${encodeURIComponent(proposalWhatsAppText(draft))}`
      : ''
    return (
      <motion.div className="proposal-preview" variants={riseItem} initial="hidden" animate="show">
        <div className="proposal-editor-bar">
          <button type="button" className="proposal-action" onClick={() => setView('edit')}>
            ← Editar
          </button>
          <ProposalStatusChip proposal={draft} />
          <div className="proposal-editor-bar-actions">
            <button type="button" className="proposal-action" onClick={() => copyWhatsApp(draft)}>
              Copiar texto WhatsApp
            </button>
            {waLink && (
              <a className="proposal-action" href={waLink} target="_blank" rel="noreferrer">
                Abrir no WhatsApp ↗
              </a>
            )}
            <motion.button type="button" className="primary-button" onClick={printProposal} whileTap={{ scale: 0.98 }}>
              Baixar PDF
            </motion.button>
          </div>
        </div>
        <p className="proposal-form-hint">
          "Baixar PDF" abre a impressão do navegador: escolhe "Salvar como PDF", papel A4.
          Só o documento abaixo sai no arquivo, com as cores da MB.
        </p>
        <div className="proposal-preview-stage">
          <ProposalDoc proposal={draft} />
        </div>
        {createPortal(
          <div className="proposal-print-root" aria-hidden="true">
            <ProposalDoc proposal={draft} />
          </div>,
          document.body,
        )}
      </motion.div>
    )
  }

  return (
    <motion.div className="proposals-page" variants={staggerContainer} initial="hidden" animate="show">
      <motion.div className="proposals-heading" variants={riseItem}>
        <div>
          <div className="eyebrow">COMERCIAL · PROPOSTA EM MINUTOS</div>
          <h1>Propostas.</h1>
          <p>
            Monta o escopo, o investimento e as condições — sai PDF na identidade MB e texto
            pronto pro WhatsApp. Enviou, o lead anda no CRM; aprovou, vira cliente.
          </p>
        </div>
        {view === 'list' && (
          <motion.button
            className="primary-button"
            onClick={() => openEditor(newProposal())}
            whileTap={{ scale: 0.98 }}
          >
            <span>+</span> Nova proposta
          </motion.button>
        )}
      </motion.div>

      <AnimatePresence mode="wait">
        <motion.div
          key={view}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18 }}
        >
          {view === 'list' && renderList()}
          {view === 'edit' && draft && renderEditor()}
          {view === 'preview' && draft && renderPreview()}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  )
}

export default Proposals
