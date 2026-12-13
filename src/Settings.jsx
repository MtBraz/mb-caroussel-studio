import { useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import './Settings.css'
import { riseItem, spotlightMove, staggerContainer, useFeedback } from './anim'

const CLIENTS_KEY = 'mb-carousel-clients'
const PROJECTS_KEY = 'mb-carousel-projects'
const LEADS_KEY = 'mb-carousel-leads'
const BACKUP_APP = 'mb-carousel-studio'
// v2 (v6 do Studio) inclui leads. Backups v1, sem o campo leads, continuam
// válidos: importar um deles NUNCA apaga os leads atuais.
const BACKUP_VERSION = 2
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
    for (const key of [CLIENTS_KEY, PROJECTS_KEY, LEADS_KEY]) {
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

function Settings({ clients, projects, leads, onImportData, onClearData }) {
  const { toast } = useFeedback()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(null)
  const [importMode, setImportMode] = useState('merge')
  const fileInputRef = useRef(null)

  const usage = storageUsage()
  const usagePercent = Math.min(100, Math.round((usage / STORAGE_LIMIT_BYTES) * 100))
  const slideCount = projects.reduce((sum, project) => sum + (project.slides?.length || 0), 0)
  const imageCount = projects.reduce(
    (sum, project) =>
      sum + (project.slides || []).filter(slide => slide.image).length,
    0,
  )

  function exportBackup() {
    const backup = {
      app: BACKUP_APP,
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      clients: readArray(CLIENTS_KEY),
      projects: readArray(PROJECTS_KEY),
      leads: readArray(LEADS_KEY),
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
      `Backup exportado: ${backup.clients.length} cliente(s), ${backup.projects.length} projeto(s) e ${backup.leads.length} lead(s). Guarde num lugar seguro.`,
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
      const ok = window.confirm(
        Array.isArray(pending.leads)
          ? 'Substituir TUDO pelos dados do backup? Os clientes, projetos e leads atuais deste navegador serão apagados. Essa ação não tem volta.'
          : 'Substituir clientes e projetos pelos dados do backup? Esse backup é antigo e não tem leads — seus leads atuais serão PRESERVADOS. Essa ação não tem volta.',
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
    const saved = onImportData(nextClients, nextProjects, nextLeads)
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
        ? `${leads.length} lead(s) preservado(s) (backup antigo, sem leads)`
        : `${nextLeads.length} lead(s)`
    toast(
      importMode === 'replace'
        ? `Backup restaurado: ${nextClients.length} cliente(s), ${nextProjects.length} projeto(s) e ${leadsLabel}.`
        : `Backup mesclado: ${nextClients.length} cliente(s), ${nextProjects.length} projeto(s) e ${leadsLabel} neste navegador.`,
    )
  }

  function clearAllData() {
    const first = window.confirm(
      'Apagar TODOS os clientes, projetos e leads salvos neste navegador? Exporte um backup antes se quiser guardar.',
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
          <p>Backup dos seus dados e uso do armazenamento deste navegador.</p>
        </div>
      </motion.section>

      <motion.div className="settings-warning" variants={riseItem}>
        <strong>Onde seus dados moram:</strong> clientes, projetos, leads e imagens ficam só no
        navegador deste aparelho (localStorage). Mesmo com o site publicado, ninguém que
        abrir o link vê os seus dados — e eles não sincronizam entre aparelhos. O backup
        abaixo é a forma de guardar e levar tudo para outro navegador.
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
            Baixa um arquivo JSON com clientes, projetos, leads e imagens. Guarde no Drive, no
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
                {Array.isArray(pending.leads) ? (
                  <>
                    {' '}e <strong>{pending.leads.length} lead(s)</strong>
                  </>
                ) : (
                  <> — backup antigo, sem leads: seus leads atuais serão preservados</>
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
                      Junta com os dados atuais. Se o mesmo cliente/projeto/lead existir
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

        <motion.div className="settings-card danger" variants={riseItem}>
          <div className="panel-title">ZONA DE PERIGO</div>
          <p className="settings-note">
            Apaga clientes, projetos e leads deste navegador. Não afeta o código no GitHub nem
            backups que você já exportou.
          </p>
          <motion.button
            type="button"
            className="ghost-button danger full"
            onClick={clearAllData}
            whileTap={{ scale: 0.98 }}
          >
            Apagar dados locais
          </motion.button>
        </motion.div>
      </motion.section>
    </motion.div>
  )
}

export default Settings
