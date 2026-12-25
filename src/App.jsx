import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import './App.css'
import { FeedbackProvider } from './feedback'
import { riseItem, spotlightMove, staggerContainer, useFeedback } from './anim'
import Clients from './Clients'
import Editor from './Editor'
import Leads from './Leads'
import Captacao from './Captacao'
import Criar from './Criar'
import Reels from './Reels'
import Central from './Central'
import { centralState, precisaDeVoce } from './central'
import { captacaoState, upsertCaptacao } from './captacao'
import Calendar from './Calendar'
import Production from './Production'
import Notes from './Notes'
import { NOTES_KEY, readNotes } from './notes'
import { POSTS_KEY, productionCounts, readPosts, toKey } from './posts'
import Settings from './Settings'
import Templates from './Templates'
import Identity from './Identity'
import { TEMPLATES_KEY, projectFromTemplate, readTemplates, templateFromProject } from './templates'
import GlobalSearch from './GlobalSearch'
import Approvals, { ApprovalCreateModal, ApprovalStatusChip } from './Approvals'
import Proposals from './Proposals'
import Finance from './Finance'
import Contracts from './Contracts'
import Management from './Management'
import Briefings from './Briefings'
import Calculator from './Calculator'
import ThemeToggle from './ThemeToggle'
import { LiveClock } from './Clock'
import { NotificationBell } from './Notifications'
import { BRIEFINGS_KEY, processBriefingResponses, readBriefings, unseenBriefings, briefingTokenFromLocation } from './briefings'
import { PACKAGES_KEY, readPackages } from './calculator'
import {
  buildNotifications,
  dismiss as dismissNotification,
  fireBrowserNotifications,
  markAllRead as markAllNotificationsRead,
  markRead as markNotificationRead,
  notificationPermission,
  readNotificationState,
  saveNotificationState,
} from './notifications'
import { CONTRACTS_KEY, readContracts } from './contracts'
import { MANAGEMENT_KEY, RECEIPTS_KEY, SUBSCRIPTIONS_KEY, TIMELOGS_KEY, dueSoon, newReceipt, readManagement, readReceipts, readSubscriptions, readTimelogs, settingsItem } from './management'
import {
  TRANSACTIONS_KEY,
  financeSuggestions,
  readTransactions,
  todayKey as financeTodayKey,
} from './finance'
import {
  PROPOSALS_KEY,
  proposalTotal,
  readProposals,
} from './proposals'
import PublicApproval from './PublicApproval'
import PublicBriefing from './PublicBriefing'
import {
  APPROVALS_KEY,
  latestApprovalFor,
  processApprovalResponses,
  readApprovals,
  tokenFromLocation,
  unseenResponses,
} from './approvals'
import Login, { ConfigMissing } from './Login'
import { getSupabase, isConfigured, isEmptyData, pullAll, pullApprovals, pullBriefings, pushDiff, translateAuthError } from './cloud.js'
import {
  LEADS_KEY,
  applyStageChange,
  clientFromLead,
  findClientForLead,
  leadMetrics,
  readLeads,
} from './leads'

const CLIENTS_KEY = 'mb-carousel-clients'
const PROJECTS_KEY = 'mb-carousel-projects'

// v31 glass: mesmas telas, agrupadas nas 5 seções da prévia aprovada
// (Conteúdo, Clientes e venda, Dinheiro, Criação, Sistema).
const navigation = [
  { label: 'Conteúdo', items: ['Central', 'Pauta', 'Reels', 'Meus carrosséis', 'Calendário', 'Produção', 'Aprovações', 'Briefings', 'Notas'] },
  { label: 'Clientes e venda', items: ['Clientes', 'Captação', 'Leads', 'Propostas'] },
  { label: 'Dinheiro', items: ['Calculadora', 'Financeiro', 'Contratos', 'Gestão'] },
  { label: 'Criação', items: ['Criar', 'Novo carrossel', 'Biblioteca de templates', 'Identidade visual'] },
  { label: 'Sistema', items: ['Configurações'] },
]

const icons = {
  Central: '◫',
  Pauta: '✦',
  Reels: '▶',
  'Meus carrosséis': '▤',
  Calendário: '▦',
  Produção: '▥',
  Aprovações: '✓',
  Notas: '✎',
  Clientes: '♙',
  Captação: '⌖',
  Leads: '◎',
  Propostas: '◧',
  Briefings: '✎',
  Calculadora: '%',
  Financeiro: 'R$',
  Contratos: '§',
  Gestão: '◔',
  Criar: '✚',
  'Novo carrossel': '+',
  'Biblioteca de templates': '▦',
  'Identidade visual': '◈',
  Configurações: '⚙',
}


