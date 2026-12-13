import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import './PublicApproval.css'
import SlidePreview from './SlidePreview'
import { COMMENT_MAX, NAME_MAX } from './approvals'

/* Página pública de aprovação (v14) — abre pelo link #/aprovar/TOKEN,
   SEM login e antes de qualquer tela do Studio.
   Ela só conversa com duas funções RPC do banco:
   - get_approval(token): devolve título/cliente/slides congelados, ou
     nada (token errado, expirado ou revogado = mesma tela genérica,
     sem revelar se o link existiu).
   - respond_approval(token, decisão, comentário, nome): grava a
     resposta UMA única vez; segunda tentativa é recusada no banco.
   Nenhuma leitura direta de tabela acontece aqui. */

/* Confete discreto (v17) quando aprova — respeita reduced-motion. */
function ApprovalConfetti() {
  const reduced = useReducedMotion()
  if (reduced) return null
  const pieces = Array.from({ length: 36 }, (_, i) => {
    const angle = -Math.PI / 2 + ((i * 37) % 100) / 100 * 1.1 - 0.55
    const power = 110 + ((i * 53) % 80)
    return { id: i, x: Math.cos(angle) * power, peak: Math.sin(angle) * power,
      rotate: ((i * 71) % 360) - 180, size: 5 + (i % 4) * 2,
      color: ['#d8ff3e', '#f2f0eb', '#8a8782'][i % 3], delay: (i % 8) * 0.02 }
  })
  return (
    <div className="public-confetti" aria-hidden="true">
      {pieces.map(piece => (
        <motion.span key={piece.id} className="public-confetti-piece"
          style={{ width: piece.size, height: piece.size * 0.5, background: piece.color }}
          initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
          animate={{ x: piece.x, y: [0, piece.peak, piece.peak + 240], rotate: piece.rotate, opacity: [1, 1, 0] }}
          transition={{ duration: 1.2, delay: piece.delay, ease: [0.16, 0.84, 0.44, 1], times: [0, 0.45, 1] }} />
      ))}
    </div>
  )
}

