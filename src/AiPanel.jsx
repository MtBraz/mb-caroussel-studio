import { useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import './AiPanel.css'
import {
  AI_MODEL,
  NICHES,
  PILLARS,
  TONES,
  analyzeCover,
  buildAiPrompt,
  callAiApi,
  detectNiche,
  generateCaption,
  generateCarousel,
  generateHooks,
  getAiKey,
  improveSlideText,
  noteToCarousel,
  parseAiCarousel,
  parseAiLines,
  parseAiSlidePatch,
  plainText,
  reelScript,
  reelScriptToText,
  rewriteSlideTone,
  slidesToText,
  suggestCtaKeywords,
  summarizeToSlides,
  titleVariations,
  weekIdeas,
} from './ai'

const TOOLS = [
  { value: 'roteiro', label: 'Roteiro por tema', hint: 'Carrossel completo a partir de um tema' },
  { value: 'melhorar', label: 'Melhorar slide', hint: 'Enxuga e destaca o slide escolhido' },
  { value: 'ganchos', label: 'Ganchos por nicho', hint: 'Capas que param o scroll' },
  { value: 'legenda', label: 'Legenda pronta', hint: 'CTA com palavra-chave + hashtags' },
  { value: 'semana', label: 'Ideias da semana', hint: '7 dias de conteúdo por pilar' },
  { value: 'tom', label: 'Reescrever tom', hint: 'Direto, engraçado ou premium' },
  { value: 'resumo', label: 'Resumir em slides', hint: 'Texto longo vira carrossel' },
  { value: 'nota', label: 'Nota → carrossel', hint: 'Briefing/ideia vira roteiro' },
  { value: 'palavra', label: 'Palavra-chave CTA', hint: 'O que pedir nos comentários' },
  { value: 'capa', label: 'Analisar capa', hint: 'Nota de impacto 0–100 com motivos' },
  { value: 'titulos', label: 'Variações de título', hint: 'Outras versões do mesmo gancho' },
  { value: 'reel', label: 'Roteiro de Reel', hint: 'Falas, tempos e texto na tela' },
]

function AiPanel({ project, client, notes, onApplySlides, onUpdateSlide, onClose, toast }) {
  const slides = project?.slides || []
  const [tool, setTool] = useState('roteiro')
  const [theme, setTheme] = useState(project?.title || '')
  const [niche, setNiche] = useState(() => detectNiche(client))
  const [pillar, setPillar] = useState('autoridade')
  const [tone, setTone] = useState('direto')
  const [slideCount, setSlideCount] = useState(7)
  const [duration, setDuration] = useState(45)
  const [keyword, setKeyword] = useState('')
  const [text, setText] = useState('')
  const [noteId, setNoteId] = useState('')
  const [targetIndex, setTargetIndex] = useState(0)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [engineUsed, setEngineUsed] = useState('')
  const [hasKey] = useState(() => getAiKey().length >= 8)

  const targetSlide = slides[Math.min(targetIndex, Math.max(slides.length - 1, 0))] || null
  const availableNotes = useMemo(() => {
    const list = Array.isArray(notes) ? notes : []
    const mine = client ? list.filter(note => !note.clientId || note.clientId === client.id) : list
    return mine.slice(0, 30)
  }, [notes, client])
  const selectedNote = availableNotes.find(note => note.id === noteId) || null

  useEffect(() => {
    const onKey = event => {
      if (event.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function say(message) {
    if (toast) toast(message)
    else setNotice(message)
  }

  async function copy(value, label = 'Texto') {
    try {
      await navigator.clipboard.writeText(value)
      say(`${label} copiado.`)
    } catch {
      setNotice('Não consegui copiar automaticamente — selecione o texto e copie manualmente.')
    }
  }

  /* Resultado do motor local — sempre calculado; é o padrão sem chave e
     o fallback se a API da chave própria falhar. */
  function localResult() {
    switch (tool) {
      case 'roteiro': {
        const built = generateCarousel({ theme, niche, pillar, client, slideCount, keyword })
        return { kind: 'slides', slides: built.slides, caption: built.caption, keyword: built.keyword }
      }
      case 'melhorar': {
        if (!targetSlide) return { kind: 'empty', message: 'Este projeto ainda não tem slide pra melhorar.' }
        const improved = improveSlideText(targetSlide, { niche })
        return { kind: 'patch', index: targetIndex, patch: improved, changes: improved.changes }
      }
      case 'ganchos':
        return {
          kind: 'lines',
          lines: generateHooks({ niche, theme, pillar, count: 10 }).map(hook => ({
            text: hook,
            actionLabel: 'Usar na capa',
            action: () => applyPatch(0, { title: hook }, 'Gancho aplicado na capa.'),
          })),
        }
      case 'legenda':
        return {
          kind: 'text',
          title: 'Legenda pronta',
          text: generateCaption({ project, client, niche, keyword, theme }),
        }
      case 'semana':
        return {
          kind: 'lines',
          lines: weekIdeas({ niche, client, theme }).map(idea => ({
            text: `${idea.day} · ${idea.format} · ${idea.pillarLabel} — ${idea.idea} Gancho: "${idea.hook}" CTA: ${idea.cta}.`,
          })),
        }
      case 'tom': {
        if (!targetSlide) return { kind: 'empty', message: 'Este projeto ainda não tem slide pra reescrever.' }
        const rewritten = rewriteSlideTone(targetSlide, tone)
        return {
          kind: 'patch',
          index: targetIndex,
          patch: rewritten,
          changes: [`Tom ${TONES.find(item => item.value === tone)?.label.toLowerCase()} aplicado ao título e ao corpo.`],
        }
      }
      case 'resumo': {
        const built = summarizeToSlides(text, { maxSlides: slideCount, niche, keyword })
        if (!built.slides.length) return { kind: 'empty', message: 'Cola um texto mais longo (pelo menos algumas frases) pra resumir em slides.' }
        return { kind: 'slides', slides: built.slides, keyword: built.keyword }
      }
      case 'nota': {
        const source = selectedNote || text
        if (!selectedNote && !text.trim()) return { kind: 'empty', message: 'Escolhe uma nota da lista ou cola o texto da nota.' }
        const built = noteToCarousel(source, { niche, client, keyword })
        if (!built.slides.length) return { kind: 'empty', message: 'Não achei conteúdo suficiente nessa nota pra montar slides.' }
        return { kind: 'slides', slides: built.slides, keyword: built.keyword }
      }
      case 'palavra':
        return {
          kind: 'lines',
          lines: suggestCtaKeywords({ theme, niche, client }).map(item => ({
            text: `${item.keyword} — ${item.reason}`,
            actionLabel: 'Usar esta',
            action: () => {
              setKeyword(item.keyword)
              say(`Palavra-chave ${item.keyword} selecionada pras próximas ferramentas.`)
            },
          })),
        }
      case 'capa':
        return { kind: 'analysis', analysis: analyzeCover({ project, client }) }
      case 'titulos':
        return {
          kind: 'lines',
          lines: titleVariations(targetSlide?.title || theme, { niche, theme, count: 8 }).map(variation => ({
            text: variation,
            actionLabel: 'Usar no slide',
            action: () => applyPatch(targetIndex, { title: variation }, 'Título aplicado.'),
          })),
        }
      case 'reel': {
        const script = reelScript({ theme, niche, client, duration, keyword })
        return { kind: 'text', title: `Roteiro de Reel — ${script.totalSeconds}s`, text: reelScriptToText(script) }
      }
      default:
        return { kind: 'empty', message: 'Ferramenta desconhecida.' }
    }
  }

  /* Com chave própria: tenta a API e traduz a resposta pro mesmo formato
     de resultado do motor local. Qualquer erro → fallback local. */
  async function apiResult(apiKey) {
    const context = {
      theme,
      niche,
      pillar,
      tone,
      client,
      slideCount,
      duration,
      keyword,
      text: tool === 'nota' ? selectedNote?.body || text : text,
      noteTitle: selectedNote?.title || '',
      slide: targetSlide,
      slides,
      count: tool === 'ganchos' ? 10 : 8,
    }
    const { system, user } = buildAiPrompt(tool, context)
    const content = await callAiApi({ apiKey, system, user })

    if (['roteiro', 'resumo', 'nota'].includes(tool)) {
      const parsed = parseAiCarousel(content)
      if (!parsed) throw new Error('resposta sem slides válidos')
      return { kind: 'slides', slides: parsed.slides, caption: parsed.caption }
    }
    if (tool === 'melhorar') {
      const parsed = parseAiSlidePatch(content)
      if (!parsed) throw new Error('resposta sem slide válido')
      return { kind: 'patch', index: targetIndex, patch: parsed, changes: parsed.changes }
    }
    if (tool === 'tom') {
      const parsed = parseAiSlidePatch(content)
      if (!parsed) throw new Error('resposta sem reescrita válida')
      return { kind: 'patch', index: targetIndex, patch: parsed, changes: [] }
    }
    if (tool === 'ganchos' || tool === 'titulos') {
      const lines = parseAiLines(content, 12)
      if (!lines.length) throw new Error('resposta vazia')
      return {
        kind: 'lines',
        lines: lines.map(line => ({
          text: line,
          actionLabel: tool === 'ganchos' ? 'Usar na capa' : 'Usar no slide',
          action: () =>
            applyPatch(tool === 'ganchos' ? 0 : targetIndex, { title: line }, 'Título aplicado.'),
        })),
      }
    }
    if (tool === 'palavra') {
      const lines = parseAiLines(content, 8)
      if (!lines.length) throw new Error('resposta vazia')
      return {
        kind: 'lines',
        lines: lines.map(line => {
          const word = line.split(/[—-]/)[0].trim().toUpperCase()
          return {
            text: line,
            actionLabel: 'Usar esta',
            action: () => {
              setKeyword(word)
              say(`Palavra-chave ${word} selecionada pras próximas ferramentas.`)
            },
          }
        }),
      }
    }
    // legenda, semana, reel: texto pronto pra copiar
    return { kind: 'text', title: TOOLS.find(item => item.value === tool)?.label || 'Resultado', text: content }
  }

  async function run() {
    if (busy) return
    setBusy(true)
    setNotice('')
    const local = localResult()
    // Análise de capa é heurística sobre os dados reais: sempre local.
    const apiKey = tool === 'capa' ? '' : getAiKey()
    if (apiKey.length >= 8 && local.kind !== 'empty') {
      try {
        const remote = await apiResult(apiKey)
        setResult(remote)
        setEngineUsed('api')
        setBusy(false)
        return
      } catch (error) {
        setNotice(
          `Sua chave não respondeu (${error.message || 'erro de rede'}) — usei o motor local, nada travou.`,
        )
      }
    }
    setResult(local)
    setEngineUsed('local')
    setBusy(false)
  }

  function applySlides(nextSlides) {
    if (!nextSlides?.length) return
    onApplySlides?.(nextSlides)
    say(`Roteiro aplicado: ${nextSlides.length} slide(s) substituíram os atuais. Revisa e coloca as imagens.`)
    onClose?.()
  }

  function applyPatch(index, patch, message) {
    if (!slides[index]) {
      setNotice('Esse slide não existe mais no projeto.')
      return
    }
    const { changes, ...rest } = patch
    void changes
    // IA nunca apaga campo: valor vazio não entra no patch.
    const cleanPatch = Object.fromEntries(
      Object.entries(rest).filter(([, value]) => value !== '' && value != null),
    )
    onUpdateSlide?.(index, cleanPatch)
    say(message || `Slide ${index + 1} atualizado.`)
  }

  const needsTheme = ['roteiro', 'ganchos', 'legenda', 'semana', 'palavra', 'reel'].includes(tool)
  const needsTarget = ['melhorar', 'tom', 'titulos'].includes(tool)
  const activeTool = TOOLS.find(item => item.value === tool)

  return (
    <div
      className="ai-overlay"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose?.()
      }}
    >
      <motion.div
        className="ai-modal"
        role="dialog"
        aria-modal="true"
        aria-label="IA no editor"
        initial={{ opacity: 0, scale: 0.97, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 340, damping: 30 }}
      >
        <div className="ai-header">
          <div className="ai-header-text">
            <div className="ai-eyebrow">✦ IA NO EDITOR</div>
            <h2>{activeTool?.label}</h2>
            <p>{activeTool?.hint}</p>
          </div>
          <div className="ai-header-side">
            <span className={`ai-engine ${hasKey ? 'is-api' : 'is-local'}`}>
              {hasKey ? `SUA CHAVE · ${AI_MODEL}` : 'MOTOR LOCAL'}
            </span>
            <button type="button" className="ai-close" aria-label="Fechar IA" onClick={onClose}>
              ×
            </button>
          </div>
        </div>

        <p className="ai-engine-note">
          {hasKey
            ? 'Com sua chave salva, tento a API primeiro e caio pro motor local se ela falhar. A análise de capa é sempre local (lê suas cores e seu slide de verdade).'
            : 'Sem chave, tudo roda no motor local do Studio: bancos por nicho e pilar, sem custo e sem sair do aparelho. Chave própria é opcional, em Configurações → IA.'}
        </p>

        <div className="ai-tools" role="tablist" aria-label="Ferramentas de IA">
          {TOOLS.map(item => (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={tool === item.value}
              className={`ai-tool ${tool === item.value ? 'selected' : ''}`}
              onClick={() => {
                setTool(item.value)
                setResult(null)
                setNotice('')
                setEngineUsed('')
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="ai-controls">
          {needsTheme && (
            <label className="ai-field ai-field-grow">
              Tema
              <input
                value={theme}
                onChange={event => setTheme(event.target.value)}
                placeholder="Ex.: marca que parece barata"
              />
            </label>
          )}

          <label className="ai-field">
            Nicho
            <select value={niche} onChange={event => setNiche(event.target.value)}>
              {NICHES.map(item => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          {['roteiro', 'ganchos'].includes(tool) && (
            <label className="ai-field">
              Pilar
              <select value={pillar} onChange={event => setPillar(event.target.value)}>
                {PILLARS.map(item => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          )}

          {['roteiro', 'resumo'].includes(tool) && (
            <label className="ai-field">
              Slides
              <select value={slideCount} onChange={event => setSlideCount(Number(event.target.value))}>
                {[5, 6, 7, 8, 9, 10].map(count => (
                  <option key={count} value={count}>
                    {count} slides
                  </option>
                ))}
              </select>
            </label>
          )}

          {tool === 'tom' && (
            <label className="ai-field">
              Tom
              <select value={tone} onChange={event => setTone(event.target.value)}>
                {TONES.map(item => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          )}

          {tool === 'reel' && (
            <label className="ai-field">
              Duração
              <select value={duration} onChange={event => setDuration(Number(event.target.value))}>
                <option value={30}>30 segundos</option>
                <option value={45}>45 segundos</option>
                <option value={60}>60 segundos</option>
              </select>
            </label>
          )}

          {needsTarget && (
            <label className="ai-field ai-field-grow">
              Slide alvo
              <select
                value={Math.min(targetIndex, Math.max(slides.length - 1, 0))}
                onChange={event => setTargetIndex(Number(event.target.value))}
                disabled={!slides.length}
              >
                {slides.map((slide, index) => (
                  <option key={slide.id || index} value={index}>
                    {String(index + 1).padStart(2, '0')} · {slide.type || 'Conteúdo'} — {plainText(slide.title) || 'Sem título'}
                  </option>
                ))}
              </select>
            </label>
          )}

          {['roteiro', 'legenda', 'resumo', 'nota', 'reel'].includes(tool) && (
            <label className="ai-field">
              Palavra-chave (opcional)
              <input
                value={keyword}
                onChange={event => setKeyword(event.target.value.toUpperCase())}
                placeholder="Ex.: MARCA"
                maxLength={14}
              />
            </label>
          )}

          {tool === 'nota' && availableNotes.length > 0 && (
            <label className="ai-field ai-field-grow">
              Nota salva
              <select value={noteId} onChange={event => setNoteId(event.target.value)}>
                <option value="">Colar texto manualmente…</option>
                {availableNotes.map(note => (
                  <option key={note.id} value={note.id}>
                    {note.title || 'Nota sem título'}
                  </option>
                ))}
              </select>
            </label>
          )}

          {['resumo', 'nota'].includes(tool) && !selectedNote && (
            <label className="ai-field ai-field-full">
              {tool === 'resumo' ? 'Texto longo pra resumir' : 'Texto da nota'}
              <textarea
                rows={6}
                value={text}
                onChange={event => setText(event.target.value)}
                placeholder={
                  tool === 'resumo'
                    ? 'Cola aqui o artigo, transcrição ou texto longo…'
                    : 'Cola aqui o briefing ou a ideia, com tópicos se tiver…'
                }
              />
            </label>
          )}

          {tool === 'capa' && (
            <p className="ai-hint ai-field-full">
              Leio a capa atual de verdade: tamanho do título, kicker, CTA/palavra-chave, contraste
              das cores do cliente, fonte/layout e imagem. Nota de 0 a 100 com o motivo de cada ponto.
            </p>
          )}
        </div>

        <div className="ai-run-row">
          <motion.button
            type="button"
            className="ai-primary"
            onClick={run}
            disabled={busy}
            whileTap={{ scale: 0.98 }}
          >
            {busy ? 'Gerando…' : tool === 'capa' ? '✦ Analisar capa' : '✦ Gerar'}
          </motion.button>
          {engineUsed && (
            <span className="ai-used">
              resultado: {engineUsed === 'api' ? 'sua chave' : 'motor local'}
            </span>
          )}
        </div>

        {notice && (
          <div className="ai-notice" role="status">
            {notice}
          </div>
        )}

        {result?.kind === 'empty' && (
          <div className="ai-notice" role="status">
            {result.message}
          </div>
        )}

        {result?.kind === 'slides' && (
          <section className="ai-result" aria-label="Roteiro gerado">
            <div className="ai-result-head">
              <strong>
                {result.slides.length} slides{result.keyword ? ` · palavra ${result.keyword}` : ''}
              </strong>
              <span>Substitui os {slides.length} slide(s) atuais ao aplicar.</span>
            </div>
            <ol className="ai-slide-list">
              {result.slides.map((slide, index) => (
                <li key={slide.id || index}>
                  <small>
                    {String(index + 1).padStart(2, '0')} · {slide.type} · {slide.layout}
                    {slide.kicker ? ` · ${slide.kicker}` : ''}
                  </small>
                  <strong>{plainText(slide.title)}</strong>
                  {slide.body && <p>{slide.body}</p>}
                  {slide.checklistItems && <pre>{slide.checklistItems}</pre>}
                  {(slide.compareLeftItems || slide.compareRightItems) && (
                    <pre>{`${slide.compareLeftItems}\n${slide.compareRightItems}`}</pre>
                  )}
                  {slide.cardText && <pre>{slide.cardText}</pre>}
                </li>
              ))}
            </ol>
            {result.caption && (
              <>
                <div className="ai-result-head">
                  <strong>Legenda junto</strong>
                </div>
                <pre className="ai-text">{result.caption}</pre>
              </>
            )}
            <div className="ai-actions">
              <button type="button" className="ai-primary" onClick={() => applySlides(result.slides)}>
                Aplicar e substituir slides
              </button>
              <button type="button" className="ai-ghost" onClick={() => copy(slidesToText(result.slides), 'Roteiro')}>
                Copiar roteiro
              </button>
              {result.caption && (
                <button type="button" className="ai-ghost" onClick={() => copy(result.caption, 'Legenda')}>
                  Copiar legenda
                </button>
              )}
            </div>
          </section>
        )}

        {result?.kind === 'patch' && (
          <section className="ai-result" aria-label="Texto melhorado">
            <div className="ai-result-head">
              <strong>Slide {result.index + 1} — nova versão</strong>
            </div>
            <div className="ai-patch">
              {result.patch.kicker && <small>{result.patch.kicker}</small>}
              <strong>{plainText(result.patch.title)}</strong>
              {result.patch.body && <p>{result.patch.body}</p>}
            </div>
            {result.changes?.length > 0 && (
              <ul className="ai-changes">
                {result.changes.map((change, index) => (
                  <li key={index}>{change}</li>
                ))}
              </ul>
            )}
            <div className="ai-actions">
              <button
                type="button"
                className="ai-primary"
                onClick={() => applyPatch(result.index, result.patch, `Slide ${result.index + 1} atualizado.`)}
              >
                Aplicar no slide {result.index + 1}
              </button>
              <button
                type="button"
                className="ai-ghost"
                onClick={() =>
                  copy(
                    [result.patch.kicker, result.patch.title, result.patch.body].filter(Boolean).join('\n'),
                    'Texto',
                  )
                }
              >
                Copiar
              </button>
            </div>
          </section>
        )}

        {result?.kind === 'lines' && (
          <section className="ai-result" aria-label="Resultados">
            <ul className="ai-lines">
              {result.lines.map((line, index) => (
                <li key={index}>
                  <span>{plainText(line.text)}</span>
                  <span className="ai-line-actions">
                    {line.action && (
                      <button type="button" className="ai-chip" onClick={line.action}>
                        {line.actionLabel}
                      </button>
                    )}
                    <button type="button" className="ai-chip" onClick={() => copy(plainText(line.text), 'Item')}>
                      Copiar
                    </button>
                  </span>
                </li>
              ))}
            </ul>
            <div className="ai-actions">
              <button
                type="button"
                className="ai-ghost"
                onClick={() => copy(result.lines.map(line => plainText(line.text)).join('\n'), 'Lista')}
              >
                Copiar lista inteira
              </button>
            </div>
          </section>
        )}

        {result?.kind === 'text' && (
          <section className="ai-result" aria-label={result.title}>
            <div className="ai-result-head">
              <strong>{result.title}</strong>
            </div>
            <pre className="ai-text">{result.text}</pre>
            <div className="ai-actions">
              <button type="button" className="ai-primary" onClick={() => copy(result.text, result.title)}>
                Copiar
              </button>
            </div>
          </section>
        )}

        {result?.kind === 'analysis' && (
          <section className="ai-result" aria-label="Análise da capa">
            <div className="ai-score">
              <strong>{result.analysis.score}</strong>
              <div>
                <span>/100</span>
                <p>{result.analysis.grade}</p>
              </div>
            </div>
            <ul className="ai-reasons">
              {result.analysis.reasons.map(reason => (
                <li key={reason.label} className={reason.ok ? 'is-ok' : 'is-weak'}>
                  <div className="ai-reason-head">
                    <strong>{reason.label}</strong>
                    <span>
                      {reason.points}/{reason.max}
                    </span>
                  </div>
                  <div className="ai-bar" aria-hidden="true">
                    <span style={{ width: `${Math.round((reason.points / reason.max) * 100)}%` }} />
                  </div>
                  <p>{reason.detail}</p>
                </li>
              ))}
            </ul>
            {result.analysis.fixes.length > 0 && (
              <>
                <div className="ai-result-head">
                  <strong>Conserta nesta ordem</strong>
                </div>
                <ol className="ai-fixes">
                  {result.analysis.fixes.map((fix, index) => (
                    <li key={index}>{fix}</li>
                  ))}
                </ol>
              </>
            )}
            <div className="ai-actions">
              <button
                type="button"
                className="ai-ghost"
                onClick={() =>
                  copy(
                    `Capa: ${result.analysis.score}/100 — ${result.analysis.grade}\n\n${result.analysis.fixes.join('\n')}`,
                    'Análise',
                  )
                }
              >
                Copiar análise
              </button>
            </div>
          </section>
        )}
      </motion.div>
    </div>
  )
}

export default AiPanel
