import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import './Approvals.css'
import { riseItem, staggerContainer, useFeedback } from './anim'
import {
  APPROVAL_STATUS_LABELS,
  EXPIRY_OPTIONS,
  approvalDisplayStatus,
  approvalLink,
  buildApproval,
  expiryFromOption,
  generateToken,
  hashToken,
  sortApprovals,
} from './approvals'

/* Aprovações (v14): gerar link público para o cliente aprovar o
   carrossel sem login, acompanhar respostas e revogar.
   O token puro só aparece aqui, na hora da criação, dentro do link
   copiado — depois disso nem o Studio consegue recuperá-lo (só o
   hash fica guardado). Perdeu o link? Gera outro e revoga o antigo. */

function formatWhen(iso) {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function ApprovalStatusChip({ approval }) {
  const status = approvalDisplayStatus(approval)
  return (
    <span className={`approval-chip is-${status}`}>{APPROVAL_STATUS_LABELS[status]}</span>
  )
}

/* Modal de criação: escolhe expiração, gera token+hash, salva o
   registro (snapshot congelado) e mostra o link para copiar.
   project/postId vêm de onde o Matheus clicou (editor, lista ou
   quadro de produção). onCreate(approval) grava na coleção. */
export function ApprovalCreateModal({ project, client, postId = '', postTitle = '', onCreate, onClose }) {
  const { toast } = useFeedback()
  const [expiry, setExpiry] = useState('7')
  const [creating, setCreating] = useState(false)
  const [link, setLink] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  async function create() {
    if (creating || link) return
    setCreating(true)
    setError('')
    try {
      const token = generateToken()
      const tokenHash = await hashToken(token)
      const approval = buildApproval({
        project,
        client,
        postId,
        tokenHash,
        expiresAt: expiryFromOption(expiry),
      })
      onCreate(approval)
      setLink(approvalLink(token))
    } catch (createError) {
      setError(createError.message || 'Não consegui gerar o link. Tenta de novo.')
    } finally {
      setCreating(false)
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      toast('Link de aprovação copiado — manda pro cliente no WhatsApp.')
    } catch {
      setError('Não consegui copiar automaticamente — seleciona o link e copia manualmente.')
    }
  }

  return (
    <motion.div
      className="approval-modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="approval-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Gerar link de aprovação"
        initial={{ y: 28, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 18, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 340, damping: 32 }}
        onClick={event => event.stopPropagation()}
      >
        <div className="eyebrow">APROVAÇÃO DO CLIENTE</div>
        <h2>{link ? 'Link pronto.' : 'Pedir aprovação'}</h2>
        <p className="approval-modal-copy">
          <strong>{project?.title || 'Sem título'}</strong>
          {client?.name ? ` · ${client.name}` : ''}
          {postTitle ? ` · post “${postTitle}”` : ''} · {project?.slides?.length || 0} slide(s).
          O cliente abre o link sem login, vê exatamente estes slides (foto congelada de agora —
          editar o projeto depois não muda o link) e responde <strong>Aprovar</strong> ou{' '}
          <strong>Pedir ajuste</strong> uma única vez.
        </p>

        {error && (
          <div className="approval-error" role="alert">
            {error}
          </div>
        )}

        {!link ? (
          <>
            <label className="approval-field">
              Validade do link
              <select value={expiry} onChange={event => setExpiry(event.target.value)}>
                {EXPIRY_OPTIONS.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <p className="approval-note">
              🔒 O link é secreto e único: quem tiver o link consegue ver e responder. Manda só
              pra pessoa certa. Dá pra revogar a qualquer momento em Aprovações.
            </p>
            <div className="approval-modal-actions">
              <button type="button" className="ghost-button" onClick={onClose}>
                Cancelar
              </button>
              <motion.button
                type="button"
                className="primary-button"
                disabled={creating}
                onClick={create}
                whileTap={{ scale: 0.98 }}
              >
                {creating ? 'Gerando…' : 'Gerar link de aprovação'}
              </motion.button>
            </div>
          </>
        ) : (
          <>
            <label className="approval-field">
              Link para enviar ao cliente
              <input type="text" readOnly value={link} onFocus={event => event.target.select()} />
            </label>
            <p className="approval-note">
              ⚠️ Copia agora: por segurança, o Studio guarda só uma “impressão digital” do link —
              ele <strong>não pode ser recuperado depois</strong>. Se perder, gera outro e revoga
              este em Aprovações.
            </p>
            <div className="approval-modal-actions">
              <button type="button" className="ghost-button" onClick={onClose}>
                Fechar
              </button>
              <motion.button
                type="button"
                className="primary-button"
                onClick={copyLink}
                whileTap={{ scale: 0.98 }}
              >
                {copied ? 'Copiado ✓' : 'Copiar link'}
              </motion.button>
            </div>
          </>
        )}
      </motion.div>
    </motion.div>
  )
}

function Approvals({
  approvals,
  posts,
  onChangeApprovals,
  onRefresh,
  onOpenProject,
  onMovePostToReady,
}) {
  const { toast } = useFeedback()
  const [filter, setFilter] = useState('todas')
  const [refreshing, setRefreshing] = useState(false)
  const sorted = useMemo(() => sortApprovals(approvals), [approvals])
  const visible = sorted.filter(
    approval => filter === 'todas' || approvalDisplayStatus(approval) === filter,
  )
  const unseen = sorted.filter(
    approval =>
      (approval.status === 'aprovado' || approval.status === 'ajuste') && !approval.seenAt,
  ).length

  async function refresh(showToast = true) {
    if (!onRefresh || refreshing) return
    setRefreshing(true)
    try {
      const found = await onRefresh()
      if (showToast) {
        toast(
          found > 0
            ? `${found} resposta(s) nova(s) do cliente — confere abaixo.`
            : 'Nenhuma resposta nova por enquanto.',
        )
      }
    } catch {
      if (showToast) toast('Não consegui atualizar agora. Confere a conexão e tenta de novo.')
    } finally {
      setRefreshing(false)
    }
  }

  // Ao abrir a tela, busca respostas novas na nuvem (sem toast se nada).
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        await onRefresh?.()
      } catch {
        /* silencioso na abertura; o botão avisa se falhar */
      }
      if (cancelled) return
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function revoke(approval) {
    if (
      !window.confirm(
        `Revogar o link de "${approval.title}"? Quem abrir depois disso vê "link indisponível" e não consegue responder.`,
      )
    ) {
      return
    }
    onChangeApprovals(
      approvals.map(item =>
        item.id === approval.id
          ? { ...item, revoked: true, updatedAt: new Date().toISOString() }
          : item,
      ),
    )
    toast('Link revogado. Se precisar, gera um novo pelo editor ou pela lista de projetos.')
  }

  function markSeen(approval) {
    onChangeApprovals(
      approvals.map(item =>
        item.id === approval.id
          ? { ...item, seenAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
          : item,
      ),
    )
  }

  function remove(approval) {
    if (
      !window.confirm(
        `Excluir o registro de aprovação de "${approval.title}"? O link para de funcionar e o histórico da resposta sai daqui (a nota criada continua em Notas).`,
      )
    ) {
      return
    }
    onChangeApprovals(approvals.filter(item => item.id !== approval.id))
    toast('Registro de aprovação excluído.')
  }

  return (
    <motion.div
      className="page-content approvals-page"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      <motion.section className="welcome" variants={riseItem}>
        <div>
          <div className="eyebrow">CLIENTE · PORTAL</div>
          <h1>Aprovações.</h1>
          <p>
            Links que você mandou pro cliente aprovar sem login.
            {unseen > 0
              ? ` ${unseen} resposta(s) nova(s) esperando você.`
              : ' Nenhuma resposta nova pendente.'}
          </p>
        </div>
        <motion.button
          type="button"
          className="primary-button"
          disabled={refreshing}
          onClick={() => refresh(true)}
          whileTap={{ scale: 0.98 }}
        >
          {refreshing ? 'Atualizando…' : '↻ Atualizar respostas'}
        </motion.button>
      </motion.section>

      <motion.div className="approval-filters" variants={riseItem} role="tablist" aria-label="Filtrar aprovações">
        {[
          ['todas', 'Todas'],
          ['aguardando', 'Aguardando'],
          ['aprovado', 'Aprovadas'],
          ['ajuste', 'Ajuste pedido'],
          ['expirado', 'Expiradas'],
          ['revogado', 'Revogadas'],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={filter === value}
            className={`approval-filter ${filter === value ? 'active' : ''}`}
            onClick={() => setFilter(value)}
          >
            {label}
          </button>
        ))}
      </motion.div>

      {visible.length === 0 ? (
        <motion.div className="empty-state" variants={riseItem}>
          <h3>{sorted.length === 0 ? 'Nenhum link de aprovação ainda.' : 'Nada neste filtro.'}</h3>
          <p>
            {sorted.length === 0
              ? 'Abre um carrossel no editor (ou usa o botão na lista de projetos / no quadro de produção) e clica em "Pedir aprovação". Você copia o link, manda pro cliente, e a resposta cai aqui — com nota automática em Notas.'
              : 'Troca o filtro para ver os outros links.'}
          </p>
        </motion.div>
      ) : (
        <motion.div className="approval-list" variants={staggerContainer}>
          {visible.map(approval => {
            const status = approvalDisplayStatus(approval)
            const isNew =
              (approval.status === 'aprovado' || approval.status === 'ajuste') &&
              !approval.seenAt
            const linkedPost = posts.find(post => post.id === approval.postId)
            const suggestReady =
              approval.status === 'aprovado' &&
              linkedPost &&
              linkedPost.status === 'Aprovação'
            return (
              <motion.article
                key={approval.id}
                className={`approval-card ${isNew ? 'is-new' : ''}`}
                variants={riseItem}
              >
                <div className="approval-card-head">
                  <div className="approval-card-title">
                    <strong>{approval.title}</strong>
                    <small>
                      {approval.clientName} · {approval.snapshot?.slides?.length || 0} slide(s)
                      {linkedPost ? ` · post em ${linkedPost.status}` : ''}
                    </small>
                  </div>
                  <ApprovalStatusChip approval={approval} />
                  {isNew && <span className="approval-new-badge">NOVA</span>}
                </div>

                <div className="approval-card-meta">
                  <span>Gerado em {formatWhen(approval.createdAt)}</span>
                  <span>
                    {approval.expiresAt
                      ? `Expira em ${formatWhen(approval.expiresAt)}`
                      : 'Sem expiração'}
                  </span>
                  {approval.response && (
                    <span>
                      Respondido em {formatWhen(approval.response.respondedAt)}
                      {approval.response.name ? ` por ${approval.response.name}` : ''}
                    </span>
                  )}
                </div>

                {approval.response?.comment?.trim() && (
                  <blockquote className="approval-comment">
                    “{approval.response.comment.trim()}”
                  </blockquote>
                )}

                {suggestReady && (
                  <div className="approval-suggest">
                    <span>Cliente aprovou ✓ — o post continua em Aprovação. Mover para Pronto?</span>
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => onMovePostToReady(linkedPost)}
                    >
                      Mover para Pronto
                    </button>
                  </div>
                )}
                {approval.status === 'ajuste' && linkedPost?.status === 'Design' && (
                  <p className="approval-note">
                    Post vinculado voltou para Design automaticamente. Ajusta, gera um link novo e
                    manda de novo.
                  </p>
                )}

                <div className="approval-card-actions">
                  {approval.projectId && (
                    <button
                      type="button"
                      className="ghost-button"
                      onClick={() => onOpenProject(approval.projectId)}
                    >
                      Abrir carrossel
                    </button>
                  )}
                  {isNew && (
                    <button
                      type="button"
                      className="ghost-button"
                      onClick={() => markSeen(approval)}
                    >
                      Marcar como vista
                    </button>
                  )}
                  {status === 'aguardando' && (
                    <button
                      type="button"
                      className="ghost-button danger"
                      onClick={() => revoke(approval)}
                    >
                      Revogar link
                    </button>
                  )}
                  <button
                    type="button"
                    className="ghost-button danger"
                    onClick={() => remove(approval)}
                  >
                    Excluir registro
                  </button>
                </div>
                {status === 'aguardando' && (
                  <p className="approval-note">
                    O link não pode ser mostrado de novo (só o hash fica guardado). Perdeu? Revoga
                    este e gera outro pelo carrossel.
                  </p>
                )}
              </motion.article>
            )
          })}
        </motion.div>
      )}
      <AnimatePresence>{null}</AnimatePresence>
    </motion.div>
  )
}

export default Approvals