function PublicApproval({ supabase, token }) {
  // carregando | pronto | respondido | indisponivel | erro
  const [phase, setPhase] = useState('carregando')
  const [data, setData] = useState(null)
  const [decision, setDecision] = useState('')
  const [comment, setComment] = useState('')
  const [name, setName] = useState('')
  const [sending, setSending] = useState(false)
  const [formError, setFormError] = useState('')

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const { data: result, error } = await supabase.rpc('get_approval', {
          p_token: token,
        })
        if (cancelled) return
        if (error) {
          setPhase('erro')
          return
        }
        if (!result) {
          setPhase('indisponivel')
          return
        }
        setData(result)
        setPhase(result.status === 'aguardando' ? 'pronto' : 'respondido')
      } catch {
        if (!cancelled) setPhase('erro')
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [supabase, token])

  async function submit(event) {
    event.preventDefault()
    if (sending) return
    if (!decision) {
      setFormError('Escolhe Aprovar ou Pedir ajuste para enviar.')
      return
    }
    if (decision === 'ajuste' && !comment.trim()) {
      setFormError('Conta no comentário o que precisa ajustar — assim a correção vem certa.')
      return
    }
    setFormError('')
    setSending(true)
    try {
      const { data: result, error } = await supabase.rpc('respond_approval', {
        p_token: token,
        p_decision: decision,
        p_comment: comment.trim().slice(0, COMMENT_MAX),
        p_name: name.trim().slice(0, NAME_MAX),
      })
      if (error || !result?.ok) {
        if (result?.error === 'ja_respondido') {
          setData(current => ({
            ...current,
            status: result.status || current?.status,
            response: current?.response || {
              decision: result.status,
              comment: '',
              name: '',
              respondedAt: result.respondedAt || null,
            },
          }))
          setPhase('respondido')
        } else if (result?.error === 'indisponivel') {
          setPhase('indisponivel')
        } else {
          setFormError('Não consegui enviar agora. Confere a conexão e tenta de novo.')
        }
        return
      }
      setData(current => ({
        ...current,
        status: result.status,
        response: {
          decision: result.status,
          comment: comment.trim(),
          name: name.trim(),
          respondedAt: result.respondedAt || new Date().toISOString(),
        },
      }))
      setPhase('respondido')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch {
      setFormError('Não consegui enviar agora. Confere a conexão e tenta de novo.')
    } finally {
      setSending(false)
    }
  }

  const slides = data?.snapshot?.slides || []
  const identity = data?.snapshot?.identity || null
  const client = data?.snapshot?.client || { name: data?.clientName || '', instagram: '' }
  const responded = data?.response

  return (
    <div className="public-approval">
      <header className="public-approval-top">
        <img src={`${import.meta.env.BASE_URL}favicon.png`} alt="" aria-hidden="true" />
        <div>
          <strong>MB DESIGN</strong>
          <small>APROVAÇÃO DE CONTEÚDO</small>
        </div>
      </header>

      <main className="public-approval-main">
        {phase === 'carregando' && (
          <motion.div className="public-approval-state" role="status" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
            <div className="eyebrow">UM INSTANTE</div>
            <h1>Carregando seu carrossel…</h1>
          </motion.div>
        )}

        {phase === 'indisponivel' && (
          <motion.div className="public-approval-state" role="alert" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
            <div className="eyebrow">LINK INDISPONÍVEL</div>
            <h1>Este link não está mais ativo.</h1>
            <p>
              Ele pode ter expirado, sido revogado ou o endereço pode estar incompleto. Pede um
              link novo para quem te enviou — leva um minuto para gerar outro.
            </p>
          </motion.div>
        )}

        {phase === 'erro' && (
          <motion.div className="public-approval-state" role="alert" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
            <div className="eyebrow">ALGO TRAVOU</div>
            <h1>Não consegui carregar agora.</h1>
            <p>Confere sua conexão e recarrega a página. Se continuar, avisa quem te mandou o link.</p>
            <button type="button" className="primary-button" onClick={() => window.location.reload()}>
              Recarregar
            </button>
          </motion.div>
        )}

        {(phase === 'pronto' || phase === 'respondido') && data && (
          <>
            <motion.section className="public-approval-heading" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 280, damping: 28 }}>
              <div className="eyebrow">
                {data.clientName ? `PARA ${String(data.clientName).toUpperCase()} · ` : ''}
                {slides.length} SLIDE{slides.length === 1 ? '' : 'S'}
              </div>
              <h1>{data.title || 'Carrossel para aprovação'}</h1>
              <p>
                {phase === 'pronto'
                  ? 'Passa os slides, confere texto e visual, e responde no final: aprovar ou pedir ajuste. A resposta é única por este link.'
                  : 'Resposta registrada. Obrigado!'}
              </p>
            </motion.section>

            {phase === 'respondido' && (
              <motion.section
                className={`public-approval-done ${data.status === 'aprovado' ? 'is-approved' : 'is-adjust'}`}
                role="status"
                initial={{ opacity: 0, scale: 0.95, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              >
                {data.status === 'aprovado' && <ApprovalConfetti />}
                <strong>
                  {data.status === 'aprovado' ? '✓ Aprovado' : '✎ Ajuste pedido'}
                  {responded?.name ? ` por ${responded.name}` : ''}
                </strong>
                <span>
                  {responded?.respondedAt
                    ? `Registrado em ${new Date(responded.respondedAt).toLocaleString('pt-BR')}. `
                    : ''}
                  Este link já foi respondido e não aceita outra resposta — se precisar mudar
                  algo, fala com a MB Design que um link novo é gerado.
                </span>
                {responded?.comment?.trim() && (
                  <blockquote>“{responded.comment.trim()}”</blockquote>
                )}
              </motion.section>
            )}

            <section className="public-approval-slides" aria-label="Slides do carrossel">
              {slides.map((slide, index) => (
                <motion.figure
                  key={slide.id || index}
                  className="public-approval-slide"
                  initial={{ opacity: 0, y: 36, scale: 0.98 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ type: 'spring', stiffness: 240, damping: 28 }}
                >
                  <SlidePreview
                    slide={slide}
                    client={client}
                    identity={identity}
                    index={index}
                    total={slides.length}
                  />
                  <figcaption>
                    {String(index + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
                    {slide.type ? ` · ${slide.type}` : ''}
                  </figcaption>
                </motion.figure>
              ))}
            </section>

            {data.snapshot?.caption?.trim() && (
              <section className="public-approval-caption">
                <div className="eyebrow">LEGENDA DO POST</div>
                <p>{data.snapshot.caption}</p>
              </section>
            )}

            {phase === 'pronto' && (
              <motion.form className="public-approval-form" onSubmit={submit} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ type: 'spring', stiffness: 260, damping: 28 }}>
                <h2>Sua resposta</h2>
                <div className="public-approval-choices" role="radiogroup" aria-label="Decisão">
                  <motion.button
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.97 }}
                    role="radio"
                    aria-checked={decision === 'aprovado'}
                    className={`public-approval-choice is-approve ${decision === 'aprovado' ? 'selected' : ''}`}
                    onClick={() => setDecision('aprovado')}
                  >
                    <strong>✓ Aprovar</strong>
                    <small>Está pronto para postar</small>
                  </motion.button>
                  <motion.button
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.97 }}
                    role="radio"
                    aria-checked={decision === 'ajuste'}
                    className={`public-approval-choice is-adjust ${decision === 'ajuste' ? 'selected' : ''}`}
                    onClick={() => setDecision('ajuste')}
                  >
                    <strong>✎ Pedir ajuste</strong>
                    <small>Precisa corrigir algo</small>
                  </motion.button>
                </div>

                <label className="public-approval-field">
                  {decision === 'ajuste'
                    ? 'O que precisa ajustar? (obrigatório)'
                    : 'Comentário (opcional)'}
                  <textarea
                    value={comment}
                    maxLength={COMMENT_MAX}
                    rows={4}
                    placeholder={
                      decision === 'ajuste'
                        ? 'Ex.: trocar o título do slide 2, o preço certo é R$ …'
                        : 'Ex.: aprovado, pode postar na quinta.'
                    }
                    onChange={event => setComment(event.target.value)}
                  />
                  <small>
                    {comment.length}/{COMMENT_MAX}
                  </small>
                </label>

                <label className="public-approval-field">
                  Seu nome (opcional)
                  <input
                    type="text"
                    value={name}
                    maxLength={NAME_MAX}
                    autoComplete="name"
                    placeholder="Quem está aprovando?"
                    onChange={event => setName(event.target.value)}
                  />
                </label>

                {formError && (
                  <div className="approval-error" role="alert">
                    {formError}
                  </div>
                )}

                <motion.button type="submit" className="primary-button public-approval-submit" disabled={sending}
                  whileHover={sending ? undefined : { y: -2 }} whileTap={sending ? undefined : { scale: 0.97 }}>
                  {sending ? 'Enviando…' : decision === 'aprovado' ? '✓ Enviar aprovação' : 'Enviar resposta'}
                </motion.button>
                <p className="public-approval-fineprint">
                  A resposta é registrada uma única vez por este link, com data e hora.
                </p>
              </motion.form>
            )}
          </>
        )}
      </main>

      <footer className="public-approval-footer">
        MB CAROUSEL STUDIO · APROVAÇÃO SEGURA POR LINK
      </footer>
    </div>
  )
}

export default PublicApproval
