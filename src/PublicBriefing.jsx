import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import './PublicBriefing.css'
import { ANSWER_MAX, validateAnswers } from './briefings'

/* Página pública do briefing (v21) — abre pelo link #/briefing/TOKEN,
   SEM login e antes de qualquer tela do Studio.
   Só conversa com duas funções RPC do banco:
   - get_briefing(token): título/serviço/perguntas, ou nada (token
     errado, expirado ou revogado = mesma tela genérica).
   - submit_briefing(token, respostas, nome): grava UMA única vez;
     segunda tentativa é recusada no banco.
   Nenhuma leitura direta de tabela acontece aqui. */

function PublicBriefing({ supabase, token }) {
  // carregando | pronto | respondido | indisponivel | erro
  const [phase, setPhase] = useState('carregando')
  const [data, setData] = useState(null)
  const [answers, setAnswers] = useState({})
  const [name, setName] = useState('')
  const [sending, setSending] = useState(false)
  const [formError, setFormError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const { data: result, error } = await supabase.rpc('get_briefing', {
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
        setPhase(result.status === 'respondido' ? 'respondido' : 'pronto')
      } catch {
        if (!cancelled) setPhase('erro')
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [supabase, token])

  const questions = data?.questions || []
  const answeredCount = questions.filter(
    question => String(answers[question.id] || '').trim(),
  ).length

  async function submit(event) {
    event.preventDefault()
    if (sending) return
    const errors = validateAnswers(questions, answers)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      setFormError('Falta responder as perguntas obrigatórias marcadas abaixo.')
      document
        .querySelector('.public-briefing-field.has-error')
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    setFormError('')
    setSending(true)
    try {
      const cleanAnswers = {}
      for (const question of questions) {
        cleanAnswers[question.id] = String(answers[question.id] || '').trim().slice(0, ANSWER_MAX)
      }
      const { data: result, error } = await supabase.rpc('submit_briefing', {
        p_token: token,
        p_answers: cleanAnswers,
        p_name: name.trim().slice(0, 80),
      })
      if (error || !result?.ok) {
        if (result?.error === 'ja_respondido') {
          setPhase('respondido')
        } else if (result?.error === 'indisponivel') {
          setPhase('indisponivel')
        } else {
          setFormError('Não consegui enviar agora. Confere a conexão e tenta de novo.')
        }
        return
      }
      setData(current => ({ ...current, status: 'respondido', respondedAt: result.respondedAt }))
      setPhase('respondido')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch {
      setFormError('Não consegui enviar agora. Confere a conexão e tenta de novo.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="public-briefing">
      <header className="public-briefing-top">
        <img src={`${import.meta.env.BASE_URL}favicon.png`} alt="" aria-hidden="true" />
        <div>
          <strong>MB DESIGN</strong>
          <small>BRIEFING DO PROJETO</small>
        </div>
      </header>

      <main className="public-briefing-main">
        {phase === 'carregando' && (
          <motion.div className="public-briefing-state" role="status" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
            <div className="eyebrow">UM INSTANTE</div>
            <h1>Carregando seu briefing…</h1>
          </motion.div>
        )}

        {phase === 'indisponivel' && (
          <motion.div className="public-briefing-state" role="alert" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
            <div className="eyebrow">LINK INDISPONÍVEL</div>
            <h1>Este link não está mais ativo.</h1>
            <p>
              Ele pode ter expirado, sido revogado ou o endereço pode estar incompleto. Pede um
              link novo para quem te enviou — leva um minuto para gerar outro.
            </p>
          </motion.div>
        )}

        {phase === 'erro' && (
          <motion.div className="public-briefing-state" role="alert" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
            <div className="eyebrow">ALGO TRAVOU</div>
            <h1>Não consegui carregar agora.</h1>
            <p>Confere sua conexão e recarrega a página. Se continuar, avisa quem te mandou o link.</p>
            <button type="button" className="primary-button" onClick={() => window.location.reload()}>
              Recarregar
            </button>
          </motion.div>
        )}

        {phase === 'respondido' && data && (
          <motion.section className="public-briefing-done" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 280, damping: 28 }}>
            <div className="eyebrow">BRIEFING RECEBIDO</div>
            <h1>Obrigado! ✓</h1>
            <p>
              Suas respostas de <strong>{data.title || 'briefing'}</strong> já chegaram. A gente
              usa isso pra montar a proposta certa pro seu projeto — qualquer dúvida, chama no
              WhatsApp.
            </p>
            <p className="public-briefing-note">
              Este link já foi respondido e não aceita uma segunda resposta. Precisa corrigir
              algo? Avisa quem te enviou que ele gera um link novo.
            </p>
          </motion.section>
        )}

        {phase === 'pronto' && data && (
          <>
            <motion.section className="public-briefing-heading" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 280, damping: 28 }}>
              <div className="eyebrow">
                {data.clientName ? `PARA ${String(data.clientName).toUpperCase()} · ` : ''}
                {data.serviceLabel ? `${String(data.serviceLabel).toUpperCase()} · ` : ''}
                {questions.length} PERGUNTA{questions.length === 1 ? '' : 'S'}
              </div>
              <h1>{data.title || 'Briefing do projeto'}</h1>
              <p>
                Responde com calma, do seu jeito — não tem resposta errada. Quanto mais detalhe,
                melhor a proposta. A resposta é única por este link.
              </p>
              <div className="public-briefing-progress" aria-hidden="true">
                <span
                  style={{
                    width: questions.length ? `${(answeredCount / questions.length) * 100}%` : '0%',
                  }}
                />
              </div>
              <small className="public-briefing-progress-label">
                {answeredCount} de {questions.length} respondida(s)
              </small>
            </motion.section>

            <form className="public-briefing-form" onSubmit={submit} noValidate>
              {questions.map((question, index) => (
                <div
                  key={question.id}
                  className={`public-briefing-field ${fieldErrors[question.id] ? 'has-error' : ''}`}
                >
                  <span className="public-briefing-question">
                    <span className="public-briefing-num">{String(index + 1).padStart(2, '0')}</span>
                    {question.label}
                    {question.required && <span className="public-briefing-required"> *</span>}
                  </span>
                  {question.type === 'escolha' ? (
                    <div className="public-briefing-options" role="radiogroup" aria-label={question.label}>
                      {(question.options || []).map(option => (
                        <button
                          key={option}
                          type="button"
                          role="radio"
                          aria-checked={answers[question.id] === option}
                          className={`public-briefing-option ${answers[question.id] === option ? 'selected' : ''}`}
                          onClick={() => {
                            setAnswers(current => ({ ...current, [question.id]: option }))
                            setFieldErrors(current => ({ ...current, [question.id]: '' }))
                          }}
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                  ) : question.type === 'curta' ? (
                    <input
                      value={answers[question.id] || ''}
                      maxLength={ANSWER_MAX}
                      onChange={event =>
                        setAnswers(current => ({ ...current, [question.id]: event.target.value }))
                      }
                      placeholder="Sua resposta…"
                      aria-label={question.label}
                    />
                  ) : (
                    <textarea
                      rows={4}
                      value={answers[question.id] || ''}
                      maxLength={ANSWER_MAX}
                      onChange={event =>
                        setAnswers(current => ({ ...current, [question.id]: event.target.value }))
                      }
                      placeholder="Sua resposta…"
                      aria-label={question.label}
                    />
                  )}
                  {fieldErrors[question.id] && (
                    <span className="public-briefing-field-error" role="alert">
                      {fieldErrors[question.id]}
                    </span>
                  )}
                </div>
              ))}

              <label className="public-briefing-field">
                <span className="public-briefing-question">Seu nome (pra gente saber quem respondeu)</span>
                <input
                  value={name}
                  maxLength={80}
                  autoComplete="name"
                  onChange={event => setName(event.target.value)}
                  placeholder="Nome e sobrenome"
                />
              </label>

              {formError && (
                <div className="public-briefing-error" role="alert">
                  {formError}
                </div>
              )}

              <button type="submit" className="primary-button public-briefing-submit" disabled={sending}>
                {sending ? 'Enviando…' : 'Enviar briefing ✓'}
              </button>
              <p className="public-briefing-note">
                Ao enviar, suas respostas vão direto pra MB Design. Sem cadastro, sem senha.
              </p>
            </form>
          </>
        )}
      </main>

      <footer className="public-briefing-footer">
        MB DESIGN E DESENVOLVIMENTO · BRIEFING SEGURO, SEM LOGIN
      </footer>
    </div>
  )
}

export default PublicBriefing
