import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import './Contracts.css'
import { riseItem, spotlightMove, staggerContainer } from './anim'
import { formatMoney, whatsappNumber } from './leads'
import { moneyInputValue, parseMoneyInput } from './proposals'
import {
  CONTRACT_STATUSES,
  CONTRACT_STATUS_LABELS,
  DEADLINE_TYPES,
  LEGAL_DISCLAIMER,
  PAYMENT_METHODS,
  SERVICE_TEMPLATES,
  applyContractStatus,
  applyTemplate,
  buildContractClauses,
  buildContractText,
  contractMetrics,
  contractTitle,
  contractWhatsAppText,
  deadlineLabel,
  duplicateContract,
  formatDateLong,
  newContract,
  partyQualification,
  paymentBreakdown,
  paymentSummary,
  sortContracts,
  templateById,
  valorPorExtenso,
} from './contracts'

export function ContractStatusChip({ contract }) {
  const status = contract?.status || 'rascunho'
  return (
    <span className={`contract-chip is-${status}`}>
      {CONTRACT_STATUS_LABELS[status] || status}
    </span>
  )
}

/* Campo de dinheiro pt-BR: digita "1.500,50" ou "1500", guarda número
   (mesmo padrão das Propostas). */
function MoneyInput({ value, onValue, placeholder, ariaLabel }) {
  const [text, setText] = useState(() => moneyInputValue(value))
  const [focused, setFocused] = useState(false)
  const shown = focused ? text : moneyInputValue(value)
  return (
    <input
      className="contract-money-input"
      value={shown}
      placeholder={placeholder}
      aria-label={ariaLabel}
      inputMode="decimal"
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

/* Número inteiro simples (%, parcelas, dias): vazio = null. */
function NumberInput({ value, onValue, min = 0, max, placeholder, ariaLabel }) {
  return (
    <input
      value={value ?? ''}
      placeholder={placeholder}
      aria-label={ariaLabel}
      inputMode="numeric"
      onChange={event => {
        const raw = event.target.value.replace(/[^\d]/g, '')
        if (raw === '') return onValue(null)
        let number = Number(raw)
        if (max !== undefined) number = Math.min(max, number)
        onValue(Math.max(min, number))
      }}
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

/* Documento do contrato na identidade MB — é o que sai no PDF.
   Cláusulas vêm de buildContractClauses (mesma fonte do texto puro). */
function ContractDoc({ contract }) {
  const clauses = buildContractClauses(contract)
  const city = contract.signedCity?.trim() || '[preencher cidade]'
  const date = formatDateLong(contract.signedDate) || '[preencher data]'
  return (
    <article className="contract-doc">
      <header className="contract-doc-head">
        <div className="contract-doc-brand">
          <img src={`${import.meta.env.BASE_URL}favicon.png`} alt="" aria-hidden="true" />
          <div>
            <strong>MB DESIGN</strong>
            <span>E DESENVOLVIMENTO</span>
          </div>
        </div>
        <div className="contract-doc-kicker">CONTRATO</div>
      </header>
      <div className="contract-doc-lima" aria-hidden="true" />

      <div className="contract-doc-body">
        <h2>{contractTitle(contract)}</h2>

        <div className="contract-doc-parties">
          <p>
            <span>CONTRATANTE</span>
            {partyQualification(contract.client, 'CONTRATANTE')}.
          </p>
          <p>
            <span>CONTRATADA</span>
            {partyQualification(contract.contractor, 'CONTRATADA')}.
          </p>
          <p className="contract-doc-intro">
            As partes acima têm entre si justo e contratado o presente Contrato de Prestação
            de Serviços, que se regerá pelas cláusulas seguintes:
          </p>
        </div>

        <div className="contract-doc-summary">
          <div>
            <span>SERVIÇO</span>
            <strong>{contract.serviceTitle || templateById(contract.serviceType).label}</strong>
          </div>
          <div>
            <span>VALOR TOTAL</span>
            <strong>{formatMoney(contract.totalValue)}</strong>
          </div>
          <div>
            <span>PAGAMENTO</span>
            <strong>{paymentSummary(contract)}</strong>
          </div>
          <div>
            <span>PRAZO</span>
            <strong>{deadlineLabel(contract)}</strong>
          </div>
        </div>

        {clauses.map(clause => (
          <section className="contract-doc-clause" key={clause.number}>
            <h3>
              <span>{String(clause.number).padStart(2, '0')}</span>
              Cláusula {clause.ordinal.toLowerCase()} — {clause.title}
            </h3>
            {clause.paragraphs.map((paragraph, index) =>
              paragraph.startsWith('• ') ? (
                <p className="contract-doc-bullet" key={index}>
                  {paragraph}
                </p>
              ) : (
                <p key={index}>{paragraph}</p>
              ),
            )}
          </section>
        ))}

        <p className="contract-doc-closing">
          E, por estarem assim justas e contratadas, as partes assinam o presente contrato
          em {city}, em {date}.
        </p>

        <footer className="contract-doc-signatures">
          <div>
            <div className="contract-doc-sign-line" aria-hidden="true" />
            <strong>{contract.client?.name || '[nome do cliente]'}</strong>
            <span>
              CONTRATANTE
              {contract.client?.document ? ` · CPF/CNPJ ${contract.client.document}` : ''}
            </span>
          </div>
          <div>
            <div className="contract-doc-sign-line" aria-hidden="true" />
            <strong>{contract.contractor?.name || 'MB Design e Desenvolvimento'}</strong>
            <span>
              CONTRATADA
              {contract.contractor?.document
                ? ` · CPF/CNPJ ${contract.contractor.document}`
                : ''}
              {contract.contractor?.representative
                ? ` · ${contract.contractor.representative}`
                : ''}
            </span>
          </div>
        </footer>
      </div>
    </article>
  )
}

/* Imprimir = PDF: isola o documento (portal fora do app) e chama a
   impressão do navegador — "Salvar como PDF", A4, cores fiéis.
   Mesmo padrão das Propostas (classe própria, sem colidir). */
function printContract() {
  document.body.classList.add('printing-contract')
  const cleanup = () => document.body.classList.remove('printing-contract')
  window.addEventListener('afterprint', cleanup, { once: true })
  window.setTimeout(cleanup, 60000)
  window.print()
}

function Contracts({
  contracts = [],
  onChangeContracts,
  clients = [],
  leads = [],
  onCreateReceipt,
  onCreateTransaction,
  toast: toastProp,
}) {
  const toast = toastProp || (() => {})
  const [view, setView] = useState('list') // list | edit
  const [draft, setDraft] = useState(null)
  const [mobileTab, setMobileTab] = useState('form') // form | preview (mobile)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('todas')
  const [busyAction, setBusyAction] = useState('') // receipt | transaction

  const metrics = contractMetrics(contracts)

  const visible = useMemo(
    () =>
      sortContracts(contracts).filter(contract => {
        const term = search.trim().toLowerCase()
        const matchesSearch =
          !term ||
          `${contract.client?.name || ''} ${contract.serviceTitle || ''} ${templateById(contract.serviceType).label}`
            .toLowerCase()
            .includes(term)
        const matchesStatus =
          statusFilter === 'todas' || contract.status === statusFilter
        return matchesSearch && matchesStatus
      }),
    [contracts, search, statusFilter],
  )

  function openEditor(contract, tab = 'form') {
    setDraft(JSON.parse(JSON.stringify(contract)))
    setMobileTab(tab)
    setView('edit')
  }

  /* Salva (insere ou atualiza) e devolve a versão salva. */
  function saveContract(contract, { silent = false } = {}) {
    const saved = { ...contract, updatedAt: new Date().toISOString() }
    const exists = contracts.some(item => item.id === saved.id)
    onChangeContracts(
      exists
        ? contracts.map(item => (item.id === saved.id ? saved : item))
        : [saved, ...contracts],
    )
    if (!silent) toast('Contrato salvo.')
    return saved
  }

  function changeStatus(contract, status) {
    const saved = saveContract(applyContractStatus(contract, status), { silent: true })
    toast(`Contrato: ${CONTRACT_STATUS_LABELS[status]}.`)
    return saved
  }

  function deleteContract(contract) {
    if (
      !window.confirm(
        `Excluir o contrato de ${contract.client?.name || 'sem nome'} (${contract.serviceTitle || 'serviço'})? Essa ação não tem volta.`,
      )
    )
      return
    onChangeContracts(contracts.filter(item => item.id !== contract.id))
    toast('Contrato excluído.')
    if (draft?.id === contract.id) setView('list')
  }

  function duplicate(contract, { open = false } = {}) {
    const copy = duplicateContract(contract)
    onChangeContracts([copy, ...contracts])
    toast('Contrato duplicado como rascunho (sem recibo/receita vinculados).')
    if (open) openEditor(copy)
    return copy
  }

  async function copyWhatsApp(contract) {
    const ok = await copyText(contractWhatsAppText(contract))
    toast(
      ok
        ? 'Texto de envio copiado — cola no WhatsApp, anexa o PDF e envia.'
        : 'Não consegui copiar automaticamente. Tenta de novo ou copia na mão.',
    )
  }

  async function copyFullText(contract) {
    const ok = await copyText(buildContractText(contract))
    toast(ok ? 'Texto completo do contrato copiado.' : 'Não consegui copiar automaticamente.')
  }

  /* Recibo / receita: chama o pai uma única vez por contrato.
     O id retornado (string ou { id }) fica gravado no contrato e o
     botão desabilita — sem duplicar lançamento. Se o pai não
     devolver id, gravamos 'gerado' como marca anti-duplicação. */
  async function runLinkedAction(contract, kind) {
    const isReceipt = kind === 'receipt'
    const handler = isReceipt ? onCreateReceipt : onCreateTransaction
    const idField = isReceipt ? 'receiptId' : 'transactionId'
    const atField = isReceipt ? 'receiptAt' : 'transactionAt'
    if (contract[idField] || busyAction) return
    if (!handler) {
      toast(
        isReceipt
          ? 'Geração de recibo ainda não conectada nesta tela.'
          : 'Lançamento de receita ainda não conectado nesta tela.',
      )
      return
    }
    if (!contract.client?.name?.trim()) {
      toast('Preenche o nome do cliente antes de gerar.')
      return
    }
    if (!Number(contract.totalValue)) {
      toast('Preenche o valor total do contrato antes de gerar.')
      return
    }
    setBusyAction(kind)
    try {
      /* Garante o contrato na lista antes do pai criar o vínculo. */
      const saved = saveContract(contract, { silent: true })
      const result = await handler(saved)
      const linkedId =
        (typeof result === 'string' && result) || result?.id || 'gerado'
      const linked = saveContract(
        { ...saved, [idField]: linkedId, [atField]: new Date().toISOString() },
        { silent: true },
      )
      if (draft?.id === linked.id) setDraft(linked)
      toast(
        isReceipt
          ? 'Recibo gerado a partir do contrato.'
          : 'Receita lançada a partir do contrato.',
      )
    } catch {
      toast(
        isReceipt
          ? 'Não consegui gerar o recibo. Nada foi duplicado — tenta de novo.'
          : 'Não consegui lançar a receita. Nada foi duplicado — tenta de novo.',
      )
    } finally {
      setBusyAction('')
    }
  }

  function linkedButtons(contract, { compact = false } = {}) {
    return (
      <>
        <button
          type="button"
          className="contract-action"
          disabled={Boolean(contract.receiptId) || busyAction === 'receipt'}
          onClick={() => runLinkedAction(contract, 'receipt')}
          title={
            contract.receiptId
              ? 'Recibo já gerado pra este contrato'
              : 'Gerar recibo a partir deste contrato'
          }
        >
          {contract.receiptId ? '✓ Recibo gerado' : compact ? 'Recibo' : 'Gerar recibo'}
        </button>
        <button
          type="button"
          className="contract-action"
          disabled={Boolean(contract.transactionId) || busyAction === 'transaction'}
          onClick={() => runLinkedAction(contract, 'transaction')}
          title={
            contract.transactionId
              ? 'Receita já lançada pra este contrato'
              : 'Lançar receita no Financeiro a partir deste contrato'
          }
        >
          {contract.transactionId
            ? '✓ Receita lançada'
            : compact
              ? 'Receita'
              : 'Lançar receita'}
        </button>
      </>
    )
  }

  function legalNotice() {
    return (
      <div className="contract-legal-notice" role="note">
        <strong>Aviso honesto:</strong> {LEGAL_DISCLAIMER}
      </div>
    )
  }

  /* ---------------- lista ---------------- */

  function renderList() {
    return (
      <motion.div
        className="contracts-list-wrap"
        variants={staggerContainer}
        initial="hidden"
        animate="show"
      >
        <motion.div variants={riseItem}>{legalNotice()}</motion.div>

        <motion.div className="contracts-overview" variants={staggerContainer}>
          <motion.div className="contract-metric spotlight" variants={riseItem} onMouseMove={spotlightMove}>
            <span>ASSINADOS</span>
            <strong className="contract-metric-money">{formatMoney(metrics.signedTotal)}</strong>
            <small>{metrics.signedCount} contrato(s) assinado(s)</small>
          </motion.div>
          <motion.div className="contract-metric spotlight" variants={riseItem} onMouseMove={spotlightMove}>
            <span>AGUARDANDO ASSINATURA</span>
            <strong className="contract-metric-money">{formatMoney(metrics.sentTotal)}</strong>
            <small>{metrics.sentCount} enviado(s), ainda sem assinatura</small>
          </motion.div>
          <motion.div className="contract-metric spotlight" variants={riseItem} onMouseMove={spotlightMove}>
            <span>RASCUNHOS</span>
            <strong>{metrics.draftCount}</strong>
            <small>Começados e ainda não enviados</small>
          </motion.div>
        </motion.div>

        <motion.div className="contracts-toolbar" variants={riseItem}>
          <input
            className="contract-search"
            placeholder="Buscar por cliente ou serviço..."
            value={search}
            onChange={event => setSearch(event.target.value)}
            aria-label="Buscar contratos"
          />
          <div className="contract-filters" role="group" aria-label="Filtrar por status">
            {['todas', ...CONTRACT_STATUSES].map(status => (
              <button
                key={status}
                type="button"
                className={`contract-filter ${statusFilter === status ? 'active' : ''}`}
                onClick={() => setStatusFilter(status)}
              >
                {status === 'todas' ? 'Todos' : CONTRACT_STATUS_LABELS[status]}
              </button>
            ))}
          </div>
        </motion.div>

        {contracts.length === 0 ? (
          <motion.div className="contracts-empty" variants={riseItem}>
            <h3>Nenhum contrato ainda.</h3>
            <p>
              Escolhe o modelo do serviço (website, landing page, social media, identidade
              visual, UI/UX ou solução digital), preenche cliente e valor — escopo, cláusulas
              e valor por extenso já vêm montados. Depois é baixar o PDF e mandar no WhatsApp.
            </p>
            <div className="contract-template-picks">
              {SERVICE_TEMPLATES.map(template => (
                <button
                  key={template.id}
                  type="button"
                  className="contract-template-pick"
                  onClick={() => openEditor(newContract({ serviceType: template.id }))}
                >
                  {template.label}
                </button>
              ))}
            </div>
          </motion.div>
        ) : visible.length === 0 ? (
          <motion.div className="contracts-empty" variants={riseItem}>
            <h3>Nenhum contrato com esse filtro.</h3>
            <p>Limpa a busca ou troca o status pra ver todos.</p>
          </motion.div>
        ) : (
          <motion.div className="contract-list" variants={staggerContainer}>
            {visible.map(contract => (
              <motion.article
                key={contract.id}
                layout
                className="contract-card spotlight"
                variants={riseItem}
                whileHover={{ y: -3 }}
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                onMouseMove={spotlightMove}
              >
                <div className="contract-card-head">
                  <div className="contract-card-title">
                    <strong>{contract.client?.name || 'Cliente sem nome'}</strong>
                    <small>
                      {contract.serviceTitle || templateById(contract.serviceType).label}
                      {' · '}
                      {templateById(contract.serviceType).label}
                    </small>
                  </div>
                  <ContractStatusChip contract={contract} />
                </div>
                <div className="contract-card-meta">
                  <span className="contract-card-total">{formatMoney(contract.totalValue)}</span>
                  <span>{paymentSummary(contract)}</span>
                  <span>Prazo: {deadlineLabel(contract)}</span>
                  {contract.signedAt && contract.status === 'assinado' && (
                    <span>
                      Assinado em {new Date(contract.signedAt).toLocaleDateString('pt-BR')}
                    </span>
                  )}
                </div>
                <div className="contract-card-actions">
                  <button
                    type="button"
                    className="contract-action is-primary"
                    onClick={() => openEditor(contract)}
                  >
                    Abrir
                  </button>
                  <button
                    type="button"
                    className="contract-action"
                    onClick={() => openEditor(contract, 'preview')}
                  >
                    Prévia / PDF
                  </button>
                  <button
                    type="button"
                    className="contract-action"
                    onClick={() => copyWhatsApp(contract)}
                  >
                    Copiar WhatsApp
                  </button>
                  {linkedButtons(contract, { compact: true })}
                  <button
                    type="button"
                    className="contract-action"
                    onClick={() => duplicate(contract)}
                  >
                    Duplicar
                  </button>
                  <label className="contract-status-select">
                    Status
                    <select
                      value={contract.status}
                      onChange={event => changeStatus(contract, event.target.value)}
                      aria-label={`Status do contrato de ${contract.client?.name || 'cliente'}`}
                    >
                      {CONTRACT_STATUSES.map(option => (
                        <option key={option} value={option}>
                          {CONTRACT_STATUS_LABELS[option]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="contract-action is-danger"
                    onClick={() => deleteContract(contract)}
                  >
                    Excluir
                  </button>
                </div>
              </motion.article>
            ))}
          </motion.div>
        )}
      </motion.div>
    )
  }

  /* ---------------- editor ---------------- */

  function updateDraft(patch) {
    setDraft(previous => ({ ...previous, ...patch }))
  }

  function updateParty(party, patch) {
    setDraft(previous => ({ ...previous, [party]: { ...previous[party], ...patch } }))
  }

  /* Seletor único: manual / cliente cadastrado / lead do CRM.
     Escolher preenche nome (e e-mail/telefone quando existem),
     sem apagar documento/endereço já digitados. */
  function partySourceValue() {
    if (draft.clientId) return `client:${draft.clientId}`
    if (draft.leadId) return `lead:${draft.leadId}`
    return ''
  }

  function choosePartySource(value) {
    if (!value) {
      updateDraft({ clientId: '', leadId: '' })
      return
    }
    const [kind, id] = value.split(/:(.+)/)
    if (kind === 'client') {
      const client = clients.find(item => item.id === id)
      setDraft(previous => ({
        ...previous,
        clientId: id,
        leadId: '',
        client: {
          ...previous.client,
          name: client?.name || previous.client.name,
          email: client?.email || previous.client.email,
          phone: client?.phone || client?.whatsapp || previous.client.phone,
          document: client?.document || previous.client.document,
          address: client?.address || previous.client.address,
        },
      }))
    } else {
      const lead = leads.find(item => item.id === id)
      setDraft(previous => ({
        ...previous,
        leadId: id,
        clientId: '',
        client: {
          ...previous.client,
          name: lead?.name || previous.client.name,
          email: lead?.email || previous.client.email,
          phone: lead?.whatsapp || previous.client.phone,
        },
      }))
    }
  }

  function chooseTemplate(templateId) {
    if (templateId === draft.serviceType) return
    const current = templateById(draft.serviceType)
    const scopeEdited = draft.scope.trim() && draft.scope.trim() !== current.scope.trim()
    if (
      scopeEdited &&
      !window.confirm(
        'Trocar o modelo substitui escopo, entregáveis, prazo e revisões pelos textos do novo modelo. Continuar?',
      )
    ) {
      return
    }
    setDraft(previous => applyTemplate(previous, templateId))
  }

  function handleSaveDraft() {
    if (!draft.client.name.trim()) {
      toast('Preenche o nome do cliente antes de salvar.')
      return null
    }
    const saved = saveContract(draft)
    setDraft(saved)
    const missing = []
    if (!draft.client.document.trim()) missing.push('CPF/CNPJ do cliente')
    if (!Number(draft.totalValue)) missing.push('valor total')
    if (!draft.signedCity.trim()) missing.push('cidade de assinatura')
    if (missing.length) {
      toast(`Salvo como rascunho. Ainda falta: ${missing.join(', ')} — sai como [preencher] no PDF.`)
    }
    return saved
  }

  function handleDraftStatus(status) {
    if (!draft.client.name.trim()) {
      toast('Preenche o nome do cliente antes de mudar o status.')
      return
    }
    setDraft(changeStatus(draft, status))
  }

  function renderEditor() {
    const pay = paymentBreakdown(draft)
    const extenso = valorPorExtenso(draft.totalValue)
    const phone = whatsappNumber({ whatsapp: draft.client.phone })
    const waLink = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(contractWhatsAppText(draft))}`
      : ''

    return (
      <motion.div className="contract-editor" variants={riseItem} initial="hidden" animate="show">
        <div className="contract-editor-bar">
          <button type="button" className="contract-action" onClick={() => setView('list')}>
            ← Contratos
          </button>
          <ContractStatusChip contract={draft} />
          <div className="contract-editor-bar-actions">
            <button type="button" className="contract-action" onClick={() => copyWhatsApp(draft)}>
              Copiar WhatsApp
            </button>
            {waLink && (
              <a className="contract-action" href={waLink} target="_blank" rel="noreferrer">
                Abrir no WhatsApp ↗
              </a>
            )}
            <motion.button
              type="button"
              className="contract-action"
              onClick={printContract}
              whileTap={{ scale: 0.98 }}
            >
              Baixar PDF
            </motion.button>
            <motion.button
              type="button"
              className="primary-button"
              onClick={handleSaveDraft}
              whileTap={{ scale: 0.98 }}
            >
              Salvar contrato
            </motion.button>
          </div>
        </div>

        {legalNotice()}

        {/* Mobile: alterna formulário/prévia. Desktop: os dois lado a lado. */}
        <div className="contract-mobile-tabs" role="group" aria-label="Formulário ou prévia">
          <button
            type="button"
            className={mobileTab === 'form' ? 'active' : ''}
            onClick={() => setMobileTab('form')}
          >
            Formulário
          </button>
          <button
            type="button"
            className={mobileTab === 'preview' ? 'active' : ''}
            onClick={() => setMobileTab('preview')}
          >
            Prévia A4
          </button>
        </div>

        <div className={`contract-editor-layout show-${mobileTab}`}>
          <div className="contract-form">
            <section className="contract-form-card">
              <div className="panel-title">CLIENTE (CONTRATANTE)</div>
              <div className="contract-form-grid">
                <label className="contract-field full">
                  Preencher a partir de
                  <select
                    value={partySourceValue()}
                    onChange={event => choosePartySource(event.target.value)}
                  >
                    <option value="">Manual (digitar abaixo)</option>
                    {clients.length > 0 && (
                      <optgroup label="Clientes cadastrados">
                        {clients.map(client => (
                          <option key={client.id} value={`client:${client.id}`}>
                            {client.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {leads.length > 0 && (
                      <optgroup label="Leads do CRM">
                        {leads.map(lead => (
                          <option key={lead.id} value={`lead:${lead.id}`}>
                            {lead.name} ({lead.stage})
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </label>
                <label className="contract-field full">
                  Nome completo / razão social *
                  <input
                    value={draft.client.name}
                    onChange={event => updateParty('client', { name: event.target.value })}
                    placeholder="Ex.: Ana Silva ou Clínica Aurora LTDA"
                  />
                </label>
                <label className="contract-field">
                  CPF / CNPJ
                  <input
                    value={draft.client.document}
                    onChange={event => updateParty('client', { document: event.target.value })}
                    placeholder="Ex.: 123.456.789-00"
                    inputMode="numeric"
                  />
                </label>
                <label className="contract-field">
                  E-mail
                  <input
                    type="email"
                    value={draft.client.email}
                    onChange={event => updateParty('client', { email: event.target.value })}
                    placeholder="cliente@email.com"
                  />
                </label>
                <label className="contract-field full">
                  Endereço completo
                  <input
                    value={draft.client.address}
                    onChange={event => updateParty('client', { address: event.target.value })}
                    placeholder="Rua, número, bairro, cidade/UF, CEP"
                  />
                </label>
                <label className="contract-field full">
                  WhatsApp (pra abrir a conversa com o texto pronto)
                  <input
                    value={draft.client.phone}
                    onChange={event => updateParty('client', { phone: event.target.value })}
                    placeholder="Ex.: (11) 99999-9999"
                    inputMode="tel"
                  />
                </label>
              </div>
            </section>

            <section className="contract-form-card">
              <div className="panel-title">CONTRATADA</div>
              <div className="contract-form-grid">
                <label className="contract-field full">
                  Nome / razão social
                  <input
                    value={draft.contractor.name}
                    onChange={event => updateParty('contractor', { name: event.target.value })}
                    placeholder="MB Design e Desenvolvimento"
                  />
                </label>
                <label className="contract-field">
                  CPF / CNPJ
                  <input
                    value={draft.contractor.document}
                    onChange={event =>
                      updateParty('contractor', { document: event.target.value })
                    }
                    placeholder="Seu CPF ou CNPJ"
                    inputMode="numeric"
                  />
                </label>
                <label className="contract-field">
                  Representante
                  <input
                    value={draft.contractor.representative || ''}
                    onChange={event =>
                      updateParty('contractor', { representative: event.target.value })
                    }
                    placeholder="Ex.: Matheus Braz"
                  />
                </label>
                <label className="contract-field full">
                  Endereço
                  <input
                    value={draft.contractor.address}
                    onChange={event => updateParty('contractor', { address: event.target.value })}
                    placeholder="Rua, número, bairro, cidade/UF, CEP"
                  />
                </label>
                <label className="contract-field full">
                  E-mail
                  <input
                    type="email"
                    value={draft.contractor.email}
                    onChange={event => updateParty('contractor', { email: event.target.value })}
                    placeholder="seu@email.com"
                  />
                </label>
              </div>
            </section>

            <section className="contract-form-card">
              <div className="panel-title">SERVIÇO E ESCOPO</div>
              <div className="contract-template-picks" role="group" aria-label="Modelo de serviço">
                {SERVICE_TEMPLATES.map(template => (
                  <button
                    key={template.id}
                    type="button"
                    className={`contract-template-pick ${draft.serviceType === template.id ? 'active' : ''}`}
                    onClick={() => chooseTemplate(template.id)}
                  >
                    {template.label}
                  </button>
                ))}
              </div>
              <div className="contract-form-grid">
                <label className="contract-field full">
                  Título do serviço
                  <input
                    value={draft.serviceTitle}
                    onChange={event => updateDraft({ serviceTitle: event.target.value })}
                    placeholder="Ex.: Criação de website institucional"
                  />
                </label>
                <label className="contract-field full">
                  Escopo (editável — é o texto da cláusula)
                  <textarea
                    value={draft.scope}
                    rows={6}
                    onChange={event => updateDraft({ scope: event.target.value })}
                  />
                </label>
                <label className="contract-field full">
                  Entregáveis (um por linha)
                  <textarea
                    value={draft.deliverables}
                    rows={4}
                    onChange={event => updateDraft({ deliverables: event.target.value })}
                  />
                </label>
              </div>
              <p className="contract-form-hint">
                Fora do escopo, obrigações e direitos de uso já vêm do modelo{' '}
                <strong>{templateById(draft.serviceType).label}</strong> nas cláusulas da
                prévia. Ajusta o escopo aqui que o documento atualiza na hora.
              </p>
            </section>

            <section className="contract-form-card">
              <div className="panel-title">VALOR E PAGAMENTO</div>
              <div className="contract-form-grid">
                <label className="contract-field">
                  Valor total (R$) *
                  <MoneyInput
                    value={draft.totalValue}
                    onValue={value => updateDraft({ totalValue: value })}
                    placeholder="Ex.: 2.500"
                    ariaLabel="Valor total do contrato"
                  />
                </label>
                <label className="contract-field">
                  Forma de pagamento
                  <select
                    value={draft.paymentMethod}
                    onChange={event => updateDraft({ paymentMethod: event.target.value })}
                  >
                    {PAYMENT_METHODS.map(method => (
                      <option key={method} value={method}>
                        {method}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="contract-field">
                  Entrada (%)
                  <NumberInput
                    value={draft.downPaymentPercent}
                    onValue={value => updateDraft({ downPaymentPercent: value ?? 0 })}
                    min={0}
                    max={100}
                    placeholder="50"
                    ariaLabel="Percentual de entrada"
                  />
                </label>
                <label className="contract-field">
                  Parcelas do saldo
                  <NumberInput
                    value={draft.installments}
                    onValue={value => updateDraft({ installments: value ?? 1 })}
                    min={1}
                    max={36}
                    placeholder="1"
                    ariaLabel="Número de parcelas do saldo"
                  />
                </label>
              </div>
              <div className="contract-summary">
                <div>
                  <span>Total</span>
                  <strong>{formatMoney(pay.total)}</strong>
                </div>
                {pay.downPayment > 0 && pay.downPaymentPercent < 100 && (
                  <div>
                    <span>Entrada ({pay.downPaymentPercent}%)</span>
                    <strong>{formatMoney(pay.downPayment)}</strong>
                  </div>
                )}
                {pay.balance > 0 && (
                  <div>
                    <span>
                      Saldo
                      {pay.installmentCount > 1
                        ? ` em ${pay.installmentCount}x de ${formatMoney(pay.installmentValue)}`
                        : ''}
                    </span>
                    <strong>{formatMoney(pay.balance)}</strong>
                  </div>
                )}
                {extenso && (
                  <p className="contract-extenso">
                    Por extenso: <em>{extenso}</em>
                  </p>
                )}
              </div>
            </section>

            <section className="contract-form-card">
              <div className="panel-title">PRAZO E CONDIÇÕES</div>
              <div className="contract-form-grid">
                <label className="contract-field">
                  Prazo / vigência
                  <NumberInput
                    value={draft.deadlineDays}
                    onValue={value => updateDraft({ deadlineDays: value })}
                    min={1}
                    max={365}
                    placeholder="30"
                    ariaLabel="Prazo em dias ou meses"
                  />
                </label>
                <label className="contract-field">
                  Tipo de prazo
                  <select
                    value={draft.deadlineType}
                    onChange={event => updateDraft({ deadlineType: event.target.value })}
                  >
                    {DEADLINE_TYPES.map(type => (
                      <option key={type.id} value={type.id}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="contract-field">
                  Revisões incluídas
                  <NumberInput
                    value={draft.revisionsIncluded}
                    onValue={value => updateDraft({ revisionsIncluded: value ?? 0 })}
                    min={0}
                    max={20}
                    placeholder="2"
                    ariaLabel="Rodadas de revisão incluídas"
                  />
                </label>
                <label className="contract-field">
                  Multa por atraso (%)
                  <NumberInput
                    value={draft.lateFeePercent}
                    onValue={value => updateDraft({ lateFeePercent: value ?? 0 })}
                    min={0}
                    max={20}
                    placeholder="2"
                    ariaLabel="Multa por atraso em percentual"
                  />
                </label>
                <label className="contract-field">
                  Juros ao mês (%)
                  <NumberInput
                    value={draft.lateInterestPercent}
                    onValue={value => updateDraft({ lateInterestPercent: value ?? 0 })}
                    min={0}
                    max={10}
                    placeholder="1"
                    ariaLabel="Juros de atraso ao mês em percentual"
                  />
                </label>
                <label className="contract-field">
                  Aviso de rescisão (dias)
                  <NumberInput
                    value={draft.terminationNoticeDays}
                    onValue={value => updateDraft({ terminationNoticeDays: value ?? 0 })}
                    min={0}
                    max={180}
                    placeholder="15"
                    ariaLabel="Dias de aviso prévio para rescisão"
                  />
                </label>
                <label className="contract-field full contract-toggle">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.allowPortfolio)}
                    onChange={event => updateDraft({ allowPortfolio: event.target.checked })}
                  />
                  <span>Posso mostrar o trabalho no portfólio e nas redes da MB</span>
                </label>
                <label className="contract-field full contract-toggle">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.confidentiality)}
                    onChange={event => updateDraft({ confidentiality: event.target.checked })}
                  />
                  <span>Cláusula de confidencialidade</span>
                </label>
                {draft.confidentiality && (
                  <label className="contract-field">
                    Sigilo após o fim (meses)
                    <NumberInput
                      value={draft.confidentialityMonths}
                      onValue={value => updateDraft({ confidentialityMonths: value ?? 12 })}
                      min={1}
                      max={60}
                      placeholder="12"
                      ariaLabel="Meses de confidencialidade após o término"
                    />
                  </label>
                )}
                <label className="contract-field full">
                  Condições adicionais combinadas (opcional, vira cláusula)
                  <textarea
                    value={draft.extraClauses}
                    rows={3}
                    onChange={event => updateDraft({ extraClauses: event.target.value })}
                    placeholder="Ex.: Inclui 1 reunião semanal de alinhamento durante o projeto."
                  />
                </label>
              </div>
            </section>

            <section className="contract-form-card">
              <div className="panel-title">ASSINATURA E FORO</div>
              <div className="contract-form-grid">
                <label className="contract-field">
                  Cidade de assinatura
                  <input
                    value={draft.signedCity}
                    onChange={event => updateDraft({ signedCity: event.target.value })}
                    placeholder="Ex.: São Paulo/SP"
                  />
                </label>
                <label className="contract-field">
                  Data
                  <input
                    type="date"
                    value={draft.signedDate || ''}
                    onChange={event => updateDraft({ signedDate: event.target.value })}
                  />
                </label>
                <label className="contract-field full">
                  Foro (cidade) — vazio usa a cidade de assinatura
                  <input
                    value={draft.forumCity}
                    onChange={event => updateDraft({ forumCity: event.target.value })}
                    placeholder="Ex.: São Paulo/SP"
                  />
                </label>
              </div>
            </section>

            <section className="contract-form-card">
              <div className="panel-title">STATUS E AÇÕES</div>
              <div className="contract-status-actions">
                {CONTRACT_STATUSES.map(status => (
                  <button
                    key={status}
                    type="button"
                    className={`contract-status-button is-${status} ${draft.status === status ? 'active' : ''}`}
                    onClick={() => handleDraftStatus(status)}
                  >
                    {CONTRACT_STATUS_LABELS[status]}
                  </button>
                ))}
              </div>
              <div className="contract-editor-actions">
                {linkedButtons(draft)}
                <button
                  type="button"
                  className="contract-action"
                  onClick={() => copyFullText(draft)}
                >
                  Copiar texto completo
                </button>
                <button
                  type="button"
                  className="contract-action"
                  onClick={() => duplicate(draft, { open: true })}
                >
                  Duplicar
                </button>
                <button
                  type="button"
                  className="contract-action is-danger"
                  onClick={() => deleteContract(draft)}
                >
                  Excluir
                </button>
              </div>
              <p className="contract-form-hint">
                "Gerar recibo" e "Lançar receita" usam este contrato uma única vez — depois
                de gerados, os botões travam pra não duplicar lançamento.
              </p>
            </section>
          </div>

          <div className="contract-preview">
            <div className="contract-preview-bar">
              <span>PRÉVIA AO VIVO · A4</span>
              <motion.button
                type="button"
                className="primary-button"
                onClick={printContract}
                whileTap={{ scale: 0.98 }}
              >
                Baixar PDF
              </motion.button>
            </div>
            <p className="contract-form-hint">
              "Baixar PDF" abre a impressão do navegador: escolhe "Salvar como PDF", papel
              A4. Só o documento abaixo sai no arquivo, com as cores da MB. Campo vazio sai
              como [preencher] — confere antes de enviar.
            </p>
            <div className="contract-preview-stage">
              <ContractDoc contract={draft} />
            </div>
          </div>
        </div>

        {createPortal(
          <div className="contract-print-root" aria-hidden="true">
            <ContractDoc contract={draft} />
          </div>,
          document.body,
        )}
      </motion.div>
    )
  }

  return (
    <motion.div
      className="contracts-page"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      <motion.div className="contracts-heading" variants={riseItem}>
        <div>
          <div className="eyebrow">COMERCIAL · CONTRATO EM MINUTOS</div>
          <h1>Contratos.</h1>
          <p>
            Escolhe o modelo do serviço, preenche cliente e valor — escopo, cláusulas, parcelas
            e valor por extenso já vêm montados na identidade MB. Baixa o PDF, manda no
            WhatsApp e acompanha até assinar.
          </p>
        </div>
        {view === 'list' && (
          <motion.button
            className="primary-button"
            onClick={() => openEditor(newContract())}
            whileTap={{ scale: 0.98 }}
          >
            <span>+</span> Novo contrato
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
        </motion.div>
      </AnimatePresence>
    </motion.div>
  )
}

export default Contracts
