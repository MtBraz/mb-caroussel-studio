import { useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import './Briefings.css'
import { riseItem, staggerContainer, useFeedback } from './anim'
import {
  BRIEFING_SERVICES,
  BRIEFING_STATUS_LABELS,
  EXPIRY_OPTIONS,
  briefingDisplayStatus,
  briefingLink,
  briefingService,
  buildBriefing,
  defaultQuestions,
  emptyQuestion,
  expiryFromOption,
  generateToken,
  hashToken,
  sanitizeQuestions,
  sortBriefings,
  unseenBriefings,
} from './briefings'

/* Briefings (v21): gerar link público de perguntas por serviço, o
   cliente responde sem login (uma vez) e a resposta cai aqui + nota.
   Mesmo padrão das Aprovações: token puro só no link copiado na
   criação; guardado fica só o hash. */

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

export function BriefingStatusChip({ briefing }) {
  const status = briefingDisplayStatus(briefing)
  return <span className={`briefing-chip is-${status}`}>{BRIEFING_STATUS_LABELS[status]}</span>
}

function QuestionEditor({ questions, onChange }) {
  function update(id, patch) {
    onChange(questions.map(question => (question.id === id ? { ...question, ...patch } : question)))
  }
  function move(index, direction) {
    const target = index + direction
    if (target < 0 || target >= questions.length) return
    const next = [...questions]
    ;[next[index], next[target]] = [next[target], next[index]]
    onChange(next)
  }
  return (
    <div className="briefing-questions">
      {questions.map((question, index) => (
        <div className="briefing-question" key={question.id}>
          <div className="briefing-question-head">
            <span className="briefing-question-num">{String(index + 1).padStart(2, '0')}</span>
            <div className="briefing-question-tools">
              <button type="button" aria-label="Mover pergunta para cima" disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
              <button type="button" aria-label="Mover pergunta para baixo" disabled={index === questions.length - 1} onClick={() => move(index, 1)}>↓</button>
              <button
                type="button"
                aria-label="Remover pergunta"
                className="danger"
                onClick={() => onChange(questions.filter(item => item.id !== question.id))}
              >
                ✕
              </button>
            </div>
          </div>
          <label className="briefing-field">
            <span>Pergunta</span>
            <textarea
              rows={2}
              value={question.label}
              onChange={event => update(question.id, { label: event.target.value })}
              placeholder="Escreve a pergunta do jeito que o cliente entende…"
            />
          </label>
          <div className="briefing-question-row">
            <label className="briefing-field">
              <span>Tipo de resposta</span>
              <select
                value={question.type}
                onChange={event => update(question.id, { type: event.target.value })}
              >
                <option value="longa">Texto longo</option>
                <option value="curta">Texto curto</option>
                <option value="escolha">Escolha (opções)</option>
              </select>
            </label>
            <label className="briefing-check">
              <input
                type="checkbox"
                checked={Boolean(question.required)}
                onChange={event => update(question.id, { required: event.target.checked })}
              />
              Obrigatória
            </label>
          </div>
          {question.type === 'escolha' && (
            <label className="briefing-field">
              <span>Opções (uma por linha)</span>
              <textarea
                rows={3}
                value={(question.options || []).join('\n')}
                onChange={event =>
                  update(question.id, { options: event.target.value.split('\n') })
                }
                placeholder={'Opção 1\nOpção 2'}
              />
            </label>
          )}
        </div>
      ))}
      <button
        type="button"
        className="ghost-button briefing-add-question"
        onClick={() => onChange([...questions, emptyQuestion()])}
      >
        + Adicionar pergunta
      </button>
    </div>
  )
}

function Briefings({ briefings, clients, leads, onChangeBriefings, onRefresh, onGoNotes }) {
  const { toast } = useFeedback()
  const [filter, setFilter] = useState('todas')
  const [refreshing, setRefreshing] = useState(false)
  const [creating, setCreating] = useState(false)
  const [expandedId, setExpandedId] = useState('')
  // Formulário de criação
  const [formOpen, setFormOpen] = useState(false)
  const [target, setTarget] = useState('') // 'client:ID' | 'lead:ID' | ''
  const [serviceId, setServiceId] = useState('social-media')
  const [title, setTitle] = useState('')
  const [expiry, setExpiry] = useState('30')
  const [questions, setQuestions] = useState(() => defaultQuestions('social-media'))
  const [link, setLink] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  const sorted = useMemo(() => sortBriefings(briefings), [briefings])
  const visible = sorted.filter(
    briefing => filter === 'todas' || briefingDisplayStatus(briefing) === filter,
  )
  const unseen = unseenBriefings(briefings).length

  async function refresh(showToast = true) {
    if (!onRefresh || refreshing) return
    setRefreshing(true)
    try {
      const found = await onRefresh()
      if (showToast) {
        toast(
          found > 0
            ? `${found} briefing(s) respondido(s) — confere abaixo.`
            : 'Nenhuma resposta nova por enquanto.',
        )
      }
    } catch {
      if (showToast) toast('Não consegui atualizar agora. Confere a conexão e tenta de novo.')
    } finally {
      setRefreshing(false)
    }
  }

  useEffect(() => {
    ;(async () => {
      try {
        await onRefresh?.()
      } catch {
        /* silencioso na abertura; o botão avisa se falhar */
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function changeService(nextServiceId) {
    setServiceId(nextServiceId)
    setQuestions(defaultQuestions(nextServiceId))
    setLink('')
  }

  async function create() {
    if (creating || link) return
    const clean = sanitizeQuestions(questions)
    if (clean.length === 0) {
      setError('Deixa pelo menos uma pergunta preenchida antes de gerar o link.')
      return
    }
    setCreating(true)
    setError('')
    try {
      const [kind, id] = target.split(':')
      const client = kind === 'client' ? clients.find(item => item.id === id) : null
      const lead = kind === 'lead' ? leads.find(item => item.id === id) : null
      const token = generateToken()
      const tokenHash = await hashToken(token)
      const briefing = buildBriefing({
        client,
        lead,
        serviceId,
        title,
        questions: clean,
        tokenHash,
        expiresAt: expiryFromOption(expiry),
      })
      onChangeBriefings([briefing, ...briefings])
      setLink(briefingLink(token))
      toast('Link de briefing gerado — copia e manda pro cliente.')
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
      toast('Link do briefing copiado — manda no WhatsApp do cliente.')
    } catch {
      setError('Não consegui copiar automaticamente — seleciona o link e copia manualmente.')
    }
  }

  function resetForm() {
    setLink('')
    setCopied(false)
    setError('')
    setTitle('')
    setQuestions(defaultQuestions(serviceId))
  }

  function revoke(briefing) {
    if (
      !window.confirm(
        `Revogar o link de briefing de "${briefing.clientName}"? Quem abrir depois disso vê "link indisponível" e não consegue responder.`,
      )
    ) {
      return
    }
    onChangeBriefings(
      briefings.map(item =>
        item.id === briefing.id
          ? { ...item, revoked: true, updatedAt: new Date().toISOString() }
          : item,
      ),
    )
    toast('Link revogado. Se precisar, cria um briefing novo.')
  }

  function markSeen(briefing) {
    onChangeBriefings(
      briefings.map(item =>
        item.id === briefing.id
          ? { ...item, seenAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
          : item,
      ),
    )
  }

  function remove(briefing) {
    if (
      !window.confirm(
        `Excluir o briefing de "${briefing.clientName}"? O link para de funcionar e o registro sai daqui (a nota com as respostas continua em Notas).`,
      )
    ) {
      return
    }
    onChangeBriefings(briefings.filter(item => item.id !== briefing.id))
    toast('Briefing excluído.')
  }

  return (
    <motion.div
      className="page-content briefings-page"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      <motion.section className="welcome" variants={riseItem}>
        <div>
          <div className="eyebrow">CLIENTE · BRIEFING</div>
          <h1>Briefings.</h1>
          <p>
            Link de perguntas por serviço: o cliente responde sem login, uma vez, e a resposta
            cai aqui e vira nota.
            {unseen > 0 ? ` ${unseen} resposta(s) nova(s) esperando você.` : ''}
          </p>
        </div>
        <div className="briefing-welcome-actions">
          <motion.button
            type="button"
            className="ghost-button"
            disabled={refreshing}
            onClick={() => refresh(true)}
            whileTap={{ scale: 0.98 }}
          >
            {refreshing ? 'Atualizando…' : '↻ Atualizar respostas'}
          </motion.button>
          <motion.button
            type="button"
            className="primary-button"
            onClick={() => {
              resetForm()
              setFormOpen(open => !open)
            }}
            whileTap={{ scale: 0.98 }}
          >
            <span>+</span> Novo briefing
          </motion.button>
        </div>
      </motion.section>

      {formOpen && (
        <motion.section className="briefing-form" variants={riseItem}>
          <div className="eyebrow">NOVO LINK DE BRIEFING</div>
          <h2>{link ? 'Link pronto.' : `Briefing de ${briefingService(serviceId).label}`}</h2>
          {error && (
            <div className="briefing-error" role="alert">
              {error}
            </div>
          )}
          {link ? (
            <>
              <p className="briefing-note">
                Copia e manda pro cliente. O link <strong>não pode ser mostrado de novo</strong>{' '}
                depois (só o hash fica guardado) — perdeu, gera outro e revoga este.
              </p>
              <label className="briefing-field">
                <span>Link público (sem login)</span>
                <input readOnly value={link} onFocus={event => event.target.select()} />
              </label>
              <div className="briefing-form-actions">
                <button type="button" className="ghost-button" onClick={resetForm}>
                  Criar outro
                </button>
                <button type="button" className="primary-button" onClick={copyLink}>
                  {copied ? 'Copiado ✓' : 'Copiar link'}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="briefing-form-grid">
                <label className="briefing-field">
                  <span>Para quem? (cliente ou lead)</span>
                  <select value={target} onChange={event => setTarget(event.target.value)}>
                    <option value="">Avulso (sem vínculo)</option>
                    {clients.length > 0 && (
                      <optgroup label="Clientes">
                        {clients.map(client => (
                          <option key={client.id} value={`client:${client.id}`}>
                            {client.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {leads.length > 0 && (
                      <optgroup label="Leads">
                        {leads.map(lead => (
                          <option key={lead.id} value={`lead:${lead.id}`}>
                            {lead.name} · {lead.stage}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </label>
                <label className="briefing-field">
                  <span>Serviço</span>
                  <select value={serviceId} onChange={event => changeService(event.target.value)}>
                    {BRIEFING_SERVICES.map(service => (
                      <option key={service.id} value={service.id}>
                        {service.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="briefing-field">
                  <span>Título (opcional)</span>
                  <input
                    value={title}
                    onChange={event => setTitle(event.target.value)}
                    placeholder={`Briefing — ${briefingService(serviceId).label}`}
                  />
                </label>
                <label className="briefing-field">
                  <span>Validade do link</span>
                  <select value={expiry} onChange={event => setExpiry(event.target.value)}>
                    {EXPIRY_OPTIONS.map(option => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <p className="briefing-note">
                Perguntas pré-preenchidas do serviço — edita, remove, reordena e adiciona o que
                fizer sentido pra esse cliente. Trocar o serviço recarrega as perguntas padrão.
              </p>
              <QuestionEditor questions={questions} onChange={setQuestions} />
              <div className="briefing-form-actions">
                <button type="button" className="ghost-button" onClick={() => setFormOpen(false)}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="primary-button"
                  disabled={creating}
                  onClick={create}
                >
                  {creating ? 'Gerando…' : 'Gerar link do briefing'}
                </button>
              </div>
            </>
          )}
        </motion.section>
      )}

      <motion.div className="briefing-filters" variants={riseItem} role="tablist" aria-label="Filtrar briefings">
        {[
          ['todas', 'Todos'],
          ['aguardando', 'Aguardando'],
          ['respondido', 'Respondidos'],
          ['expirado', 'Expirados'],
          ['revogado', 'Revogados'],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={filter === value}
            className={`briefing-filter ${filter === value ? 'active' : ''}`}
            onClick={() => setFilter(value)}
          >
            {label}
          </button>
        ))}
      </motion.div>

      {visible.length === 0 ? (
        <motion.div className="empty-state" variants={riseItem}>
          <h3>{sorted.length === 0 ? 'Nenhum briefing ainda.' : 'Nada neste filtro.'}</h3>
          <p>
            {sorted.length === 0
              ? 'Clica em "Novo briefing", escolhe cliente/lead e serviço, ajusta as perguntas e manda o link. O cliente responde pelo celular, sem login — e você recebe tudo organizado aqui e em Notas.'
              : 'Troca o filtro para ver os outros briefings.'}
          </p>
        </motion.div>
      ) : (
        <motion.div className="briefing-list" variants={staggerContainer}>
          {visible.map(briefing => {
            const status = briefingDisplayStatus(briefing)
            const isNew = briefing.status === 'respondido' && !briefing.seenAt
            const expanded = expandedId === briefing.id
            return (
              <motion.article
                key={briefing.id}
                className={`briefing-card ${isNew ? 'is-new' : ''}`}
                variants={riseItem}
              >
                <div className="briefing-card-head">
                  <div className="briefing-card-title">
                    <strong>{briefing.title}</strong>
                    <small>
                      {briefing.clientName} · {briefing.serviceLabel} ·{' '}
                      {briefing.questions?.length || 0} pergunta(s)
                    </small>
                  </div>
                  <BriefingStatusChip briefing={briefing} />
                  {isNew && <span className="briefing-new-badge">NOVA</span>}
                </div>
                <div className="briefing-card-meta">
                  <span>Gerado em {formatWhen(briefing.createdAt)}</span>
                  <span>
                    {briefing.expiresAt
                      ? `Expira em ${formatWhen(briefing.expiresAt)}`
                      : 'Sem expiração'}
                  </span>
                  {briefing.response && (
                    <span>
                      Respondido em {formatWhen(briefing.response.respondedAt)}
                      {briefing.response.name ? ` por ${briefing.response.name}` : ''}
                    </span>
                  )}
                </div>

                {expanded && briefing.response && (
                  <div className="briefing-answers">
                    {(briefing.questions || []).map(question => (
                      <div className="briefing-answer" key={question.id}>
                        <strong>{question.label}</strong>
                        <p>{String(briefing.response.answers?.[question.id] || '').trim() || '(sem resposta)'}</p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="briefing-card-actions">
                  {briefing.response && (
                    <button
                      type="button"
                      className="ghost-button"
                      onClick={() => setExpandedId(expanded ? '' : briefing.id)}
                    >
                      {expanded ? 'Esconder respostas' : 'Ver respostas'}
                    </button>
                  )}
                  {briefing.response && onGoNotes && (
                    <button type="button" className="ghost-button" onClick={onGoNotes}>
                      Abrir em Notas
                    </button>
                  )}
                  {isNew && (
                    <button type="button" className="ghost-button" onClick={() => markSeen(briefing)}>
                      Marcar como vista
                    </button>
                  )}
                  {status === 'aguardando' && (
                    <button
                      type="button"
                      className="ghost-button danger"
                      onClick={() => revoke(briefing)}
                    >
                      Revogar link
                    </button>
                  )}
                  <button
                    type="button"
                    className="ghost-button danger"
                    onClick={() => remove(briefing)}
                  >
                    Excluir registro
                  </button>
                </div>
                {status === 'aguardando' && (
                  <p className="briefing-note">
                    O link não pode ser mostrado de novo (só o hash fica guardado). Perdeu? Revoga
                    este e cria um briefing novo.
                  </p>
                )}
              </motion.article>
            )
          })}
        </motion.div>
      )}
    </motion.div>
  )
}

export default Briefings
