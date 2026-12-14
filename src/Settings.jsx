import { useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import './Settings.css'
import { riseItem, spotlightMove, staggerContainer, useFeedback } from './anim'
import Import2027 from './Import2027'
import InstallApp from './InstallApp'
import { AI_MODEL, getAiKey, removeAiKey, setAiKey } from './ai'
import ThemeToggle from './ThemeToggle'
import { NotificationPermissionButton } from './Notifications'

const CLIENTS_KEY = 'mb-carousel-clients'
const PROJECTS_KEY = 'mb-carousel-projects'
const LEADS_KEY = 'mb-carousel-leads'
const POSTS_KEY = 'mb-carousel-posts'
const NOTES_KEY = 'mb-carousel-notes'
const TEMPLATES_KEY = 'mb-carousel-templates'
const APPROVALS_KEY = 'mb-carousel-approvals'
const PROPOSALS_KEY = 'mb-carousel-proposals'
const TRANSACTIONS_KEY = 'mb-carousel-transactions'
const CONTRACTS_KEY = 'mb-carousel-contracts'
const RECEIPTS_KEY = 'mb-carousel-receipts'
const SUBSCRIPTIONS_KEY = 'mb-carousel-subscriptions'
const TIMELOGS_KEY = 'mb-carousel-timelogs'
const MANAGEMENT_KEY = 'mb-carousel-management'
const BRIEFINGS_KEY = 'mb-carousel-briefings'
const PACKAGES_KEY = 'mb-carousel-packages'
const V20_KEYS = [CONTRACTS_KEY, RECEIPTS_KEY, SUBSCRIPTIONS_KEY, TIMELOGS_KEY, MANAGEMENT_KEY]
const V21_KEYS = [BRIEFINGS_KEY, PACKAGES_KEY]
const BACKUP_APP = 'mb-carousel-studio'
// v10 (v21) inclui briefings/packages + estado das notificações
// (lidas/dispensadas); briefings levam só o HASH do token, igual
// aprovações. Backup antigo sem esses campos preserva os atuais.
// v9 (v20) inclui contracts/receipts/subscriptions/timelogs/management;
// v8 (v16) inclui transactions (financeiro); v7 proposals; v6 approvals;
// v5 templates; v4 notas; v3 posts; v2 leads.
// Backups antigos, sem o campo leads/posts/notes/templates/approvals/proposals/transactions,
// continuam válidos: importar um deles NUNCA apaga os dados atuais
// daquela lista. Approvals no backup levam só o HASH do token — o
// token puro do link nunca existiu fora do link copiado.
const BACKUP_VERSION = 10
// O localStorage costuma caber ~5 MB por origem.
const STORAGE_LIMIT_BYTES = 5 * 1024 * 1024

function readArray(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`
  return `${bytes} B`
}

function storageUsage() {
  let chars = 0
  try {
    for (const key of [CLIENTS_KEY, PROJECTS_KEY, LEADS_KEY, POSTS_KEY, NOTES_KEY, TEMPLATES_KEY, APPROVALS_KEY, PROPOSALS_KEY, TRANSACTIONS_KEY, ...V20_KEYS, ...V21_KEYS]) {
      chars += key.length + (localStorage.getItem(key)?.length || 0)
    }
  } catch {
    return 0
  }
  // localStorage guarda texto em UTF-16: ~2 bytes por caractere.
  return chars * 2
}

function validateBackup(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return 'Esse arquivo não é um backup do MB Carousel Studio.'
  }
  if (data.app !== BACKUP_APP) {
    return 'Esse arquivo não é um backup do MB Carousel Studio (campo "app" diferente).'
  }
  if (!Array.isArray(data.clients) || !Array.isArray(data.projects)) {
    return 'Backup inválido: faltam as listas de clientes e projetos.'
  }
  const validItem = item => item && typeof item === 'object' && typeof item.id === 'string'
  if (!data.clients.every(validItem) || !data.projects.every(validItem)) {
    return 'Backup inválido: há clientes ou projetos sem identificação.'
  }
  if (data.leads !== undefined && (!Array.isArray(data.leads) || !data.leads.every(validItem))) {
    return 'Backup inválido: a lista de leads está quebrada.'
  }
  if (data.posts !== undefined && (!Array.isArray(data.posts) || !data.posts.every(validItem))) {
    return 'Backup inválido: a lista de posts do calendário está quebrada.'
  }
  if (data.notes !== undefined && (!Array.isArray(data.notes) || !data.notes.every(validItem))) {
    return 'Backup inválido: a lista de notas está quebrada.'
  }
  if (data.templates !== undefined && (!Array.isArray(data.templates) || !data.templates.every(validItem))) {
    return 'Backup inválido: a lista de templates está quebrada.'
  }
  if (data.approvals !== undefined && (!Array.isArray(data.approvals) || !data.approvals.every(validItem))) {
    return 'Backup inválido: a lista de aprovações está quebrada.'
  }
  if (data.proposals !== undefined && (!Array.isArray(data.proposals) || !data.proposals.every(validItem))) {
    return 'Backup inválido: a lista de propostas está quebrada.'
  }
  if (data.transactions !== undefined && (!Array.isArray(data.transactions) || !data.transactions.every(validItem))) {
    return 'Backup inválido: a lista de lançamentos do financeiro está quebrada.'
  }
  for (const field of ['contracts', 'receipts', 'subscriptions', 'timelogs', 'management', 'briefings', 'packages']) {
    if (data[field] !== undefined && (!Array.isArray(data[field]) || !data[field].every(validItem))) {
      return `Backup inválido: a lista de ${field} está quebrada.`
    }
  }
  // Segurança: aprovação sem hash válido (ou com token puro) não entra.
  if (
    Array.isArray(data.approvals) &&
    data.approvals.some(
      item => !/^[0-9a-f]{64}$/.test(item.tokenHash || '') || 'token' in item,
    )
  ) {
    return 'Backup inválido: há aprovações sem a impressão digital (hash) do link.'
  }
  if (
    Array.isArray(data.briefings) &&
    data.briefings.some(
      item => !/^[0-9a-f]{64}$/.test(item.tokenHash || '') || 'token' in item,
    )
  ) {
    return 'Backup inválido: há briefings sem a impressão digital (hash) do link.'
  }
  if (
    data.notificationState !== undefined &&
    (typeof data.notificationState !== 'object' || data.notificationState === null)
  ) {
    return 'Backup inválido: o estado das notificações está quebrado.'
  }
  return ''
}

function mergeById(current, imported) {
  const importedById = new Map(imported.map(item => [item.id, item]))
  const merged = current.map(item => importedById.get(item.id) || item)
  const currentIds = new Set(current.map(item => item.id))
  for (const item of imported) {
    if (!currentIds.has(item.id)) merged.push(item)
  }
  return merged
}


/* Foto de perfil: recorte quadrado central + compressão para caber no
   user_metadata do Supabase Auth (data URL JPEG pequena, ~256px). */
const AVATAR_MAX_CHARS = 60000

async function processAvatarFile(file) {
  if (!file.type.startsWith('image/')) {
    throw new Error('Esse arquivo não é uma imagem. Escolhe uma foto JPG, PNG ou WebP.')
  }
  const objectUrl = URL.createObjectURL(file)
  try {
    const image = await new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('Não consegui ler essa imagem. Tenta outra foto.'))
      img.src = objectUrl
    })
    const side = Math.min(image.naturalWidth, image.naturalHeight)
    if (!side) throw new Error('Não consegui ler essa imagem. Tenta outra foto.')
    const sourceX = (image.naturalWidth - side) / 2
    const sourceY = (image.naturalHeight - side) / 2
    for (const size of [256, 192, 160, 128]) {
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const context = canvas.getContext('2d')
      context.fillStyle = '#0a0a0a'
      context.fillRect(0, 0, size, size)
      context.drawImage(image, sourceX, sourceY, side, side, 0, 0, size, size)
      for (const quality of [0.82, 0.7, 0.58, 0.45]) {
        const dataUrl = canvas.toDataURL('image/jpeg', quality)
        if (dataUrl.length <= AVATAR_MAX_CHARS) return dataUrl
      }
    }
    throw new Error('Essa foto ficou pesada demais mesmo comprimida. Tenta uma imagem menor.')
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

function Settings({ clients, projects, leads, posts, notes, templates, approvals = [], proposals = [], transactions = [], contracts = [], receipts = [], subscriptions = [], timelogs = [], management = [], briefings = [], packages = [], notificationState = null, profile, email, onSaveProfile, onChangePassword, onSignOut, onImportData, onClearData, onChangePosts }) {
  const { toast } = useFeedback()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(null)
  const [importMode, setImportMode] = useState('merge')
  const fileInputRef = useRef(null)
  const avatarInputRef = useRef(null)
  const [displayName, setDisplayName] = useState(profile?.displayName || '')
  const [avatarDraft, setAvatarDraft] = useState(profile?.avatarUrl || null)
  const [savingProfile, setSavingProfile] = useState(false)
  const [processingPhoto, setProcessingPhoto] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  // IA opcional (v20): a chave vive SÓ no localStorage deste navegador
  // ('mb-carousel-ai-key') — nunca entra em código, nuvem ou backup.
  const [aiKeyDraft, setAiKeyDraft] = useState('')
  const [aiKeySaved, setAiKeySaved] = useState(() => getAiKey().length >= 8)
  const [confirmPassword, setConfirmPassword] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)
  const profileDirty =
    displayName.trim() !== (profile?.displayName || '').trim() ||
    avatarDraft !== (profile?.avatarUrl || null)

  const usage = storageUsage()
  const usagePercent = Math.min(100, Math.round((usage / STORAGE_LIMIT_BYTES) * 100))
  const slideCount = projects.reduce((sum, project) => sum + (project.slides?.length || 0), 0)
  const imageCount = projects.reduce(
    (sum, project) =>
      sum + (project.slides || []).filter(slide => slide.image).length,
    0,
  )

  async function handleAvatarFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')
    setProcessingPhoto(true)
    try {
      setAvatarDraft(await processAvatarFile(file))
    } catch (photoError) {
      setError(photoError.message)
    } finally {
      setProcessingPhoto(false)
    }
  }

  async function saveProfile(event) {
    event.preventDefault()
    if (savingProfile) return
    setError('')
    setSavingProfile(true)
    try {
      await onSaveProfile({ displayName: displayName.trim(), avatarUrl: avatarDraft })
      toast('Perfil salvo. Nome e foto já valem em qualquer aparelho.')
    } catch (profileError) {
      setError(profileError.message || 'Não consegui salvar o perfil. Tenta de novo.')
    } finally {
      setSavingProfile(false)
    }
  }

  async function changePassword(event) {
    event.preventDefault()
    if (changingPassword) return
    setError('')
    if (newPassword.length < 6) {
      setError('A nova senha precisa ter pelo menos 6 caracteres.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('A confirmação não bate com a nova senha. Confere e tenta de novo.')
      return
    }
    setChangingPassword(true)
    try {
      await onChangePassword(newPassword)
      setNewPassword('')
      setConfirmPassword('')
      toast('Senha alterada. Usa a nova no próximo login.')
    } catch (passwordError) {
      setError(passwordError.message || 'Não consegui trocar a senha. Tenta de novo.')
    } finally {
      setChangingPassword(false)
    }
  }

  function saveAiKey(event) {
    event.preventDefault()
    const clean = aiKeyDraft.trim()
    if (clean.length < 8) {
      setError('Cola a chave completa da sua IA antes de salvar (ela é longa, começa com sk-).')
      return
    }
    if (!setAiKey(clean)) {
      setError('Não consegui guardar a chave neste navegador. Nada foi alterado.')
      return
    }
    setAiKeyDraft('')
    setAiKeySaved(true)
    setError('')
    toast('Chave de IA salva só neste navegador. O Editor já usa sua chave, com o motor local de reserva.')
  }

  function deleteAiKey() {
    removeAiKey()
    setAiKeyDraft('')
    setAiKeySaved(false)
    toast('Chave de IA removida deste navegador. O Editor voltou pro motor local.')
  }

  function exportBackup() {
    const backup = {
      app: BACKUP_APP,
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      clients: readArray(CLIENTS_KEY),
      projects: readArray(PROJECTS_KEY),
      leads: readArray(LEADS_KEY),
      posts: readArray(POSTS_KEY),
      notes: readArray(NOTES_KEY),
      templates: readArray(TEMPLATES_KEY),
      approvals: readArray(APPROVALS_KEY),
      proposals: readArray(PROPOSALS_KEY),
      transactions: readArray(TRANSACTIONS_KEY),
      contracts: readArray(CONTRACTS_KEY),
      receipts: readArray(RECEIPTS_KEY),
      subscriptions: readArray(SUBSCRIPTIONS_KEY),
      timelogs: readArray(TIMELOGS_KEY),
      management: readArray(MANAGEMENT_KEY),
      briefings: readArray(BRIEFINGS_KEY),
      packages: readArray(PACKAGES_KEY),
      notificationState: notificationState || { read: [], dismissed: [], notified: [] },
    }
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const date = new Date().toISOString().slice(0, 10)
    link.href = url
    link.download = `mb-carousel-studio-backup-${date}.json`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 4000)
    setError('')
    setMessage('')
    toast(
      `Backup exportado: ${backup.clients.length} cliente(s), ${backup.projects.length} projeto(s), ${backup.leads.length} lead(s), ${backup.posts.length} post(s), ${backup.notes.length} nota(s), ${backup.templates.length} template(s), ${backup.approvals.length} aprovação(ões), ${backup.briefings.length} briefing(s), ${backup.proposals.length} proposta(s), ${backup.packages.length} pacote(s) e ${backup.transactions.length} lançamento(s) do financeiro, ${backup.contracts.length} contrato(s) e ${backup.receipts.length} recibo(s). A chave de IA NÃO entra no backup. Guarde num lugar seguro.`, 
    )
  }

  async function handleBackupFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setMessage('')
    setError('')
    setPending(null)
    try {
      const data = JSON.parse(await file.text())
      const problem = validateBackup(data)
      if (problem) {
        setError(`${problem} Nada foi alterado.`)
        return
      }
      setPending(data)
    } catch {
      setError('Não consegui ler esse arquivo como JSON de backup. Nada foi alterado.')
    }
  }

  function applyImport() {
    if (!pending) return
    if (importMode === 'replace') {
      const preserved = [
        !Array.isArray(pending.leads) ? 'leads' : null,
        !Array.isArray(pending.posts) ? 'posts do calendário' : null,
        !Array.isArray(pending.notes) ? 'notas' : null,
        !Array.isArray(pending.templates) ? 'templates' : null,
        !Array.isArray(pending.approvals) ? 'aprovações' : null,
        !Array.isArray(pending.proposals) ? 'propostas' : null,
        !Array.isArray(pending.transactions) ? 'lançamentos do financeiro' : null,
        !Array.isArray(pending.contracts) ? 'contratos e gestão' : null,
        !Array.isArray(pending.briefings) ? 'briefings e pacotes' : null,
      ].filter(Boolean)
      const ok = window.confirm(
        preserved.length === 0
          ? 'Substituir TUDO pelos dados do backup? Os clientes, projetos, leads, posts, notas, templates, aprovações, propostas e lançamentos do financeiro atuais serão apagados. Essa ação não tem volta.'
          : `Substituir pelos dados do backup? Esse backup é antigo e não tem ${preserved.join(' nem ')} — seus ${preserved.join(' e ')} atuais serão PRESERVADOS. Essa ação não tem volta.`,
      )
      if (!ok) return
    }
    const nextClients =
      importMode === 'replace' ? pending.clients : mergeById(clients, pending.clients)
    const nextProjects =
      importMode === 'replace' ? pending.projects : mergeById(projects, pending.projects)
    // Backup antigo (sem campo leads): null = preservar os leads atuais,
    // nos dois modos. Backup da v6 traz a lista (mesmo vazia) e vale ela.
    const nextLeads = !Array.isArray(pending.leads)
      ? null
      : importMode === 'replace'
        ? pending.leads
        : mergeById(leads, pending.leads)
    // Backup antigo (sem campo posts): null = preservar os posts atuais.
    const nextPosts = !Array.isArray(pending.posts)
      ? null
      : importMode === 'replace'
        ? pending.posts
        : mergeById(posts, pending.posts)
    // Backup antigo (sem campo notes): null = preservar as notas atuais.
    const nextNotes = !Array.isArray(pending.notes)
      ? null
      : importMode === 'replace'
        ? pending.notes
        : mergeById(notes, pending.notes)
    // Backup antigo (sem campo templates): null = preservar os templates
    // atuais, nos dois modos. Backup v5 traz a lista (mesmo vazia).
    const nextTemplates = !Array.isArray(pending.templates)
      ? null
      : importMode === 'replace'
        ? pending.templates
        : mergeById(templates, pending.templates)
    // Backup antigo (sem approvals): null = preservar as aprovações
    // atuais (e os links vivos) nos dois modos.
    const nextApprovals = !Array.isArray(pending.approvals)
      ? null
      : importMode === 'replace'
        ? pending.approvals
        : mergeById(approvals, pending.approvals)
    // Backup antigo (sem proposals): null = preservar as propostas
    // atuais nos dois modos. Backup v7 traz a lista (mesmo vazia).
    const nextProposals = !Array.isArray(pending.proposals)
      ? null
      : importMode === 'replace'
        ? pending.proposals
        : mergeById(proposals, pending.proposals)
    // Backup antigo (sem transactions): null = preservar o financeiro
    // atual nos dois modos. Backup v8 traz a lista (mesmo vazia).
    const nextTransactions = !Array.isArray(pending.transactions)
      ? null
      : importMode === 'replace'
        ? pending.transactions
        : mergeById(transactions, pending.transactions)
    // v20: backup antigo sem os campos preserva contratos/gestão atuais.
    const extra = {}
    for (const [field, current] of [['contracts', contracts], ['receipts', receipts], ['subscriptions', subscriptions], ['timelogs', timelogs], ['management', management], ['briefings', briefings], ['packages', packages]]) {
      if (Array.isArray(pending[field])) {
        extra[field] = importMode === 'replace' ? pending[field] : mergeById(current, pending[field])
      }
    }
    // v21: estado das notificações — backup antigo sem o campo preserva.
    if (pending.notificationState && typeof pending.notificationState === 'object') {
      extra.notificationState = pending.notificationState
    }
    const saved = onImportData(nextClients, nextProjects, nextLeads, nextPosts, nextNotes, nextTemplates, nextApprovals, nextProposals, nextTransactions, extra)
    if (!saved) {
      setError(
        'O backup não coube no armazenamento deste navegador e nada foi alterado. ' +
          'Exporte um backup atual, remova projetos/imagens antigos e tente de novo.',
      )
      return
    }
    setPending(null)
    setError('')
    setMessage('')
    const leadsLabel =
      nextLeads === null
        ? `${leads.length} lead(s) preservado(s) (backup antigo)`
        : `${nextLeads.length} lead(s)`
    const postsLabel =
      nextPosts === null
        ? `${posts.length} post(s) preservado(s) (backup antigo)`
        : `${nextPosts.length} post(s)`
    const notesLabel =
      nextNotes === null
        ? `${notes.length} nota(s) preservada(s) (backup antigo)`
        : `${nextNotes.length} nota(s)`
    const templatesLabel =
      nextTemplates === null
        ? `${templates.length} template(s) preservado(s) (backup antigo)`
        : `${nextTemplates.length} template(s)`
    const approvalsLabel =
      nextApprovals === null
        ? `${approvals.length} aprovação(ões) preservada(s) (backup antigo)`
        : `${nextApprovals.length} aprovação(ões)`
    const proposalsLabel =
      nextProposals === null
        ? `${proposals.length} proposta(s) preservada(s) (backup antigo)`
        : `${nextProposals.length} proposta(s)`
    const transactionsLabel =
      nextTransactions === null
        ? `${transactions.length} lançamento(s) do financeiro preservado(s) (backup antigo)`
        : `${nextTransactions.length} lançamento(s) do financeiro`
    toast(
      importMode === 'replace'
        ? `Backup restaurado: ${nextClients.length} cliente(s), ${nextProjects.length} projeto(s), ${leadsLabel}, ${postsLabel}, ${notesLabel}, ${templatesLabel}, ${approvalsLabel}, ${proposalsLabel} e ${transactionsLabel}.`
        : `Backup mesclado: ${nextClients.length} cliente(s), ${nextProjects.length} projeto(s), ${leadsLabel}, ${postsLabel}, ${notesLabel}, ${templatesLabel}, ${approvalsLabel}, ${proposalsLabel} e ${transactionsLabel} neste navegador.`,
    )
  }

  function clearAllData() {
    const first = window.confirm(
      'Apagar TODOS os clientes, projetos, leads, posts, notas, templates, aprovações, propostas e lançamentos do financeiro da sua conta, na nuvem e neste navegador? Os links de aprovação param de funcionar. Exporte um backup antes se quiser guardar.',
    )
    if (!first) return
    const typed = window.prompt('Para confirmar, digite APAGAR:')
    if (typed !== 'APAGAR') {
      setMessage('Apagamento cancelado — nada foi removido.')
      return
    }
    onClearData()
    setPending(null)
    setError('')
    setMessage('')
    toast('Dados locais apagados. Studio de volta ao estado inicial.')
  }

  return (
    <motion.div
      className="page-content settings-page"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      <motion.section className="welcome" variants={riseItem}>
        <div>
          <div className="eyebrow">SISTEMA</div>
          <h1>Configurações.</h1>
          <p>Seu perfil, backup dos dados e uso do armazenamento local.</p>
        </div>
      </motion.section>

      <motion.div className="settings-warning" variants={riseItem}>
        <strong>Onde seus dados moram:</strong> clientes, projetos, leads, posts, notas, templates, aprovações, propostas, financeiro e imagens sincronizam
        com a sua conta na nuvem (Supabase) e também ficam em cópia local neste navegador.
        Cada usuário só enxerga os próprios dados. O backup abaixo continua sendo sua cópia
        extra, fora da nuvem.
      </motion.div>

      <AnimatePresence>
        {message && (
          <motion.div
            key="settings-message"
            className="editor-message"
            role="status"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            {message}
          </motion.div>
        )}
        {error && (
          <motion.div
            key="settings-error"
            className="settings-error"
            role="alert"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.section className="settings-grid" variants={staggerContainer}>
        <InstallApp />
        <motion.div className="settings-card spotlight" variants={riseItem} onMouseMove={spotlightMove}>
          <div className="panel-title">PERFIL</div>
          <form onSubmit={saveProfile}>
            <div className="profile-photo-row">
              <img
                className="profile-photo"
                src={avatarDraft || `${import.meta.env.BASE_URL}favicon.png`}
                alt={avatarDraft ? 'Sua foto de perfil' : 'Logo MB (foto padrão)'}
              />
              <div className="profile-photo-actions">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={handleAvatarFile}
                />
                <button
                  type="button"
                  className="ghost-button"
                  disabled={processingPhoto || savingProfile}
                  onClick={() => avatarInputRef.current?.click()}
                >
                  {processingPhoto ? 'Preparando foto…' : 'Trocar foto'}
                </button>
                {avatarDraft && (
                  <button
                    type="button"
                    className="ghost-button danger"
                    disabled={processingPhoto || savingProfile}
                    onClick={() => setAvatarDraft(null)}
                  >
                    Remover foto
                  </button>
                )}
              </div>
            </div>
            <p className="settings-note">
              A foto é recortada em quadrado e comprimida antes de subir pra sua conta.
              Sem foto, a logo MB aparece no lugar.
            </p>
            <label className="profile-field">
              Nome de exibição
              <input
                type="text"
                value={displayName}
                maxLength={60}
                placeholder="MB Design"
                onChange={event => setDisplayName(event.target.value)}
              />
            </label>
            <label className="profile-field">
              E-mail da conta
              <input type="email" value={email || ''} readOnly aria-readonly="true" />
            </label>
            <motion.button
              type="submit"
              className="primary-button full"
              disabled={!profileDirty || savingProfile || processingPhoto}
              whileTap={{ scale: 0.98 }}
            >
              {savingProfile ? 'Salvando perfil…' : 'Salvar perfil'}
            </motion.button>
          </form>

          <div className="settings-divider" />

          <form onSubmit={changePassword}>
            <label className="profile-field">
              Nova senha
              <input
                type="password"
                value={newPassword}
                minLength={6}
                autoComplete="new-password"
                placeholder="Mínimo 6 caracteres"
                onChange={event => setNewPassword(event.target.value)}
              />
            </label>
            <label className="profile-field">
              Confirmar nova senha
              <input
                type="password"
                value={confirmPassword}
                minLength={6}
                autoComplete="new-password"
                placeholder="Repete a nova senha"
                onChange={event => setConfirmPassword(event.target.value)}
              />
            </label>
            <motion.button
              type="submit"
              className="ghost-button full"
              disabled={changingPassword || !newPassword || !confirmPassword}
              whileTap={{ scale: 0.98 }}
            >
              {changingPassword ? 'Trocando senha…' : 'Trocar senha'}
            </motion.button>
          </form>

          <div className="settings-divider" />
          <button type="button" className="ghost-button danger full" onClick={onSignOut}>
            Sair da conta
          </button>
        </motion.div>
        <motion.div className="settings-card spotlight" variants={riseItem} onMouseMove={spotlightMove}>
          <div className="panel-title">ARMAZENAMENTO LOCAL</div>
          <div className="settings-usage-number">{formatBytes(usage)}</div>
          <div className="settings-usage-bar" aria-hidden="true">
            <motion.span
              initial={{ scaleX: 0 }}
              animate={{ scaleX: usagePercent / 100 }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
            />
          </div>
          <p className="settings-note">
            Cerca de {usagePercent}% do limite típico de ~5 MB do navegador.
          </p>
          <ul className="settings-stats">
            <li>
              <span>Clientes</span>
              <strong>{clients.length}</strong>
            </li>
            <li>
              <span>Projetos</span>
              <strong>{projects.length}</strong>
            </li>
            <li>
              <span>Leads</span>
              <strong>{leads.length}</strong>
            </li>
            <li>
              <span>Posts no calendário</span>
              <strong>{posts.length}</strong>
            </li>
            <li>
              <span>Notas</span>
              <strong>{notes.length}</strong>
            </li>
            <li>
              <span>Aprovações</span>
              <strong>{approvals.length}</strong>
            </li>
            <li>
              <span>Propostas</span>
              <strong>{proposals.length}</strong>
            </li>
            <li>
              <span>Lançamentos (financeiro)</span>
              <strong>{transactions.length}</strong>
            </li>
            <li>
              <span>Slides</span>
              <strong>{slideCount}</strong>
            </li>
            <li>
              <span>Slides com imagem</span>
              <strong>{imageCount}</strong>
            </li>
          </ul>
        </motion.div>

        <motion.div className="settings-card spotlight" variants={riseItem} onMouseMove={spotlightMove}>
          <div className="panel-title">BACKUP</div>
          <p className="settings-note">
            Baixa um arquivo JSON com clientes, projetos, leads, posts, notas, templates, aprovações, propostas, lançamentos do financeiro e imagens. (Nas aprovações vai só a impressão digital do link, nunca o link em si.) Guarde no Drive, no
            e-mail ou num pen drive — é a sua cópia de segurança.
          </p>
          <motion.button
            type="button"
            className="primary-button full"
            onClick={exportBackup}
            whileTap={{ scale: 0.98 }}
          >
            Exportar backup (.json)
          </motion.button>

          <div className="settings-divider" />

          <p className="settings-note">
            Para restaurar ou trazer dados de outro navegador, escolha o arquivo de backup:
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={handleBackupFile}
          />
          <button
            type="button"
            className="ghost-button full"
            onClick={() => fileInputRef.current?.click()}
          >
            Escolher arquivo de backup…
          </button>

          <AnimatePresence>
            {pending && (
              <motion.div
                className="settings-import-box"
                initial={{ opacity: 0, y: 10, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.99 }}
                transition={{ type: 'spring', stiffness: 340, damping: 30 }}
              >
              <p>
                Backup válido: <strong>{pending.clients.length} cliente(s)</strong>,{' '}
                <strong>{pending.projects.length} projeto(s)</strong>
                {Array.isArray(pending.leads) && (
                  <>
                    {', '}<strong>{pending.leads.length} lead(s)</strong>
                  </>
                )}
                {Array.isArray(pending.posts) && (
                  <>
                    {', '}<strong>{pending.posts.length} post(s)</strong>
                  </>
                )}
                {Array.isArray(pending.notes) && (
                  <>
                    {', '}<strong>{pending.notes.length} nota(s)</strong>
                  </>
                )}
                {Array.isArray(pending.templates) && (
                  <>
                    {', '}<strong>{pending.templates.length} template(s)</strong>
                  </>
                )}
                {Array.isArray(pending.approvals) && (
                  <>
                    {', '}<strong>{pending.approvals.length} aprovação(ões)</strong>
                  </>
                )}
                {Array.isArray(pending.proposals) && (
                  <>
                    {', '}<strong>{pending.proposals.length} proposta(s)</strong>
                  </>
                )}
                {Array.isArray(pending.transactions) && (
                  <>
                    {' '}e <strong>{pending.transactions.length} lançamento(s) do financeiro</strong>
                  </>
                )}
                {(!Array.isArray(pending.leads) || !Array.isArray(pending.posts) || !Array.isArray(pending.notes) || !Array.isArray(pending.templates) || !Array.isArray(pending.approvals) || !Array.isArray(pending.proposals) || !Array.isArray(pending.transactions)) && (
                  <> — backup antigo: {[!Array.isArray(pending.leads) ? 'leads' : null, !Array.isArray(pending.posts) ? 'posts' : null, !Array.isArray(pending.notes) ? 'notas' : null, !Array.isArray(pending.templates) ? 'templates' : null, !Array.isArray(pending.approvals) ? 'aprovações' : null, !Array.isArray(pending.proposals) ? 'propostas' : null, !Array.isArray(pending.transactions) ? 'lançamentos do financeiro' : null].filter(Boolean).join(', ')} atuais serão preservados</>
                )}
                {pending.exportedAt
                  ? `, exportado em ${new Date(pending.exportedAt).toLocaleString('pt-BR')}`
                  : ''}
                .
              </p>
              <div className="settings-import-options" role="radiogroup" aria-label="Como importar o backup">
                <label className={importMode === 'merge' ? 'selected' : ''}>
                  <input
                    type="radio"
                    name="backup-mode"
                    checked={importMode === 'merge'}
                    onChange={() => setImportMode('merge')}
                  />
                  <span>
                    <strong>Mesclar</strong>
                    <small>
                      Junta com os dados atuais. Se o mesmo cliente/projeto/lead/post/nota/template/aprovação/proposta/lançamento existir
                      nos dois, vale a versão do backup.
                    </small>
                  </span>
                </label>
                <label className={importMode === 'replace' ? 'selected' : ''}>
                  <input
                    type="radio"
                    name="backup-mode"
                    checked={importMode === 'replace'}
                    onChange={() => setImportMode('replace')}
                  />
                  <span>
                    <strong>Substituir tudo</strong>
                    <small>Apaga os dados atuais deste navegador e restaura só o backup.</small>
                  </span>
                </label>
              </div>
              <div className="settings-import-actions">
                <button type="button" className="ghost-button" onClick={() => setPending(null)}>
                  Cancelar
                </button>
                <motion.button
                  type="button"
                  className="primary-button"
                  onClick={applyImport}
                  whileTap={{ scale: 0.98 }}
                >
                  Importar backup
                </motion.button>
              </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        <motion.div className="settings-card spotlight" variants={riseItem} onMouseMove={spotlightMove}>
          <Import2027
            posts={posts}
            clients={clients}
            onChangePosts={onChangePosts}
            variant="card"
          />
        </motion.div>

        <motion.div className="settings-card spotlight" variants={riseItem} onMouseMove={spotlightMove}>
          <div className="panel-title">IA (OPCIONAL)</div>
          <p className="settings-note">
            O botão <strong>✦ IA</strong> do Editor já funciona sem chave, no{' '}
            <strong>motor local</strong> do Studio (bancos por nicho e pilar, sem custo e sem
            sair do aparelho). Se você quiser respostas de uma IA de verdade, cole aqui a{' '}
            <strong>sua própria chave</strong> compatível com a OpenAI (modelo {AI_MODEL}): o
            painel tenta a API primeiro e, se ela falhar, cai pro motor local sem travar.
          </p>
          <p className="settings-note">
            A chave fica <strong>só neste navegador</strong> (localStorage), nunca entra no
            código, na nuvem nem no backup exportado. O uso é cobrado na sua conta da API, não
            na do Studio. Em computador compartilhado, remova a chave ao terminar.
          </p>
          <p className="settings-note">
            Status agora:{' '}
            <strong>{aiKeySaved ? 'sua chave salva neste navegador' : 'motor local (sem chave)'}</strong>
          </p>
          <form onSubmit={saveAiKey}>
            <label className="profile-field">
              Sua chave de IA
              <input
                type="password"
                value={aiKeyDraft}
                autoComplete="off"
                placeholder={aiKeySaved ? 'Cola uma nova pra substituir a atual' : 'sk-...'}
                onChange={event => setAiKeyDraft(event.target.value)}
              />
            </label>
            <motion.button
              type="submit"
              className="primary-button full"
              disabled={aiKeyDraft.trim().length < 8}
              whileTap={{ scale: 0.98 }}
            >
              {aiKeySaved ? 'Substituir chave neste navegador' : 'Salvar chave neste navegador'}
            </motion.button>
          </form>
          {aiKeySaved && (
            <>
              <div className="settings-divider" />
              <button type="button" className="ghost-button danger full" onClick={deleteAiKey}>
                Remover chave e voltar pro motor local
              </button>
            </>
          )}
        </motion.div>

        <motion.div className="settings-card spotlight" variants={riseItem} onMouseMove={spotlightMove}>
          <div className="panel-title">APARÊNCIA E NOTIFICAÇÕES</div>
          <p className="settings-note">
            <strong>Tema:</strong> claro (off-white) ou escuro (original). A escolha fica{' '}
            <strong>neste aparelho</strong> — celular e PC podem ter temas diferentes. O preview
            e o PNG dos slides não mudam: a peça do cliente continua a mesma.
          </p>
          <ThemeToggle />
          <div className="settings-divider" />
          <p className="settings-note">
            <strong>Notificações:</strong> o sino lá em cima reúne follow-up vencendo, post do
            dia, conta/assinatura vencendo, resposta de cliente (aprovação e briefing) e
            contrato aguardando assinatura. Dispensar uma notificação é definitivo neste
            aparelho — ela só volta se o evento mudar (ex.: follow-up remarcado).
          </p>
          <NotificationPermissionButton />
        </motion.div>

        <motion.div className="settings-card danger" variants={riseItem}>
          <div className="panel-title">ZONA DE PERIGO</div>
          <p className="settings-note">
            Apaga clientes, projetos, leads, posts, notas, templates, aprovações, propostas e lançamentos do financeiro da sua conta (nuvem e cópia local) — os links de aprovação param de funcionar. Não afeta o código no GitHub nem
            backups que você já exportou.
          </p>
          <motion.button
            type="button"
            className="ghost-button danger full"
            onClick={clearAllData}
            whileTap={{ scale: 0.98 }}
          >
            Apagar todos os dados
          </motion.button>
        </motion.div>
      </motion.section>
    </motion.div>
  )
}

export default Settings
