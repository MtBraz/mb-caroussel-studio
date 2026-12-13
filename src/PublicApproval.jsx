import { useEffect, useState } from 'react'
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
          <div className="public-approval-state" role="status">
            <div className="eyebrow">UM INSTANTE</div>
            <h1>Carregando seu carrossel…</h1>
          </div>
        )}

        {phase === 'indisponivel' && (
          <div className="public-approval-state" role="alert">
            <div className="eyebrow">LINK INDISPONÍVEL</div>
            <h1>Este link não está mais ativo.</h1>
            <p>
              Ele pode ter expirado, sido revogado ou o endereço pode estar incompleto. Pede um
              link novo para quem te enviou — leva um minuto para gerar outro.
            </p>
          </div>
        )}

        {phase === 'erro' && (
          <div className="public-approval-state" role="alert">
            <div className="eyebrow">ALGO TRAVOU</div>
            <h1>Não consegui carregar agora.</h1>
            <p>Confere sua conexão e recarrega a página. Se continuar, avisa quem te mandou o link.</p>
            <button type="button" className="primary-button" onClick={() => window.location.reload()}>
              Recarregar
            </button>
          </div>
        )}

        {(phase === 'pronto' || phase === 'respondido') && data && (
          <>
            <section className="public-approval-heading">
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
            </section>

            {phase === 'respondido' && (
              <section
                className={`public-approval-done ${data.status === 'aprovado' ? 'is-approved' : 'is-adjust'}`}
                role="status"
              >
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
              </section>
            )}

            <section className="public-approval-slides" aria-label="Slides do carrossel">
              {slides.map((slide, index) => (
                <figure key={slide.id || index} className="public-approval-slide">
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
                </figure>
              ))}
            </section>

            {data.snapshot?.caption?.trim() && (
              <section className="public-approval-caption">
                <div className="eyebrow">LEGENDA DO POST</div>
                <p>{data.snapshot.caption}</p>
              </section>
            )}

            {phase === 'pronto' && (
              <form className="public-approval-form" onSubmit={submit}>
                <h2>Sua resposta</h2>
                <div className="public-approval-choices" role="radiogroup" aria-label="Decisão">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={decision === 'aprovado'}
                    className={`public-approval-choice is-approve ${decision === 'aprovado' ? 'selected' : ''}`}
                    onClick={() => setDecision('aprovado')}
                  >
                    <strong>✓ Aprovar</strong>
                    <small>Está pronto para postar</small>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={decision === 'ajuste'}
                    className={`public-approval-choice is-adjust ${decision === 'ajuste' ? 'selected' : ''}`}
                    onClick={() => setDecision('ajuste')}
                  >
                    <strong>✎ Pedir ajuste</strong>
                    <small>Precisa corrigir algo</small>
                  </button>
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

                <button type="submit" className="primary-button public-approval-submit" disabled={sending}>
                  {sending ? 'Enviando…' : 'Enviar resposta'}
                </button>
                <p className="public-approval-fineprint">
                  A resposta é registrada uma única vez por este link, com data e hora.
                </p>
              </form>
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