// Nome curto da tela pra topbar mobile (preenche o espaço à esquerda
// sem espremer busca/relógio/tema/sino/avatar). Desktop usa o breadcrumb.
const shortPageNames = {
  Central: 'Central',
  Pauta: 'Pauta',
  Criar: 'Criar',
  Reels: 'Reels',
  'Novo post': 'Novo post',
  'Meus carrosséis': 'Carrosséis',
  'Novo carrossel': 'Novo',
  'Biblioteca de templates': 'Biblioteca',
  'Identidade visual': 'Identidade',
  'Configurações': 'Config',
  Calculadora: 'Cálculo',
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

function AppShell({ session, onSignOut }) {
  const { toast } = useFeedback()
  const [active, setActive] = useState('Central')
  const [clients, setClients] = useState(() => readStorage(CLIENTS_KEY))
  const [projects, setProjects] = useState(() => readStorage(PROJECTS_KEY))
  const [leads, setLeads] = useState(() => readLeads())
  const [posts, setPosts] = useState(() => readPosts())
  const [notes, setNotes] = useState(() => readNotes())
  const [templates, setTemplates] = useState(() => readTemplates())
  const [approvals, setApprovals] = useState(() => readApprovals())
  const [proposals, setProposals] = useState(() => readProposals())
  const [transactions, setTransactions] = useState(() => readTransactions())
  const [contracts, setContracts] = useState(() => readContracts())
  const [receipts, setReceipts] = useState(() => readReceipts())
  const [subscriptions, setSubscriptions] = useState(() => readSubscriptions())
  const [timelogs, setTimelogs] = useState(() => readTimelogs())
  const [management, setManagement] = useState(() => readManagement())
  const [briefings, setBriefings] = useState(() => readBriefings())
  const [packages, setPackages] = useState(() => readPackages())
  const [notifState, setNotifState] = useState(() => readNotificationState())
  // Sugestão de receita vinda de Propostas/Leads: Financeiro abre pré-preenchido.
  const [financeSeed, setFinanceSeed] = useState(null)
  // Lead vindo do CRM: o gerador abre com a proposta pré-preenchida.
  const [proposalSeed, setProposalSeed] = useState(null)
  // Alvo do modal "Pedir aprovação": { project, post } (post pode ser null).
  const [approvalTarget, setApprovalTarget] = useState(null)
  const [identityClientId, setIdentityClientId] = useState('')
  const [notesClientId, setNotesClientId] = useState('todos')
  const [editingId, setEditingId] = useState(null)
  const [moreOpen, setMoreOpen] = useState(false)
  // v31 glass: sidebar recolhível (escolha neste aparelho) e seções
  // dobráveis — Dinheiro e Sistema nascem dobradas, como na prévia.
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try { return localStorage.getItem('mb-studio-sidebar') === 'recolhida' } catch { return false }
  })
  const [foldedGroups, setFoldedGroups] = useState({ Dinheiro: true, Sistema: true })
  function toggleSidebar() {
    setSidebarCollapsed(prev => {
      try { localStorage.setItem('mb-studio-sidebar', prev ? 'aberta' : 'recolhida') } catch { /* sessão */ }
      return !prev
    })
  }
  const [searchOpen, setSearchOpen] = useState(false)
  // Item vindo da busca global: o módulo de destino abre esse item.
  const [focusItem, setFocusItem] = useState(null)
  const [storageError, setStorageError] = useState(false)
  // carregando | salvo | salvando | erro
  const [syncStatus, setSyncStatus] = useState('carregando')
  // Perfil (nome + foto) mora no user_metadata do Supabase Auth.
  const [profile, setProfile] = useState(() => ({
    displayName: session.user.user_metadata?.display_name || '',
    avatarUrl: session.user.user_metadata?.avatar_url || null,
  }))
  const displayName = profile.displayName?.trim() || 'MB Design'
  const avatarSrc = profile.avatarUrl || `${import.meta.env.BASE_URL}favicon.png`

  async function saveProfile({ displayName: nextName, avatarUrl }) {
    const { data, error } = await supabase.auth.updateUser({
      data: { display_name: nextName, avatar_url: avatarUrl },
    })
    if (error) throw new Error(translateAuthError(error))
    const metadata = data?.user?.user_metadata || {}
    setProfile({
      displayName: metadata.display_name ?? nextName,
      avatarUrl: metadata.avatar_url ?? avatarUrl,
    })
  }

  async function changePassword(password) {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw new Error(translateAuthError(error))
  }

  const supabase = getSupabase()
  const userId = session.user.id
  // Foto do que ja esta confirmado na nuvem; o push envia so a diferenca.
  const syncedRef = useRef(null)
  const dataRef = useRef({ clients, projects, leads, posts, notes, templates, approvals, proposals, transactions, contracts, receipts, subscriptions, timelogs, management, briefings, packages })
  useEffect(() => { dataRef.current = { clients, projects, leads, posts, notes, templates, approvals, proposals, transactions, contracts, receipts, subscriptions, timelogs, management, briefings, packages } })
  const syncTimer = useRef(null)
  const initialSyncDone = useRef(false)

  function writeLocal(data) {
    try {
      localStorage.setItem(CLIENTS_KEY, JSON.stringify(data.clients))
      localStorage.setItem(PROJECTS_KEY, JSON.stringify(data.projects))
      localStorage.setItem(LEADS_KEY, JSON.stringify(data.leads))
      localStorage.setItem(POSTS_KEY, JSON.stringify(data.posts))
      localStorage.setItem(NOTES_KEY, JSON.stringify(data.notes))
      localStorage.setItem(TEMPLATES_KEY, JSON.stringify(data.templates))
      localStorage.setItem(APPROVALS_KEY, JSON.stringify(data.approvals || []))
      localStorage.setItem(PROPOSALS_KEY, JSON.stringify(data.proposals || []))
      localStorage.setItem(TRANSACTIONS_KEY, JSON.stringify(data.transactions || []))
      localStorage.setItem(CONTRACTS_KEY, JSON.stringify(data.contracts || []))
      localStorage.setItem(RECEIPTS_KEY, JSON.stringify(data.receipts || []))
      localStorage.setItem(SUBSCRIPTIONS_KEY, JSON.stringify(data.subscriptions || []))
      localStorage.setItem(TIMELOGS_KEY, JSON.stringify(data.timelogs || []))
      localStorage.setItem(MANAGEMENT_KEY, JSON.stringify(data.management || []))
      localStorage.setItem(BRIEFINGS_KEY, JSON.stringify(data.briefings || []))
      localStorage.setItem(PACKAGES_KEY, JSON.stringify(data.packages || []))
      setStorageError(false)
      return true
    } catch {
      setStorageError(true)
      return false
    }
  }

  function setAllData(data) {
    setClients(data.clients)
    setProjects(data.projects)
    setLeads(data.leads)
    setPosts(data.posts)
    setNotes(data.notes)
    setTemplates(data.templates)
    setApprovals(data.approvals || [])
    setProposals(data.proposals || [])
    setTransactions(data.transactions || [])
    setContracts(data.contracts || [])
    setReceipts(data.receipts || [])
    setSubscriptions(data.subscriptions || [])
    setTimelogs(data.timelogs || [])
    setManagement(data.management || [])
    setBriefings(data.briefings || [])
    setPackages(data.packages || [])
    writeLocal(data)
  }

  async function flushSync() {
    if (!syncedRef.current) return true
    const next = dataRef.current
    if (JSON.stringify(next) === JSON.stringify(syncedRef.current)) {
      setSyncStatus('salvo')
      return true
    }
    setSyncStatus('salvando')
    try {
      await pushDiff(supabase, userId, syncedRef.current, next)
      syncedRef.current = JSON.parse(JSON.stringify(next))
      setSyncStatus('salvo')
      return true
    } catch {
      setSyncStatus('erro')
      return false
    }
  }

  function scheduleSync() {
    if (!initialSyncDone.current) return
    setSyncStatus('salvando')
    clearTimeout(syncTimer.current)
    syncTimer.current = setTimeout(flushSync, 800)
  }

  // Ao logar: a nuvem e a fonte. Se a nuvem estiver vazia e houver
  // dados locais (uso anterior a v7), sobe o local — migracao sem
  // perder nada. Conflitos entre aparelhos: ultima escrita vence.
  useEffect(() => {
    let cancelled = false
    async function initialSync() {
      setSyncStatus('carregando')
      try {
        const cloud = await pullAll(supabase)
        if (cancelled) return
        // Dados locais tem dono: se foram deixados por OUTRA conta neste
        // navegador, nunca migram para a conta atual — a nuvem manda.
        const localOwner = localStorage.getItem('mb-carousel-owner')
        const empty = { clients: [], projects: [], leads: [], posts: [], notes: [], templates: [], approvals: [], proposals: [], transactions: [], contracts: [], receipts: [], subscriptions: [], timelogs: [], management: [], briefings: [], packages: [] }
        const local = localOwner && localOwner !== userId ? empty : dataRef.current
        let base
        if (isEmptyData(cloud) && !isEmptyData(local)) {
          await pushDiff(supabase, userId, empty, local)
          base = local
          toast('Seus dados locais foram migrados para a nuvem. Agora loga de qualquer aparelho que tá tudo lá.')
        } else {
          base = cloud
        }
        // Resposta do cliente que chegou pelo portal (v14) enquanto o
        // Studio estava fechado: vira nota + movimentação do post uma
        // única vez (processedAt), e o diff sobe de volta pra nuvem.
        const processed = processApprovalResponses(base)
        const afterApprovals = processed ? { ...base, ...processed } : base
        // Briefing respondido pelo link (v21) enquanto o Studio estava
        // fechado: vira nota uma única vez (processedAt), igual aprovação.
        const processedBriefings = processBriefingResponses(afterApprovals)
        const finalData = processedBriefings
          ? { ...afterApprovals, ...processedBriefings }
          : afterApprovals
        setAllData(finalData)
        dataRef.current = finalData
        syncedRef.current = JSON.parse(JSON.stringify(base))
        try { localStorage.setItem('mb-carousel-owner', userId) } catch { /* sem storage */ }
        initialSyncDone.current = true
        setSyncStatus('salvo')
        if (processedBriefings) {
          toast(
            processedBriefings.processed.length === 1
              ? `Briefing respondido: ${processedBriefings.processed[0].clientName} respondeu (${processedBriefings.processed[0].serviceLabel}). Confere em Briefings.`
              : `${processedBriefings.processed.length} briefings respondidos. Confere em Briefings.`,
          )
          flushSync()
        }
        if (processed) {
          toast(
            processed.processed.length === 1
              ? `Resposta do cliente: "${processed.processed[0].title}" foi ${processed.processed[0].status === 'aprovado' ? 'aprovado ✓' : 'pediu ajuste'}. Confere em Aprovações.`
              : `${processed.processed.length} respostas de clientes chegaram. Confere em Aprovações.`,
          )
          flushSync()
        }
      } catch {
        if (!cancelled) {
          setSyncStatus('erro')
          toast('Não consegui falar com a nuvem agora. Seus dados locais continuam aqui — recarrega a página para tentar de novo.')
        }
      }
    }
    initialSync()
    return () => {
      cancelled = true
      clearTimeout(syncTimer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])

  async function handleSignOut() {
    clearTimeout(syncTimer.current)
    const flushed = await flushSync()
    if (!flushed && !window.confirm('Há alterações que não subiram para a nuvem. Sair mesmo assim? Elas ficam neste navegador, presas à sua conta.')) return
    if (flushed) {
      // Tudo na nuvem: limpa a copia local para a proxima conta neste
      // navegador nao ver (nem herdar) os seus dados.
      try {
        localStorage.removeItem(CLIENTS_KEY)
        localStorage.removeItem(PROJECTS_KEY)
        localStorage.removeItem(LEADS_KEY)
        localStorage.removeItem(POSTS_KEY)
        localStorage.removeItem(NOTES_KEY)
        localStorage.removeItem(TEMPLATES_KEY)
        localStorage.removeItem(APPROVALS_KEY)
        localStorage.removeItem(PROPOSALS_KEY)
        localStorage.removeItem(TRANSACTIONS_KEY)
        localStorage.removeItem(CONTRACTS_KEY)
        localStorage.removeItem(RECEIPTS_KEY)
        localStorage.removeItem(SUBSCRIPTIONS_KEY)
        localStorage.removeItem(TIMELOGS_KEY)
        localStorage.removeItem(MANAGEMENT_KEY)
        localStorage.removeItem(BRIEFINGS_KEY)
        localStorage.removeItem(PACKAGES_KEY)
        localStorage.removeItem('mb-carousel-owner')
      } catch { /* sem storage */ }
    }
    await onSignOut()
  }

  // Salva junto com cada alteração. Se o armazenamento encher (geralmente
  // imagens de slides), a versão salva anteriormente continua intacta no
  // navegador e mostramos um aviso em vez de quebrar o app; remover
  // imagens/projetos libera espaço e o próximo salvamento volta a funcionar.
  function applyClients(nextClients) {
    setClients(nextClients)
    try {
      localStorage.setItem(CLIENTS_KEY, JSON.stringify(nextClients))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
    scheduleSync()
  }

  function applyProjects(nextProjects) {
    setProjects(nextProjects)
    try {
      localStorage.setItem(PROJECTS_KEY, JSON.stringify(nextProjects))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
    scheduleSync()
  }

  function applyLeads(nextLeads) {
    setLeads(nextLeads)
    try {
      localStorage.setItem(LEADS_KEY, JSON.stringify(nextLeads))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
    scheduleSync()
  }

  function applyPosts(nextPosts) {
    setPosts(nextPosts)
    try {
      localStorage.setItem(POSTS_KEY, JSON.stringify(nextPosts))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
    scheduleSync()
  }

  function applyNotes(nextNotes) {
    setNotes(nextNotes)
    try {
      localStorage.setItem(NOTES_KEY, JSON.stringify(nextNotes))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
    scheduleSync()
  }

  function applyTemplates(nextTemplates) {
    setTemplates(nextTemplates)
    try {
      localStorage.setItem(TEMPLATES_KEY, JSON.stringify(nextTemplates))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
    scheduleSync()
  }

  function applyApprovals(nextApprovals) {
    setApprovals(nextApprovals)
    try {
      localStorage.setItem(APPROVALS_KEY, JSON.stringify(nextApprovals))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
    scheduleSync()
  }

  function applyProposals(nextProposals) {
    setProposals(nextProposals)
    try {
      localStorage.setItem(PROPOSALS_KEY, JSON.stringify(nextProposals))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
    scheduleSync()
  }

  function applyTransactions(nextTransactions) {
    setTransactions(nextTransactions)
    try {
      localStorage.setItem(TRANSACTIONS_KEY, JSON.stringify(nextTransactions))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
    scheduleSync()
  }

  function applyContracts(next) {
    setContracts(next)
    try {
      localStorage.setItem(CONTRACTS_KEY, JSON.stringify(next))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
    scheduleSync()
  }

  function applyReceipts(next) {
    setReceipts(next)
    try {
      localStorage.setItem(RECEIPTS_KEY, JSON.stringify(next))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
    scheduleSync()
  }

  function applySubscriptions(next) {
    setSubscriptions(next)
    try {
      localStorage.setItem(SUBSCRIPTIONS_KEY, JSON.stringify(next))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
    scheduleSync()
  }

  function applyTimelogs(next) {
    setTimelogs(next)
    try {
      localStorage.setItem(TIMELOGS_KEY, JSON.stringify(next))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
    scheduleSync()
  }

  function applyManagement(next) {
    setManagement(next)
    try {
      localStorage.setItem(MANAGEMENT_KEY, JSON.stringify(next))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
    scheduleSync()
  }

  function applyBriefings(next) {
    setBriefings(next)
    try {
      localStorage.setItem(BRIEFINGS_KEY, JSON.stringify(next))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
    scheduleSync()
  }

  function applyPackages(next) {
    setPackages(next)
    try {
      localStorage.setItem(PACKAGES_KEY, JSON.stringify(next))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
    scheduleSync()
  }

  /* Contrato (v20) -> recibo/receita sem duplicar: devolve o id criado
     e a tela de Contratos grava o vínculo no contrato. */
  function createReceiptFromContract(contract) {
    const receipt = newReceipt(receipts, {
      mode: 'completo',
      issuerName: contract.contractor?.name || 'MB Design e Desenvolvimento',
      issuerDoc: contract.contractor?.document || '',
      clientId: contract.clientId || '',
      clientName: contract.client?.name || '',
      clientDoc: contract.client?.document || '',
      items: [{ id: crypto.randomUUID(), description: contract.serviceTitle || 'Serviço contratado', qty: 1, unitValue: Number(contract.totalValue) || 0 }],
      paymentMethod: contract.paymentMethod || 'Pix',
      status: 'pendente',
      account: 'PJ',
      notes: 'Gerado a partir do contrato.',
    })
    applyReceipts([receipt, ...receipts])
    toast(`Recibo ${receipt.number} gerado ✓ Confere em Gestão > Recibos.`)
    return receipt.id
  }

  function createTransactionFromContract(contract) {
    const transaction = {
      id: crypto.randomUUID(),
      kind: 'receita',
      description: `Contrato — ${contract.serviceTitle || 'serviço'}`,
      amount: Number(contract.totalValue) || 0,
      date: financeTodayKey(),
      category: 'Projeto',
      clientId: contract.clientId || '',
      leadId: contract.leadId || '',
      counterpartyName: contract.client?.name || '',
      status: 'pendente',
      account: 'PJ',
      contractId: contract.id,
      notes: 'Receita gerada a partir do contrato.',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    applyTransactions([transaction, ...transactions])
    toast('Receita lançada no Financeiro ✓ (pendente — marca recebido quando cair).')
    return transaction.id
  }

  /* Financeiro (v16): botão "Lançar receita" em Propostas/Leads abre o
     Financeiro com o formulário pré-preenchido (valor/cliente/vínculo).
     Dispensar a sugestão grava a marca no registro de origem. */
  function launchFinanceSuggestion(suggestion) {
    setEditingId(null)
    setFinanceSeed({
      nonce: Date.now(),
      draft: {
        description: suggestion.description,
        amount: suggestion.amount,
        date: suggestion.date,
        category: 'Projeto',
        clientId: suggestion.clientId,
        leadId: suggestion.leadId,
        proposalId: suggestion.type === 'proposal' ? suggestion.id : '',
        counterpartyName: suggestion.counterpartyName,
        notes:
          suggestion.type === 'proposal'
            ? 'Proposta aprovada.'
            : 'Lead fechado no CRM.',
      },
    })
    setActive('Financeiro')
  }

  function dismissFinanceSuggestion(type, id) {
    if (type === 'proposal') {
      applyProposals(
        proposals.map(item =>
          item.id === id ? { ...item, financeSuggestionDismissed: true } : item,
        ),
      )
    } else {
      applyLeads(
        leads.map(item =>
          item.id === id ? { ...item, financeSuggestionDismissed: true } : item,
        ),
      )
    }
    toast('Beleza, não sugiro mais esse lançamento. Dá pra lançar na mão em Financeiro quando quiser.')
  }

  /* Gerador de proposta (v15): botão no CRM abre Propostas com nome,
     serviço e valor do lead pré-preenchidos. */
  function createProposalFromLead(lead) {
    setEditingId(null)
    setProposalSeed({ lead, nonce: Date.now() })
    setActive('Propostas')
  }

  /* Proposta marcada como enviada: lead anda pra "Proposta enviada"
     (se confirmado) e o valor do funil vira o total da proposta. */
  function handleProposalSent(proposal, { moveStage }) {
    if (!proposal.leadId) return
    const lead = leads.find(item => item.id === proposal.leadId)
    if (!lead) return
    let next = { ...lead, value: proposalTotal(proposal) }
    if (moveStage) next = applyStageChange(next, 'Proposta enviada')
    applyLeads(leads.map(item => (item.id === lead.id ? next : item)))
  }

  /* Proposta aprovada -> virar cliente + fechar o lead (sem duplicar
     cliente que já existe). Retorna { clientId, created }. */
  function convertLeadFromProposal(lead) {
    const existing = findClientForLead(clients, lead)
    let clientId = existing?.id
    if (!existing) {
      const client = clientFromLead(lead)
      clientId = client.id
      applyClients([...clients, client])
    }
    const closed = applyStageChange({ ...lead, convertedClientId: clientId }, 'Fechado')
    applyLeads(leads.map(item => (item.id === lead.id ? closed : item)))
    return { clientId, created: !existing }
  }

  /* Portal de aprovação (v14): abre o modal de gerar link. Sem post
     explícito (editor/lista), procura o post vinculado mais recente
     ao projeto para a resposta movimentar o quadro. */
  function requestApproval(project, post = null) {
    if (!project) return
    const linked =
      post ||
      [...posts]
        .filter(item => item.projectId === project.id)
        .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0] ||
      null
    setApprovalTarget({ project, post: linked })
  }

  function createApproval(approval) {
    applyApprovals([approval, ...approvals])
    // Post vinculado entra em Aprovação (se ainda não passou daí).
    if (approval.postId) {
      const post = posts.find(item => item.id === approval.postId)
      if (post && !['Aprovação', 'Pronto', 'Postado'].includes(post.status)) {
        applyPosts(
          posts.map(item =>
            item.id === post.id
              ? { ...item, status: 'Aprovação', updatedAt: new Date().toISOString() }
              : item,
          ),
        )
      }
    }
  }

  /* Busca respostas novas na nuvem (a resposta entra pela RPC do
     portal, fora do sync normal). Sobe o pendente antes, relê só
     approvals e processa o que chegou (nota + post), uma vez só. */
  async function refreshApprovals() {
    await flushSync()
    const cloudApprovals = await pullApprovals(supabase)
    const current = dataRef.current
    const processed = processApprovalResponses({
      approvals: cloudApprovals,
      posts: current.posts,
      notes: current.notes,
    })
    const nextData = {
      ...current,
      approvals: processed ? processed.approvals : cloudApprovals,
      posts: processed ? processed.posts : current.posts,
      notes: processed ? processed.notes : current.notes,
    }
    if (syncedRef.current) {
      syncedRef.current = { ...syncedRef.current, approvals: JSON.parse(JSON.stringify(cloudApprovals)) }
    }
    setApprovals(nextData.approvals)
    setPosts(nextData.posts)
    setNotes(nextData.notes)
    dataRef.current = nextData
    writeLocal(nextData)
    scheduleSync()
    return processed ? processed.processed.length : 0
  }

  /* Briefings (v21): idem aprovações — relê a tabela como dono e
     processa respostas novas (nota uma única vez). */
  async function refreshBriefings() {
    await flushSync()
    const cloudBriefings = await pullBriefings(supabase)
    const current = dataRef.current
    const processed = processBriefingResponses({
      briefings: cloudBriefings,
      notes: current.notes,
    })
    const nextData = {
      ...current,
      briefings: processed ? processed.briefings : cloudBriefings,
      notes: processed ? processed.notes : current.notes,
    }
    if (syncedRef.current) {
      syncedRef.current = { ...syncedRef.current, briefings: JSON.parse(JSON.stringify(cloudBriefings)) }
    }
    setBriefings(nextData.briefings)
    setNotes(nextData.notes)
    dataRef.current = nextData
    writeLocal(nextData)
    scheduleSync()
    return processed ? processed.processed.length : 0
  }

  /* Calculadora (v21) -> proposta nova pré-preenchida. */
  function createProposalFromCalc(proposalSeedData) {
    setEditingId(null)
    setProposalSeed({ proposal: proposalSeedData, nonce: Date.now() })
    setActive('Propostas')
    toast('Proposta montada a partir do pacote ✓ Revisa itens e valores e manda.')
  }

  /* Valor/hora da calculadora mora no settings da Gestão
     (calcHourlyRate; fallback: custo/hora já cadastrado). */
  const calcSettings = settingsItem(management)
  const calcHourlyRate = Number(calcSettings?.calcHourlyRate ?? calcSettings?.hourlyRate) || 0
  function saveCalcHourlyRate(value) {
    const existing = settingsItem(management)
    const now = new Date().toISOString()
    if (existing) {
      applyManagement(
        management.map(item =>
          item.id === existing.id ? { ...item, calcHourlyRate: value, updatedAt: now } : item,
        ),
      )
    } else {
      applyManagement([
        ...management,
        {
          id: crypto.randomUUID(),
          kind: 'settings',
          hourlyRate: 0,
          calcHourlyRate: value,
          issuerName: '',
          issuerDoc: '',
          createdAt: now,
          updatedAt: now,
        },
      ])
    }
  }

  function movePostToReady(post) {
    applyPosts(
      posts.map(item =>
        item.id === post.id
          ? { ...item, status: 'Pronto', updatedAt: new Date().toISOString() }
          : item,
      ),
    )
    toast(`"${post.title}" movido para Pronto ✓`)
  }

  // Importação de backup: grava clientes, projetos e leads juntos. Se não
  // couber no armazenamento, restaura os valores anteriores e avisa — nada
  // fica pela metade. nextLeads === null significa "backup antigo, sem o
  // campo leads": os leads atuais são preservados, nunca apagados.
  function importData(nextClients, nextProjects, nextLeads, nextPosts, nextNotes, nextTemplates, nextApprovals, nextProposals, nextTransactions, extra = {}) {
    const previousClients = localStorage.getItem(CLIENTS_KEY)
    const previousProjects = localStorage.getItem(PROJECTS_KEY)
    const previousLeads = localStorage.getItem(LEADS_KEY)
    const previousPosts = localStorage.getItem(POSTS_KEY)
    const previousNotes = localStorage.getItem(NOTES_KEY)
    const previousTemplates = localStorage.getItem(TEMPLATES_KEY)
    const previousApprovals = localStorage.getItem(APPROVALS_KEY)
    const previousProposals = localStorage.getItem(PROPOSALS_KEY)
    const previousTransactions = localStorage.getItem(TRANSACTIONS_KEY)
    try {
      localStorage.setItem(CLIENTS_KEY, JSON.stringify(nextClients))
      localStorage.setItem(PROJECTS_KEY, JSON.stringify(nextProjects))
      if (nextLeads !== null) {
        localStorage.setItem(LEADS_KEY, JSON.stringify(nextLeads))
      }
      if (nextPosts !== null) {
        localStorage.setItem(POSTS_KEY, JSON.stringify(nextPosts))
      }
      if (nextNotes !== null) {
        localStorage.setItem(NOTES_KEY, JSON.stringify(nextNotes))
      }
      if (nextTemplates !== null) {
        localStorage.setItem(TEMPLATES_KEY, JSON.stringify(nextTemplates))
      }
      if (nextApprovals !== null) {
        localStorage.setItem(APPROVALS_KEY, JSON.stringify(nextApprovals))
      }
      if (nextProposals !== null && nextProposals !== undefined) {
        localStorage.setItem(PROPOSALS_KEY, JSON.stringify(nextProposals))
      }
      if (nextTransactions !== null && nextTransactions !== undefined) {
        localStorage.setItem(TRANSACTIONS_KEY, JSON.stringify(nextTransactions))
      }
      // v20: coleções novas — backup antigo sem o campo preserva o atual.
      for (const [field, key] of [['contracts', CONTRACTS_KEY], ['receipts', RECEIPTS_KEY], ['subscriptions', SUBSCRIPTIONS_KEY], ['timelogs', TIMELOGS_KEY], ['management', MANAGEMENT_KEY], ['briefings', BRIEFINGS_KEY], ['packages', PACKAGES_KEY]]) {
        if (Array.isArray(extra[field])) localStorage.setItem(key, JSON.stringify(extra[field]))
      }
    } catch {
      try {
        if (previousClients === null) localStorage.removeItem(CLIENTS_KEY)
        else localStorage.setItem(CLIENTS_KEY, previousClients)
        if (previousProjects === null) localStorage.removeItem(PROJECTS_KEY)
        else localStorage.setItem(PROJECTS_KEY, previousProjects)
        if (previousLeads === null) localStorage.removeItem(LEADS_KEY)
        else localStorage.setItem(LEADS_KEY, previousLeads)
        if (previousPosts === null) localStorage.removeItem(POSTS_KEY)
        else localStorage.setItem(POSTS_KEY, previousPosts)
        if (previousNotes === null) localStorage.removeItem(NOTES_KEY)
        else localStorage.setItem(NOTES_KEY, previousNotes)
        if (previousTemplates === null) localStorage.removeItem(TEMPLATES_KEY)
        else localStorage.setItem(TEMPLATES_KEY, previousTemplates)
        if (previousApprovals === null) localStorage.removeItem(APPROVALS_KEY)
        else localStorage.setItem(APPROVALS_KEY, previousApprovals)
        if (previousProposals === null) localStorage.removeItem(PROPOSALS_KEY)
        else localStorage.setItem(PROPOSALS_KEY, previousProposals)
        if (previousTransactions === null) localStorage.removeItem(TRANSACTIONS_KEY)
        else localStorage.setItem(TRANSACTIONS_KEY, previousTransactions)
      } catch {
        // Se nem restaurar couber, o aviso de armazenamento aparece.
        setStorageError(true)
      }
      return false
    }
    setClients(nextClients)
    setProjects(nextProjects)
    if (nextLeads !== null) setLeads(nextLeads)
    if (nextPosts !== null) setPosts(nextPosts)
    if (nextNotes !== null) setNotes(nextNotes)
    if (nextTemplates !== null) setTemplates(nextTemplates)
    if (nextApprovals !== null) setApprovals(nextApprovals)
    if (nextProposals !== null && nextProposals !== undefined) setProposals(nextProposals)
    if (nextTransactions !== null && nextTransactions !== undefined) setTransactions(nextTransactions)
    if (Array.isArray(extra.contracts)) setContracts(extra.contracts)
    if (Array.isArray(extra.receipts)) setReceipts(extra.receipts)
    if (Array.isArray(extra.subscriptions)) setSubscriptions(extra.subscriptions)
    if (Array.isArray(extra.timelogs)) setTimelogs(extra.timelogs)
    if (Array.isArray(extra.management)) setManagement(extra.management)
    if (Array.isArray(extra.briefings)) setBriefings(extra.briefings)
    if (Array.isArray(extra.packages)) setPackages(extra.packages)
    if (extra.notificationState) {
      const nextNotif = {
        read: Array.isArray(extra.notificationState.read) ? extra.notificationState.read : [],
        dismissed: Array.isArray(extra.notificationState.dismissed) ? extra.notificationState.dismissed : [],
        notified: Array.isArray(extra.notificationState.notified) ? extra.notificationState.notified : [],
      }
      setNotifState(nextNotif)
      saveNotificationState(nextNotif)
    }
    setStorageError(false)
    scheduleSync()
    return true
  }

  function clearData() {
    try {
      localStorage.removeItem(CLIENTS_KEY)
      localStorage.removeItem(PROJECTS_KEY)
      localStorage.removeItem(LEADS_KEY)
      localStorage.removeItem(POSTS_KEY)
      localStorage.removeItem(NOTES_KEY)
      localStorage.removeItem(TEMPLATES_KEY)
      localStorage.removeItem(APPROVALS_KEY)
      localStorage.removeItem(PROPOSALS_KEY)
      localStorage.removeItem(TRANSACTIONS_KEY)
      localStorage.removeItem(CONTRACTS_KEY)
      localStorage.removeItem(RECEIPTS_KEY)
      localStorage.removeItem(SUBSCRIPTIONS_KEY)
      localStorage.removeItem(TIMELOGS_KEY)
      localStorage.removeItem(MANAGEMENT_KEY)
      localStorage.removeItem(BRIEFINGS_KEY)
      localStorage.removeItem(PACKAGES_KEY)
    } catch {
      // Sem acesso ao armazenamento, ao menos limpa a tela.
    }
    setClients([])
    setProjects([])
    setLeads([])
    setPosts([])
    setNotes([])
    setTemplates([])
    setApprovals([])
    setProposals([])
    setTransactions([])
    setContracts([])
    setReceipts([])
    setSubscriptions([])
    setTimelogs([])
    setManagement([])
    setBriefings([])
    setPackages([])
    setEditingId(null)
    setStorageError(false)
    scheduleSync()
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

  /* Criar (v33): roteiro aprovado vira projeto no Editor existente,
     com função virando tipo de slide e legenda junto. A peça final
     continua nascendo no Editor (export PNG 1080×1350 de sempre). */
  function createProjectFromCriar({ title, caption, slides }) {
    const now = new Date().toISOString()
    const project = {
      id: crypto.randomUUID(),
      title: title || 'Carrossel da Criar',
      clientId: clients[0]?.id || '',
      status: 'Em edição',
      caption: caption || '',
      slides: (slides || []).map(slide => ({
        id: crypto.randomUUID(),
        type: slide.funcao === 'Capa' ? 'Capa' : slide.funcao === 'CTA' ? 'CTA' : 'Conteúdo',
        kicker: String(slide.funcao || '').toUpperCase(),
        title: slide.titulo || '',
        body: slide.corpo || '',
      })),
      createdAt: now,
      updatedAt: now,
    }
    applyProjects([project, ...projects])
    setEditingId(project.id)
    toast('Roteiro montado no Editor ✓ Ajusta a peça e exporta os PNGs.')
    return project.id
  }

  /* Ligação post <-> carrossel (v10): se o post já tem projeto válido,
     abre ele; senão cria um projeto novo com título/cliente do post e
     vincula o projectId. nextPosts já vem com as edições do modal, para
     o vínculo nunca sobrescrever o que foi editado. */
  function openCarouselForPost(post, nextPosts) {
    const existing = projects.find(project => project.id === post.projectId)
    if (existing) {
      applyPosts(nextPosts)
      setEditingId(existing.id)
      return
    }
    const now = new Date().toISOString()
    const slides = defaultSlides()
    slides[0] = { ...slides[0], title: post.title || slides[0].title }
    if (post.cta) {
      slides[2] = {
        ...slides[2],
        title: `Comenta ${post.cta}`,
        body: `Comenta ${post.cta} que eu te mando o material no direct.`,
      }
    }
    const project = {
      id: crypto.randomUUID(),
      title: post.title || 'Novo carrossel',
      clientId: post.clientId || '',
      status: 'Rascunho',
      caption: '',
      slides,
      createdAt: now,
      updatedAt: now,
    }
    applyProjects([project, ...projects])
    applyPosts(
      nextPosts.map(item =>
        item.id === post.id ? { ...item, projectId: project.id, updatedAt: now } : item,
      ),
    )
    setEditingId(project.id)
    toast('Carrossel criado e vinculado ao post — bora montar.')
  }

  /* Nota -> post (v11): cria o post no calendário/quadro com título e
     cliente da nota, status Ideia e data de hoje, e marca a nota com o
     postId para nunca duplicar num segundo clique. */
  function convertNoteToPost(note) {
    if (note.postId) {
      toast('Essa nota já virou post — tá no quadro de produção.')
      setActive('Produção')
      return
    }
    const now = new Date()
    const post = {
      id: crypto.randomUUID(),
      title: note.title || 'Nova ideia',
      clientId: note.clientId || '',
      date: toKey(now),
      time: '19:00',
      format: 'Carrossel',
      status: 'Ideia',
      cta: '',
      notes: note.body || '',
      checklist: [],
      cover: null,
      projectId: '',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    }
    applyPosts([...posts, post])
    applyNotes(
      notes.map(item =>
        item.id === note.id ? { ...item, postId: post.id, updatedAt: now.toISOString() } : item,
      ),
    )
    toast(`"${post.title}" virou post no quadro (Ideia, hoje). Arrasta pra avançar.`)
  }

  /* Biblioteca de templates (v13): salvar projeto como template (editor
     e lista de projetos) e aplicar template criando projeto novo. */
  function saveProjectAsTemplate(project) {
    const name = window.prompt(
      'Nome do template (os slides deste carrossel serão copiados):',
      project.title || 'Meu template',
    )
    if (name === null) return
    const template = templateFromProject(project, name.trim() || project.title)
    applyTemplates([template, ...templates])
    toast(`Template "${template.name}" salvo na biblioteca (${template.slides.length} slides).`)
  }

  function applyTemplate(template, clientId, title) {
    const project = projectFromTemplate(template, clientId, title)
    applyProjects([project, ...projects])
    setEditingId(project.id)
    toast(`Carrossel criado a partir do template "${template.name}" — bora montar.`)
  }

  function openIdentityForClient(clientId) {
    setIdentityClientId(clientId)
    setEditingId(null)
    setActive('Identidade visual')
  }

  function openNotesForClient(clientId) {
    setNotesClientId(clientId)
    setEditingId(null)
    setActive('Notas')
  }

  function updateProject(updated) {
applyProjects(projects.map(project => (project.id === updated.id ? updated : project)))
  }

  function deleteProject(project) {
    if (!window.confirm(`Excluir o carrossel "${project.title || 'Sem título'}"? Essa ação não tem volta.`)) return
    applyProjects(projects.filter(item => item.id !== project.id))
    if (editingId === project.id) setEditingId(null)
  }

  // Busca global (v12): Ctrl+K / Cmd+K abre de qualquer tela.
  useEffect(() => {
    function onKeyDown(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen(open => !open)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function navigateFromSearch(item) {
    setMoreOpen(false)
    if (item.type === 'project') {
      setEditingId(item.id)
      return
    }
    setEditingId(null)
    setFocusItem({ type: item.type, id: item.id, nonce: Date.now() })
    if (item.type === 'post') setActive('Calendário')
    else if (item.type === 'note') {
      setNotesClientId('todos')
      setActive('Notas')
    } else if (item.type === 'client') setActive('Clientes')
    else if (item.type === 'template') setActive('Biblioteca de templates')
    else if (item.type === 'lead') setActive('Leads')
    else if (item.type === 'proposal') setActive('Propostas')
    else if (item.type === 'transaction') setActive('Financeiro')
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
  const centralPrecisa = precisaDeVoce({ leads, proposals, posts, ideas: centralState(management).ideas })
  const ideiasSemAngulo = centralState(management).ideas.filter(idea => !idea.angle).length
  const production = productionCounts(posts)
  const unseenApprovalCount = unseenResponses(approvals).length
  const financeSuggestionCount = financeSuggestions({ proposals, leads, transactions }).length
  const dueSoonCount = dueSoon({ transactions, subscriptions, receipts }).length
  const unseenBriefingCount = unseenBriefings(briefings).length
  // Notificações (v21): derivadas dos dados, ids estáveis, lidas/
  // dispensadas neste aparelho. O disparo no navegador só acontece
  // com permissão concedida e só para id nunca avisado (sem spam);
  // na primeira vez com permissão, o que já existia é marcado como
  // avisado sem disparar em massa.
  const notifications = buildNotifications({
    leads, posts, transactions, subscriptions, receipts,
    briefings, approvals, contracts, clients,
  })
  const notifSignature = notifications.map(item => item.id).join('|')
  useEffect(() => {
    if (!initialSyncDone.current) return
    if (notificationPermission() !== 'granted') return
    // Sistema externo (Notification API + localStorage): dispara fora
    // do ciclo de render e só então grava o estado atualizado.
    const timer = setTimeout(() => {
      setNotifState(current => {
        const next = fireBrowserNotifications(notifications, current)
        if (next !== current) saveNotificationState(next)
        return next
      })
    }, 0)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifSignature])
  function updateNotifState(next) {
    setNotifState(next)
    saveNotificationState(next)
  }
  function navigateFromNotification(page) {
    setMoreOpen(false)
    setEditingId(null)
    setActive(page)
  }
  // Central (v25): item da fila cai na tela certa, já abrindo o registro.
  function navigateFromCentral(target) {
    setMoreOpen(false)
    setEditingId(null)
    if (target.focusType && target.focusId) {
      setFocusItem({ type: target.focusType, id: target.focusId, nonce: Date.now() })
    }
    setActive(target.page)
  }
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
              <span className="project-name-text">
                <strong>{project.title || 'Sem título'}</strong>
                {latestApprovalFor(approvals, { projectId: project.id }) && (
                  <small className="project-approval">
                    <ApprovalStatusChip
                      approval={latestApprovalFor(approvals, { projectId: project.id })}
                    />
                  </small>
                )}
              </span>
            </div>
            <span className="client-name">{clientName(project)}</span>
            <span>{project.slides?.length || 0}</span>
            <span>
              <span className={`project-status ${statusClass(project.status)}`}>
                {project.status || 'Rascunho'}
              </span>
            </span>
            <span className="project-date">{formatDate(project.updatedAt || project.createdAt)}</span>
            <span className="project-actions">
              <button
                type="button"
                className="project-template"
                aria-label={`Pedir aprovação de ${project.title || 'carrossel'} ao cliente`}
                onClick={event => {
                  event.stopPropagation()
                  requestApproval(project)
                }}
              >
                Aprovação
              </button>
              <button
                type="button"
                className="project-template"
                aria-label={`Salvar ${project.title || 'carrossel'} como template`}
                onClick={event => {
                  event.stopPropagation()
                  saveProjectAsTemplate(project)
                }}
              >
                Template
              </button>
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
            </span>
          </motion.div>
        ))}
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

  return (
    <div className={`app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <aside className="sidebar">
        <div className="brand">
          <img className="brand-mark" src={`${import.meta.env.BASE_URL}favicon.png`} alt="Logo MB" />
          <div>
            <div className="brand-name">CAROUSEL STUDIO</div>
            <div className="brand-subtitle">BY MB DESIGN</div>
          </div>
          <button
            type="button"
            className="sidebar-toggle"
            onClick={toggleSidebar}
            aria-expanded={!sidebarCollapsed}
            aria-label={sidebarCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
            title={sidebarCollapsed ? 'Expandir menu' : 'Recolher menu'}
          >
            <span aria-hidden="true">{sidebarCollapsed ? '›' : '‹'}</span>
          </button>
        </div>

        <motion.button className="new-button" onClick={createProject} whileTap={{ scale: 0.98 }}>
          <span>+</span> Criar carrossel
        </motion.button>

        <nav className="navigation">
          {navigation.map(group => (
            <div className={`nav-group ${foldedGroups[group.label] ? 'folded' : ''}`} key={group.label}>
              <button
                type="button"
                className="nav-heading"
                aria-expanded={!foldedGroups[group.label]}
                onClick={() => setFoldedGroups(prev => ({ ...prev, [group.label]: !prev[group.label] }))}
              >
                <span>{group.label}</span>
                <span className="nav-heading-chevron" aria-hidden="true">⌄</span>
              </button>
              <div className="nav-items"><div className="nav-items-inner">
              {group.items.map(item => {
                const isActive = active === item && !editingProject
                return (
                  <button
                    key={item}
                    onClick={() => selectPage(item)}
                    className={`nav-item ${isActive ? 'active' : ''}`}
                    aria-current={isActive ? 'page' : undefined}
                    title={sidebarCollapsed ? item : undefined}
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
                    {item === 'Central' && centralPrecisa.length > 0 && (
                      <span className="nav-badge" aria-label={`${centralPrecisa.length} decisão(ões) esperando você`}>
                        {centralPrecisa.length}
                      </span>
                    )}
                    {item === 'Pauta' && ideiasSemAngulo > 0 && (
                      <span className="nav-badge" aria-label={`${ideiasSemAngulo} ideia(s) esperando ângulo`}>
                        {ideiasSemAngulo}
                      </span>
                    )}
                    {item === 'Produção' && production.overdue > 0 && (
                      <span
                        className="nav-badge"
                        aria-label={`${production.overdue} post(s) atrasado(s)`}
                      >
                        {production.overdue}
                      </span>
                    )}
                    {item === 'Aprovações' && unseenApprovalCount > 0 && (
                      <span
                        className="nav-badge"
                        aria-label={`${unseenApprovalCount} resposta(s) nova(s) de aprovação`}
                      >
                        {unseenApprovalCount}
                      </span>
                    )}
                    {item === 'Briefings' && unseenBriefingCount > 0 && (
                      <span
                        className="nav-badge"
                        aria-label={`${unseenBriefingCount} briefing(s) respondido(s) não visto(s)`}
                      >
                        {unseenBriefingCount}
                      </span>
                    )}
                    {item === 'Leads' && crm.dueToday > 0 && (
                      <span
                        className="nav-badge"
                        aria-label={`${crm.dueToday} follow-up(s) para hoje`}
                      >
                        {crm.dueToday}
                      </span>
                    )}
                    {item === 'Financeiro' && financeSuggestionCount > 0 && (
                      <span
                        className="nav-badge"
                        aria-label={`${financeSuggestionCount} receita(s) sugerida(s) para lançar`}
                      >
                        {financeSuggestionCount}
                      </span>
                    )}
                    {item === 'Gestão' && dueSoonCount > 0 && (
                      <span
                        className="nav-badge"
                        aria-label={`${dueSoonCount} conta(s) vencendo em 7 dias`}
                      >
                        {dueSoonCount}
                      </span>
                    )}
                  </button>
                )
              })}
              </div></div>
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-theme"><ThemeToggle /></div>
          <div className="plan-card">
            <div className="plan-title">Workspace na nuvem</div>
            <div className="plan-description">
              Clientes, projetos, leads, posts, notas, templates, aprovações, briefings, propostas, pacotes, financeiro, contratos e gestão sincronizam com sua conta. Backup em Configurações continua valendo como cópia extra.
            </div>
          </div>
          <div className="sync-status" role="status">
            <span className={`sync-dot sync-${syncStatus}`} />
            {syncStatus === 'salvo' && 'Tudo salvo na nuvem'}
            {syncStatus === 'salvando' && 'Salvando na nuvem…'}
            {syncStatus === 'carregando' && 'Carregando da nuvem…'}
            {syncStatus === 'erro' && 'Erro ao sincronizar — dados locais intactos'}
          </div>
          <div className="profile">
            <img className="avatar" src={avatarSrc} alt={`Foto de perfil de ${displayName}`} />
            <div className="profile-info">
              <strong>{displayName}</strong>
              <small>{session.user.email}</small>
            </div>
            <button type="button" className="sign-out" onClick={handleSignOut}>
              Sair
            </button>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            <span className="breadcrumb-full">
              Workspace <span>/</span> {editingProject ? 'Editor' : active}
            </span>
            <span className="breadcrumb-page">
              {editingProject ? 'Editor' : (shortPageNames[active] ?? active)}
            </span>
          </div>
          <div className="topbar-right">
            <button
              type="button"
              className="topbar-search"
              onClick={() => setSearchOpen(true)}
              aria-label="Buscar em todo o Studio (Ctrl+K)"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></svg>
              <span className="topbar-search-label">Buscar</span>
              <kbd>Ctrl K</kbd>
            </button>
            <LiveClock />
            <ThemeToggle />
            <NotificationBell
              notifications={notifications}
              state={notifState}
              onMarkRead={id => updateNotifState(markNotificationRead(notifState, id))}
              onMarkAllRead={() => updateNotifState(markAllNotificationsRead(notifState, notifications))}
              onDismiss={id => updateNotifState(dismissNotification(notifState, id))}
              onNavigate={navigateFromNotification}
            />
            <span className={`status-dot sync-dot sync-${syncStatus}`} />{' '}
            {syncStatus === 'erro' ? 'Erro ao sincronizar' : 'Salvamento automático'}
            <img className="top-avatar" src={avatarSrc} alt={`Foto de perfil de ${displayName}`} />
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
            initial={{ opacity: 0, y: 18, scale: 0.995 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.998 }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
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
            onSaveTemplate={() => saveProjectAsTemplate(editingProject)}
            onRequestApproval={() => requestApproval(editingProject)}
          />
        ) : active === 'Calendário' ? (
          <Calendar
            posts={posts}
            clients={clients}
            projects={projects}
            onChangePosts={applyPosts}
            onOpenCarousel={openCarouselForPost}
            focusItem={focusItem}
          />
        ) : active === 'Produção' ? (
          <Production
            posts={posts}
            clients={clients}
            projects={projects}
            approvals={approvals}
            onChangePosts={applyPosts}
            onOpenCarousel={openCarouselForPost}
            onRequestApproval={post => {
              const project = projects.find(item => item.id === post.projectId)
              if (project) requestApproval(project, post)
              else toast('Vincula um carrossel a este post antes de pedir aprovação.')
            }}
          />
        ) : active === 'Aprovações' ? (
          <Approvals
            approvals={approvals}
            posts={posts}
            onChangeApprovals={applyApprovals}
            onRefresh={refreshApprovals}
            onOpenProject={projectId => setEditingId(projectId)}
            onMovePostToReady={movePostToReady}
          />
        ) : active === 'Briefings' ? (
          <Briefings
            briefings={briefings}
            clients={clients}
            leads={leads}
            onChangeBriefings={applyBriefings}
            onRefresh={refreshBriefings}
            onGoNotes={() => setActive('Notas')}
          />
        ) : active === 'Calculadora' ? (
          <Calculator
            packages={packages}
            onChangePackages={applyPackages}
            clients={clients}
            leads={leads}
            hourlyRate={calcHourlyRate}
            onSaveHourlyRate={saveCalcHourlyRate}
            onSendToProposal={createProposalFromCalc}
          />
        ) : active === 'Notas' ? (
          <Notes
            key={notesClientId}
            notes={notes}
            clients={clients}
            initialClientId={notesClientId}
            onChangeNotes={applyNotes}
            onConvertToPost={convertNoteToPost}
            onGoProduction={() => setActive('Produção')}
            focusItem={focusItem}
          />
        ) : active === 'Clientes' ? (
          <Clients
            clients={clients}
            onChangeClients={applyClients}
            onOpenNotes={openNotesForClient}
            onOpenIdentity={openIdentityForClient}
            focusItem={focusItem}
          />
        ) : active === 'Captação' ? (
          <Captacao
            leads={leads}
            onChangeLeads={applyLeads}
            management={management}
            onChangeManagement={applyManagement}
            onGoLeads={() => setActive('Leads')}
          />
        ) : active === 'Leads' ? (
          <Leads
            leads={leads}
            clients={clients}
            onChangeLeads={applyLeads}
            onAddClient={client => applyClients([...clients, client])}
            onGoClients={() => setActive('Clientes')}
            onCreateProposal={createProposalFromLead}
            transactions={transactions}
            onLaunchFinance={launchFinanceSuggestion}
            onGoFinance={() => setActive('Financeiro')}
            focusItem={focusItem}
            kitPhrases={captacaoState(management).kitPhrases}
            onNaoAbordar={lead => {
              const atual = captacaoState(management)
              const arroba = (lead.instagram || '').trim()
              if (arroba && !atual.naoAbordar.includes(arroba)) {
                applyManagement(
                  upsertCaptacao(management, {
                    naoAbordar: [...atual.naoAbordar, arroba],
                  }),
                )
              }
            }}
          />
        ) : active === 'Propostas' ? (
          <Proposals
            proposals={proposals}
            leads={leads}
            clients={clients}
            onChangeProposals={applyProposals}
            onProposalSent={handleProposalSent}
            onConvertLead={convertLeadFromProposal}
            onGoClients={() => setActive('Clientes')}
            seed={proposalSeed}
            onConsumeSeed={() => setProposalSeed(null)}
            transactions={transactions}
            onLaunchFinance={launchFinanceSuggestion}
            onGoFinance={() => setActive('Financeiro')}
            focusItem={focusItem}
          />
        ) : active === 'Financeiro' ? (
          <Finance
            transactions={transactions}
            clients={clients}
            leads={leads}
            proposals={proposals}
            onChangeTransactions={applyTransactions}
            onDismissSuggestion={dismissFinanceSuggestion}
            seed={financeSeed}
            onConsumeSeed={() => setFinanceSeed(null)}
            focusItem={focusItem}
          />
        ) : active === 'Contratos' ? (
          <Contracts
            contracts={contracts}
            onChangeContracts={applyContracts}
            clients={clients}
            leads={leads}
            onCreateReceipt={createReceiptFromContract}
            onCreateTransaction={createTransactionFromContract}
            toast={toast}
          />
        ) : active === 'Gestão' ? (
          <Management
            transactions={transactions}
            onChangeTransactions={applyTransactions}
            clients={clients}
            leads={leads}
            posts={posts}
            projects={projects}
            contracts={contracts}
            receipts={receipts}
            onChangeReceipts={applyReceipts}
            subscriptions={subscriptions}
            onChangeSubscriptions={applySubscriptions}
            timelogs={timelogs}
            onChangeTimelogs={applyTimelogs}
            management={management}
            onChangeManagement={applyManagement}
            toast={toast}
          />
        ) : active === 'Configurações' ? (
          <Settings
            clients={clients}
            projects={projects}
            leads={leads}
            posts={posts}
            notes={notes}
            templates={templates}
            approvals={approvals}
            proposals={proposals}
            transactions={transactions}
            contracts={contracts}
            receipts={receipts}
            subscriptions={subscriptions}
            timelogs={timelogs}
            management={management}
            briefings={briefings}
            packages={packages}
            notificationState={notifState}
            profile={profile}
            email={session.user.email}
            onSaveProfile={saveProfile}
            onChangePassword={changePassword}
            onSignOut={handleSignOut}
            onImportData={importData}
            onClearData={clearData}
            onChangePosts={applyPosts}
          />
        ) : active === 'Biblioteca de templates' ? (
          <Templates
            templates={templates}
            clients={clients}
            projects={projects}
            onChangeTemplates={applyTemplates}
            onApplyTemplate={applyTemplate}
            focusItem={focusItem}
          />
        ) : active === 'Identidade visual' ? (
          <Identity
            key={identityClientId || 'identidade'}
            clients={clients}
            initialClientId={identityClientId}
            onChangeClients={applyClients}
            onGoClients={() => setActive('Clientes')}
          />
        ) : active === 'Criar' ? (
          <Criar
            management={management}
            onChangeManagement={applyManagement}
            projects={projects}
            toast={toast}
            onOpenProject={projectId => setEditingId(projectId)}
            onCreateProjectFromCriar={createProjectFromCriar}
          />
        ) : active === 'Reels' ? (
          <Reels
            management={management}
            onChangeManagement={applyManagement}
            toast={toast}
          />
        ) : active === 'Central' || active === 'Pauta' || active === 'Novo post' ? (
          <Central
            key={active}
            initialTab={active === 'Pauta' ? 'pauta' : active === 'Novo post' ? 'novo' : 'central'}
            leads={leads}
            proposals={proposals}
            posts={posts}
            management={management}
            onChangeManagement={applyManagement}
            onChangePosts={applyPosts}
            onNavigate={navigateFromCentral}
            toast={toast}
          />
        ) : (
          renderMyCarousels()
        )}
          </motion.div>
        </AnimatePresence>
      </main>
      {/* Barra inferior v33 (prévia aprovada): Central, Pauta, Criar,
          Reels e Mais. Leads e o resto vivem na folha "Mais". */}
      <AnimatePresence mode="wait">
        {moreOpen && (
          <motion.div
            className="mobile-more-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMoreOpen(false)}
          >
            <motion.div
              className="mobile-more-sheet"
              initial={{ x: -56, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -56, opacity: 0, transition: { duration: 0.16 } }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              onClick={event => event.stopPropagation()}
            >
              <div className="mobile-more-handle" aria-hidden="true" />
              <div className="mobile-more-head">
                <div className="eyebrow">MB STUDIO</div>
                <button type="button" className="mobile-more-close" aria-label="Fechar" onClick={() => setMoreOpen(false)}>✕</button>
              </div>
              <button
                type="button"
                className="mobile-more-item"
                onClick={() => {
                  setMoreOpen(false)
                  setSearchOpen(true)
                }}
              >
                <span className="mobile-nav-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></svg></span>
                <span>Buscar</span>
              </button>
              {navigation.flatMap(group => [
                <div className="mobile-more-group" key={`g-${group.label}`}>{group.label}</div>,
                ...group.items.filter(item => !['Central', 'Pauta', 'Criar', 'Reels'].includes(item)).map(item => (
                  <button
                    key={item}
                    type="button"
                    className={`mobile-more-item ${active === item && !editingProject ? 'active' : ''}`}
                    onClick={() => {
                      setMoreOpen(false)
                      selectPage(item)
                    }}
                  >
                    <span className="mobile-nav-icon">{icons[item]}</span>
                    <span>{item}</span>
                    {item === 'Aprovações' && unseenApprovalCount > 0 && (
                      <span className="nav-badge">{unseenApprovalCount}</span>
                    )}
                    {item === 'Briefings' && unseenBriefingCount > 0 && (
                      <span className="nav-badge">{unseenBriefingCount}</span>
                    )}
                    {item === 'Financeiro' && financeSuggestionCount > 0 && (
                      <span className="nav-badge">{financeSuggestionCount}</span>
                    )}
                  </button>
                )),
              ])}
              <div className="mobile-more-theme"><ThemeToggle /></div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <nav className="mobile-nav" aria-label="Navegação principal">
        {[
          { page: 'Central', label: 'Central' },
          { page: 'Pauta', label: 'Pauta' },
          { page: 'Criar', label: 'Criar' },
          { page: 'Reels', label: 'Reels' },
          { page: 'Mais', label: 'Mais' },
        ].map(item => {
          const morePages = ['Novo post', 'Calendário', 'Produção', 'Clientes', 'Captação', 'Leads', 'Financeiro', 'Gestão', 'Contratos', 'Propostas', 'Calculadora', 'Briefings', 'Aprovações', 'Notas', 'Meus carrosséis', 'Biblioteca de templates', 'Identidade visual', 'Configurações']
          const isActive =
            item.page === 'Mais'
              ? morePages.includes(active) && !editingProject
              : active === item.page && !editingProject
          return (
            <button
              key={item.label}
              type="button"
              className={`mobile-nav-item ${isActive ? 'active' : ''} ${item.page === 'Criar' ? 'mobile-nav-new' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              aria-label={item.page}
              onClick={() =>
                item.page === 'Mais' ? setMoreOpen(true) : selectPage(item.page)
              }
            >
              <span className="mobile-nav-icon">
                {item.page === 'Mais' ? '•••' : icons[item.page]}
              </span>
              <span>{item.label}</span>
              {item.page === 'Central' && centralPrecisa.length > 0 && (
                <span
                  className="mobile-nav-badge"
                  aria-label={`${centralPrecisa.length} decisão(ões) esperando você`}
                >
                  {centralPrecisa.length}
                </span>
              )}
              {item.page === 'Pauta' && ideiasSemAngulo > 0 && (
                <span
                  className="mobile-nav-badge"
                  aria-label={`${ideiasSemAngulo} ideia(s) esperando ângulo`}
                >
                  {ideiasSemAngulo}
                </span>
              )}
              {item.page === 'Mais' && unseenApprovalCount + unseenBriefingCount + crm.dueToday > 0 && (
                <span
                  className="mobile-nav-badge"
                  aria-label={`${unseenApprovalCount + unseenBriefingCount + crm.dueToday} pendência(s) esperando você`}
                >
                  {unseenApprovalCount + unseenBriefingCount + crm.dueToday}
                </span>
              )}
            </button>
          )
        })}
      </nav>
      <AnimatePresence>
        {approvalTarget && (
          <ApprovalCreateModal
            project={approvalTarget.project}
            client={clients.find(client => client.id === approvalTarget.project.clientId) || null}
            postId={approvalTarget.post?.id || ''}
            postTitle={approvalTarget.post?.title || ''}
            onCreate={createApproval}
            onClose={() => setApprovalTarget(null)}
          />
        )}
      </AnimatePresence>
      <GlobalSearch
        open={searchOpen}
        data={{ clients, leads, posts, notes, projects, templates, proposals, transactions }}
        onClose={() => setSearchOpen(false)}
        onNavigate={navigateFromSearch}
      />
    </div>
  )
}

function App() {
  const supabase = getSupabase()
  // Portal público (v14): link #/aprovar/TOKEN abre a página do
  // cliente ANTES de qualquer login — quem tem o link não tem conta.
  const [publicToken, setPublicToken] = useState(() => tokenFromLocation())
  const [briefingToken, setBriefingToken] = useState(() => briefingTokenFromLocation())
  useEffect(() => {
    function onHashChange() {
      setPublicToken(tokenFromLocation())
      setBriefingToken(briefingTokenFromLocation())
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])
  const [session, setSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(Boolean(supabase))

  useEffect(() => {
    if (!supabase) return undefined
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setAuthLoading(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setAuthLoading(false)
    })
    return () => listener.subscription.unsubscribe()
  }, [supabase])

  async function signOut() {
    await supabase.auth.signOut()
    setSession(null)
  }

  return (
    <MotionConfig reducedMotion="user">
      <FeedbackProvider>
        {briefingToken && isConfigured() ? (
          <PublicBriefing supabase={supabase} token={briefingToken} />
        ) : publicToken && isConfigured() ? (
          <PublicApproval supabase={supabase} token={publicToken} />
        ) : !isConfigured() ? (
          <ConfigMissing />
        ) : authLoading ? (
          <div className="login-shell">
            <div className="auth-loading">CARREGANDO SEU ESTÚDIO…</div>
          </div>
        ) : session ? (
          <AppShell key={session.user.id} session={session} onSignOut={signOut} />
        ) : (
          <Login supabase={supabase} />
        )}
      </FeedbackProvider>
    </MotionConfig>
  )
}

export default App
