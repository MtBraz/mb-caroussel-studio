import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import './Central.css'
import { riseItem, staggerContainer } from './anim'
import { formatMoney, leadMetrics } from './leads'
import { effectiveStatus, proposalTotal } from './proposals'
import { resumoCaptacao } from './captacao'
import { POST_FORMATS, toKey } from './posts'
import {
  ANGULOS,
  PILARES,
  cardsDeAcao,
  centralState,
  estadoDoDia,
  gerarRoteiro,
  leituras,
  mesesRecentes,
  novaIdeia,
  pautaDeHoje,
  precisaDeVoce,
  resumoDoDia,
  resumoDoMes,
  saudacao,
  upsertCentral,
} from './central'
import capivaraDeOlho from './assets/capivara-de-olho.webp'
import capivaraJoia from './assets/capivara-joia.webp'
import capivaraFechou from './assets/capivara-fechou.webp'
import capivaraApontando from './assets/capivara-apontando.webp'
import capivaraPensando from './assets/capivara-pensando.webp'
import capivaraEntediado from './assets/capivara-entediado.webp'
import { EditorCapa, Funil, PautaVisual, Radar } from './CentralV30.jsx'
import { BibliotecaCapas, CapaRealImg } from './capaReal.jsx'
import { capaBanco20 } from './centralV30.js'

const POSES = {
  'de-olho': capivaraDeOlho,
  joia: capivaraJoia,
  fechou: capivaraFechou,
  apontando: capivaraApontando,
  pensando: capivaraPensando,
  entediado: capivaraEntediado,
}

/* v30: rótulos curtos pra tab nunca cortar em 360/390/430;
   nome completo vai no aria-label. */
const TABS = [
  { id: 'central', label: 'Central', aria: 'Central de comando' },
  { id: 'pauta', label: 'Pauta', aria: 'Pauta visual e banco de ideias' },
  { id: 'capa', label: 'Capa', aria: 'Editor de capa' },
  { id: 'funil', label: 'Funil', aria: 'Histórico e leitura do funil e prova de conteúdo' },
  { id: 'radar', label: 'Radar', aria: 'Radar do nicho' },
  { id: 'novo', label: 'Novo', aria: 'Novo post' },
  { id: 'mes', label: 'Mês', aria: 'Resumo do mês' },
]

function Central({
  initialTab = 'central',
  leads = [],
  proposals = [],
  posts = [],
  management = [],
  onChangeManagement,
  onChangePosts,
  onNavigate,
  toast,
}) {
  const [tab, setTab] = useState(initialTab)
  const estado = centralState(management)
  const precisa = useMemo(
    () => precisaDeVoce({ leads, proposals, posts, ideas: estado.ideas }),
    // estado.ideas muda com management; precisa recalcula junto
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [leads, proposals, posts, management],
  )
  const dia = estadoDoDia({ leads, posts, precisa })
  const crm = leadMetrics(leads)
  const captacao = resumoCaptacao(leads)
  const propostasAbertas = proposals.filter(p => effectiveStatus(p) === 'enviada')
  const valorAberto = propostasAbertas.reduce((sum, p) => sum + proposalTotal(p), 0)
  const postHoje = posts.filter(post => post.date === toKey(new Date()) && post.status !== 'Postado')
  const acoes = cardsDeAcao(posts, estado.reuseDone)
  const leiturasDoPlacar = leituras(posts)

  const [novoSeed, setNovoSeed] = useState(null)
  const [seedCapa, setSeedCapa] = useState(null)

  function salvarCentral(patch) {
    onChangeManagement(upsertCentral(management, patch))
  }

  function abrirNovoPost(seed) {
    setNovoSeed(current => ({ ...seed, nonce: (current?.nonce || 0) + 1 }))
    setTab('novo')
  }

  function abrirEditorCapa(card) {
    setSeedCapa(current => ({
      nonce: (current?.nonce || 0) + 1,
      draft: {
        sourceType: 'pauta',
        sourceId: card.id,
        title: card.title,
        subtitle: card.subtitle || '',
        cta: card.cta || '',
        bg: card.bg,
        accent: card.accent,
        pose: card.pose,
        dominantWord: card.dominantWord || '',
        coverId: card.coverId || '',
        coverMode: 'real',
      },
    }))
    setTab('capa')
  }

  return (
    <motion.div className="page-content central-page" variants={staggerContainer} initial="hidden" animate="show">
      <motion.section className={`central-hero${tab === 'central' ? '' : ' central-hero-compact'}`} variants={riseItem}>
        <div className="central-hero-head">
          <div className="eyebrow central-hero-date">
            <span>
              {new Intl.DateTimeFormat('pt-BR', { weekday: 'long' }).format(new Date()).toUpperCase()}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long' })
                .format(new Date())
                .toUpperCase()}
            </span>
          </div>
          <h1>
            <span className="central-hero-greeting">{saudacao()},</span>{' '}
            <span className="central-hero-name">Matheus.</span>
          </h1>
        </div>
        <div className="central-hero-text">
          <p className="central-resumo">{resumoDoDia({ leads, proposals, posts, precisa })}</p>
          <p className="central-pose-label">{dia.label}</p>
        </div>
        <img
          className="central-capivara"
          src={POSES[dia.pose] || capivaraEntediado}
          alt={`Capivara MB: ${dia.label}`}
          width="420"
          height="420"
        />
        <div className="central-hero-actions">
          <button type="button" className="primary-button" onClick={() => setTab('novo')}>
            <span>+</span> Novo post
          </button>
          <button type="button" className="ghost-button" onClick={() => setTab('pauta')}>
            Ver pauta
          </button>
        </div>
      </motion.section>

      <motion.nav className="central-tabs" variants={riseItem} aria-label="Áreas da central">
        {TABS.map(item => (
          <button
            key={item.id}
            type="button"
            className={tab === item.id ? 'active' : ''}
            aria-current={tab === item.id ? 'page' : undefined}
            aria-label={item.aria}
            onClick={() => setTab(item.id)}
          >
            {item.label}
            {item.id === 'central' && precisa.length > 0 && (
              <span className="central-tab-badge">{precisa.length}</span>
            )}
            {item.id === 'pauta' && estado.ideas.filter(idea => !idea.angle).length > 0 && (
              <span className="central-tab-badge">
                {estado.ideas.filter(idea => !idea.angle).length}
              </span>
            )}
          </button>
        ))}
      </motion.nav>

      {tab === 'central' && (
        <>
          <motion.section className="central-block" variants={riseItem}>
            <div className="section-header">
              <div>
                <div className="eyebrow">FILA DE DECISÃO · UM TOQUE POR ITEM</div>
                <h2>Precisa de você{precisa.length > 0 ? ` (${precisa.length})` : ''}</h2>
              </div>
            </div>
            {precisa.length === 0 ? (
              <div className="central-empty">
                <img src={capivaraJoia} alt="" aria-hidden="true" width="420" height="420" />
                <div>
                  <strong>Nada esperando você.</strong>
                  <p>
                    Nenhum follow-up vencendo, proposta no prazo, post com kit ou sem pendência de
                    placar. Semana em branco de decisão, e tudo bem.
                  </p>
                </div>
              </div>
            ) : (
              <ul className="central-queue">
                {precisa.slice(0, 10).map(item => (
                  <li key={item.id} className={`central-queue-item urgency-${item.urgency}`}>
                    <div className="central-queue-copy">
                      <strong>{item.title}</strong>
                      <small>{item.detail}</small>
                    </div>
                    <button
                      type="button"
                      className="primary-button central-queue-action"
                      onClick={() => {
                        if (item.target.page === 'Pauta') setTab('pauta')
                        else onNavigate(item.target)
                      }}
                    >
                      {item.actionLabel}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {precisa.length > 10 && (
              <p className="central-note">
                Mostrando 10 de {precisa.length}. Resolve os de cima que a fila anda.
              </p>
            )}
          </motion.section>

          <motion.section className="central-stats" variants={riseItem} aria-label="Números do dia">
            <button type="button" className="central-stat" onClick={() => onNavigate({ page: 'Leads' })}>
              <span className="central-stat-label">Follow-up vencendo</span>
              <strong>{crm.dueToday}</strong>
              <small>{crm.inFunnel} lead(s) no funil aberto</small>
            </button>
            <button type="button" className="central-stat" onClick={() => onNavigate({ page: 'Propostas' })}>
              <span className="central-stat-label">Propostas abertas</span>
              <strong>{propostasAbertas.length}</strong>
              <small>{propostasAbertas.length ? `${formatMoney(valorAberto)} em negociação` : 'nenhuma enviada esperando'}</small>
            </button>
            <button type="button" className="central-stat" onClick={() => onNavigate({ page: 'Calendário' })}>
              <span className="central-stat-label">Post de hoje</span>
              <strong>{postHoje.length}</strong>
              <small>
                {postHoje.length
                  ? postHoje[0].title || 'sem título'
                  : 'nenhum marcado pra hoje'}
              </small>
            </button>
            <button type="button" className="central-stat" onClick={() => onNavigate({ page: 'Captação' })}>
              <span className="central-stat-label">Captação esperando áudio</span>
              <strong>{captacao.praAbordar}</strong>
              <small>{captacao.aguardandoResposta} aguardando resposta</small>
            </button>
          </motion.section>

          <motion.section className="central-block" variants={riseItem}>
            <div className="section-header">
              <div>
                <div className="eyebrow">PLACAR MANUAL · CADA NÚMERO VIRA UM POST NOVO</div>
                <h2>O que fazer com esses números</h2>
              </div>
            </div>
            {acoes.length === 0 ? (
              <div className="central-empty">
                <img src={capivaraPensando} alt="" aria-hidden="true" width="420" height="420" />
                <div>
                  <strong>Sem placar, sem chute.</strong>
                  <p>
                    Quando um post estiver como Postado, preenche o placar de 30 segundos no card
                    dele — alcance, comentários da palavra-chave, salvamentos, Directs e
                    diagnósticos. Com número real aqui, a central sugere a parte 2, a resposta ou
                    o passo a passo.
                  </p>
                </div>
              </div>
            ) : (
              <div className="central-actions-grid">
                {acoes.map(card => (
                  <article key={card.id} className="central-action-card">
                    <div className="eyebrow">{card.postTitle}</div>
                    <h3>{card.title}</h3>
                    <p>{card.conta}</p>
                    <div className="central-card-actions">
                      <button type="button" className="primary-button" onClick={() => abrirNovoPost(card.seed)}>
                        Criar o post
                      </button>
                      <button
                        type="button"
                        className="ghost-button"
                        onClick={() => {
                          salvarCentral({
                            ideas: [novaIdeia(card.seed.tema, { format: card.seed.format, cta: card.seed.cta, source: 'placar' }), ...estado.ideas],
                            reuseDone: [...estado.reuseDone, card.id],
                          })
                          toast?.('Guardada no banco de ideias.')
                        }}
                      >
                        Guardar ideia
                      </button>
                      <button
                        type="button"
                        className="ghost-button"
                        onClick={() => salvarCentral({ reuseDone: [...estado.reuseDone, card.id] })}
                      >
                        Já fiz
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
            {leiturasDoPlacar.length > 0 && (
              <div className="central-readings">
                <div className="eyebrow">O QUE OS NÚMEROS DIZEM</div>
                {leiturasDoPlacar.map(leitura => (
                  <article key={leitura.id} className="central-reading">
                    <strong>{leitura.frase}</strong>
                    <small>{leitura.conta}</small>
                  </article>
                ))}
              </div>
            )}
          </motion.section>
        </>
      )}

      {tab === 'pauta' && (
        <>
          <PautaVisual
            estado={estado}
            salvarCentral={salvarCentral}
            onTransformar={abrirNovoPost}
            onEditarCapa={abrirEditorCapa}
            toast={toast}
          />
          <PautaIdeias
          posts={posts}
          ideas={estado.ideas}
          onSalvarIdeas={ideas => salvarCentral({ ideas })}
          onTransformar={abrirNovoPost}
          toast={toast}
        />
        </>
      )}

      {tab === 'capa' && (
        <EditorCapa
          key={seedCapa?.nonce || 'capa'}
          estado={estado}
          salvarCentral={salvarCentral}
          posts={posts}
          seedCapa={seedCapa}
          toast={toast}
        />
      )}

      {tab === 'funil' && (
        <Funil
          estado={estado}
          salvarCentral={salvarCentral}
          posts={posts}
          leads={leads}
          proposals={proposals}
          resumoDia={resumoDoDia({ leads, proposals, posts, precisa })}
          pautaHoje={pautaDeHoje({ posts, ideas: estado.ideas })}
          toast={toast}
        />
      )}

      {tab === 'radar' && (
        <Radar
          estado={estado}
          salvarCentral={salvarCentral}
          onVerPauta={() => setTab('pauta')}
          toast={toast}
        />
      )}

      {tab === 'novo' && (
        <NovoPost
          key={novoSeed?.nonce || 'novo'}
          seed={novoSeed}
          posts={posts}
          onChangePosts={onChangePosts}
          onNavigate={onNavigate}
          toast={toast}
        />
      )}

      {tab === 'mes' && <ResumoMes posts={posts} leads={leads} proposals={proposals} />}
    </motion.div>
  )
}

/* ---------------- pauta de hoje + banco de ideias ---------------- */

function PautaIdeias({ posts, ideas, onSalvarIdeas, onTransformar, toast }) {
  const pauta = pautaDeHoje({ posts, ideas })
  const [texto, setTexto] = useState('')
  const [pendente, setPendente] = useState(null)
  const [pilar, setPilar] = useState(PILARES[0])
  const ouvindo = typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)

  function anotar() {
    const clean = texto.trim()
    if (!clean) return
    setPendente(clean)
  }

  function confirmarAngulo(angle) {
    onSalvarIdeas([novaIdeia(pendente, { pillar: pilar, angle }), ...ideas])
    setTexto('')
    setPendente(null)
    toast?.('Ideia anotada no banco, com ângulo.')
  }

  function ouvir() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Recognition) return
    const recognition = new Recognition()
    recognition.lang = 'pt-BR'
    recognition.onresult = event => {
      const transcript = event.results?.[0]?.[0]?.transcript || ''
      if (transcript) setTexto(current => (current ? `${current} ${transcript}` : transcript))
    }
    recognition.start()
  }

  return (
    <>
      <motion.section className="central-block" variants={riseItem}>
        <div className="section-header">
          <div>
            <div className="eyebrow">PILARES + TEU BANCO</div>
            <h2>Pauta de hoje</h2>
          </div>
        </div>
        <div className="central-actions-grid">
          {pauta.map(item => (
            <article key={item.id} className="central-action-card">
              <div className="eyebrow">
                {item.origem} · {item.pillar}
              </div>
              <h3 className="central-pauta-hook">{item.hook}</h3>
              <p>
                {item.format}
                {item.cta ? ` · comenta “${item.cta}”` : ' · sem palavra-chave ainda'}
                {item.angle ? ` · ângulo: ${item.angle}` : ''}
              </p>
              <div className="central-card-actions">
                <button
                  type="button"
                  className="primary-button"
                  onClick={() =>
                    onTransformar({
                      tema: item.hook,
                      format: item.format,
                      cta: item.cta,
                      pillar: item.pillar,
                      angle: item.angle,
                    })
                  }
                >
                  Transformar em post
                </button>
                {item.origem !== 'Do teu banco' && (
                  <button
                    type="button"
                    className="ghost-button"
                    onClick={() => {
                      onSalvarIdeas([
                        novaIdeia(item.hook, { pillar: item.pillar, format: item.format, cta: item.cta, source: 'pauta' }),
                        ...ideas,
                      ])
                      toast?.('Guardada no banco. Escolhe o ângulo quando voltar nela.')
                    }}
                  >
                    Guardar
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
        <p className="central-note">
          Sugestão dos pilares é ponto de partida editável, não pauta automática: quem aprova o
          roteiro é tu, no portão do Novo post.
        </p>
      </motion.section>

      <motion.section className="central-block" variants={riseItem}>
        <div className="section-header">
          <div>
            <div className="eyebrow">BANCO DE IDEIAS</div>
            <h2>Teve uma ideia? Joga aqui</h2>
          </div>
        </div>
        <div className="central-idea-box">
          <img src={capivaraPensando} alt="" aria-hidden="true" width="420" height="420" />
          <div className="central-idea-form">
            <label className="central-field">
              <span>Do jeito que vier, mesmo bagunçada</span>
              <textarea
                rows={2}
                value={texto}
                onChange={event => setTexto(event.target.value)}
                placeholder="Ex.: post sobre o cliente que decide na prévia, não na proposta"
              />
            </label>
            <div className="central-idea-row">
              <label className="central-field">
                <span>Pilar</span>
                <select value={pilar} onChange={event => setPilar(event.target.value)}>
                  {PILARES.map(item => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
              {ouvindo && (
                <button type="button" className="ghost-button" onClick={ouvir}>
                  🎙 Falar
                </button>
              )}
              <button type="button" className="primary-button" disabled={!texto.trim()} onClick={anotar}>
                Anotar ideia
              </button>
            </div>
            {pendente && (
              <div className="central-angle" role="group" aria-label="Escolher o ângulo da ideia">
                <p>
                  Anotei “{pendente}”. Qual o ângulo? É ele que decide o gancho.
                </p>
                <div className="central-chips">
                  {ANGULOS.map(angle => (
                    <button key={angle} type="button" onClick={() => confirmarAngulo(angle)}>
                      {angle}
                    </button>
                  ))}
                  <button type="button" className="central-chip-muted" onClick={() => confirmarAngulo('')}>
                    Depois eu escolho
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {ideas.length === 0 ? (
          <p className="central-note">
            Banco vazio por enquanto. Ideia que surge no meio da prospecção entra aqui em um toque
            e não se perde no chat.
          </p>
        ) : (
          <ul className="central-ideas">
            {ideas.map(idea => (
              <li key={idea.id} className="central-idea-item">
                <div className="central-queue-copy">
                  <strong>{idea.text}</strong>
                  <small>
                    {idea.pillar} · {idea.format}
                    {idea.cta ? ` · “${idea.cta}”` : ''}
                    {idea.angle ? ` · ${idea.angle}` : ' · sem ângulo ainda'} · anotada em{' '}
                    {idea.createdAt && !Number.isNaN(Date.parse(idea.createdAt)) ? new Date(idea.createdAt).toLocaleDateString('pt-BR') : 'data não registrada'}
                  </small>
                  {!idea.angle && (
                    <span className="central-chips">
                      {ANGULOS.map(angle => (
                        <button
                          key={angle}
                          type="button"
                          onClick={() =>
                            onSalvarIdeas(
                              ideas.map(item => (item.id === idea.id ? { ...item, angle } : item)),
                            )
                          }
                        >
                          {angle}
                        </button>
                      ))}
                    </span>
                  )}
                </div>
                <div className="central-card-actions">
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() =>
                      onTransformar({
                        tema: idea.text,
                        format: idea.format,
                        cta: idea.cta,
                        pillar: idea.pillar,
                        angle: idea.angle,
                      })
                    }
                  >
                    Criar post
                  </button>
                  <button
                    type="button"
                    className="ghost-button"
                    aria-label={`Excluir ideia ${idea.text}`}
                    onClick={() => onSalvarIdeas(ideas.filter(item => item.id !== idea.id))}
                  >
                    Excluir
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </motion.section>
    </>
  )
}

/* ---------------- novo post com portão de aprovação ---------------- */

function NovoPost({ seed, posts, onChangePosts, onNavigate, toast }) {
  const [entrada, setEntrada] = useState(seed?.tema || '')
  const [format, setFormat] = useState(seed?.format || 'Carrossel')
  const [cta, setCta] = useState(seed?.cta || '')
  const [pilar, setPilar] = useState(seed?.pillar || PILARES[0])
  const [rascunho, setRascunho] = useState(null)
  const [aprovado, setAprovado] = useState(false)
  const [coverId, setCoverId] = useState(seed?.coverId || '')
  const capaEscolhida = capaBanco20(coverId)

  function escolherCapa(novoCoverId) {
    setCoverId(novoCoverId)
    const capa = capaBanco20(novoCoverId)
    if (capa) {
      setEntrada(capa.title)
      setCta(capa.cta)
      setPilar(capa.pillar)
      setFormat('Carrossel')
    }
  }
  const ehLink = /^https?:\/\//i.test(entrada.trim())

  function gerar() {
    const tema = ehLink ? '' : entrada.trim()
    if (!tema) return
    setRascunho(gerarRoteiro({ tema, format, cta, pillar: pilar, angle: seed?.angle || '' }))
    setAprovado(false)
  }

  function salvarNoCalendario() {
    if (!rascunho) return
    const now = new Date()
    const post = {
      id: crypto.randomUUID(),
      title: rascunho.title,
      clientId: '',
      date: toKey(now),
      time: '19:00',
      format: rascunho.format,
      status: 'Roteiro',
      cta: rascunho.cta,
      notes: [
        rascunho.pillar ? `Pilar: ${rascunho.pillar}` : '',
        rascunho.angle ? `Ângulo: ${rascunho.angle}` : '',
        ehLink ? `Referência: ${entrada.trim()}` : '',
        capaEscolhida ? `Capa real do banco de 20: nº ${capaEscolhida.n} ${capaEscolhida.dominantWord} (CTA ${capaEscolhida.cta})` : '',
        `Roteiro aprovado na central:\n${rascunho.roteiro}`,
      ]
        .filter(Boolean)
        .join('\n\n'),
      caption: rascunho.caption,
      pinnedComment: rascunho.pinnedComment,
      directScript: rascunho.directScript,
      checklist: [
        { id: crypto.randomUUID(), text: 'Roteiro', done: true },
        { id: crypto.randomUUID(), text: 'Capa', done: Boolean(capaEscolhida) },
        { id: crypto.randomUUID(), text: 'Legenda', done: false },
        { id: crypto.randomUUID(), text: 'Revisão', done: false },
      ],
      cover: null,
      coverId: capaEscolhida ? capaEscolhida.coverId : '',
      projectId: '',
      placar: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    }
    onChangePosts([post, ...posts])
    toast?.('Post criado no calendário com kit pré-preenchido. Edita data e hora no card.')
    onNavigate({ page: 'Calendário', focusType: 'post', focusId: post.id })
  }

  return (
    <motion.section className="central-block" variants={riseItem}>
      <div className="section-header">
        <div>
          <div className="eyebrow">ROTEIRO → TUA APROVAÇÃO → MONTAGEM</div>
          <h2>Novo post</h2>
        </div>
      </div>

      <div className="central-new-grid">
        <div className="central-new-form">
          <label className="central-field">
            <span>Ideia ou link de referência</span>
            <textarea
              rows={3}
              value={entrada}
              onChange={event => setEntrada(event.target.value)}
              placeholder="Ex.: 5 comandos de IA pra destravar a criação — ou cola um link e escreve o tema junto"
            />
          </label>
          {ehLink && (
            <p className="central-note" role="note">
              Link colado: o Studio não lê o link sozinho nem finge que leu. Escreve o tema junto
              do link, ou manda a referência pro zezinho analisar e volta com a ideia anotada. O
              link fica guardado na observação do post.
            </p>
          )}
          <div className="central-idea-row">
            <label className="central-field">
              <span>Formato</span>
              <select value={format} onChange={event => setFormat(event.target.value)}>
                {POST_FORMATS.map(item => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label className="central-field">
              <span>Pilar</span>
              <select value={pilar} onChange={event => setPilar(event.target.value)}>
                {PILARES.map(item => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label className="central-field">
              <span>Palavra-chave</span>
              <input
                value={cta}
                onChange={event => setCta(event.target.value.toUpperCase())}
                placeholder="IDEIA"
              />
            </label>
          </div>
          <div className="central-field">
            <span>Capa real do banco de 20 (opcional)</span>
            <BibliotecaCapas value={coverId} onChange={escolherCapa} permitirLimpar compacta />
          </div>
          {capaEscolhida && (
            <div className="central-capa-escolhida">
              <CapaRealImg coverId={capaEscolhida.coverId} alt={`Capa escolhida: ${capaEscolhida.dominantWord}`} />
              <div>
                <strong>{capaEscolhida.dominantWord}</strong>
                <small>{capaEscolhida.subtitle} CTA {capaEscolhida.cta} · {capaEscolhida.pillar}</small>
                <small>A capa vai junto no post do calendário, sem duplicar imagem no banco.</small>
              </div>
            </div>
          )}
          <button
            type="button"
            className="primary-button"
            disabled={!entrada.trim() || ehLink}
            onClick={gerar}
          >
            Gerar roteiro
          </button>
          <p className="central-note">
            Roteiro é estrutura por regra dos teus pilares, rascunho editável — não é IA rodando
            dentro do Studio nem promessa de post pronto.
          </p>
        </div>

        <div className="central-new-preview" aria-live="polite">
          {!rascunho ? (
            <div className="central-empty">
              <img src={capivaraApontando} alt="" aria-hidden="true" width="420" height="420" />
              <div>
                <strong>Portão fechado por enquanto.</strong>
                <p>
                  Gera o roteiro, lê, edita e aprova. Só depois da tua aprovação ele vira post no
                  calendário com kit de postagem.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="eyebrow">
                {aprovado ? 'ROTEIRO APROVADO · MONTAGEM' : 'ROTEIRO PRA APROVAR'}
              </div>
              <label className="central-field">
                <span>Título</span>
                <input
                  value={rascunho.title}
                  onChange={event => setRascunho({ ...rascunho, title: event.target.value })}
                />
              </label>
              <label className="central-field">
                <span>Roteiro</span>
                <textarea
                  rows={7}
                  value={rascunho.roteiro}
                  onChange={event => setRascunho({ ...rascunho, roteiro: event.target.value })}
                />
              </label>
              {!aprovado ? (
                <div className="central-card-actions">
                  <button type="button" className="primary-button" onClick={() => setAprovado(true)}>
                    Aprovar roteiro
                  </button>
                  <button type="button" className="ghost-button" onClick={gerar}>
                    Gerar de novo
                  </button>
                </div>
              ) : (
                <>
                  <label className="central-field">
                    <span>Legenda (kit de postagem)</span>
                    <textarea
                      rows={4}
                      value={rascunho.caption}
                      onChange={event => setRascunho({ ...rascunho, caption: event.target.value })}
                    />
                  </label>
                  <label className="central-field">
                    <span>Comentário fixado</span>
                    <textarea
                      rows={2}
                      value={rascunho.pinnedComment}
                      onChange={event =>
                        setRascunho({ ...rascunho, pinnedComment: event.target.value })
                      }
                    />
                  </label>
                  <label className="central-field">
                    <span>Roteiro do Direct</span>
                    <textarea
                      rows={3}
                      value={rascunho.directScript}
                      onChange={event =>
                        setRascunho({ ...rascunho, directScript: event.target.value })
                      }
                    />
                  </label>
                  <div className="central-card-actions">
                    <button type="button" className="primary-button" onClick={salvarNoCalendario}>
                      Criar post no calendário
                    </button>
                    <button type="button" className="ghost-button" onClick={() => setAprovado(false)}>
                      Voltar ao roteiro
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </motion.section>
  )
}

/* ---------------- resumo do mês ---------------- */

function ResumoMes({ posts, leads, proposals }) {
  const meses = mesesRecentes(6)
  const [monthKey, setMonthKey] = useState(meses[0].key)
  const resumo = resumoDoMes({ posts, leads, proposals }, monthKey)
  const rotulo = meses.find(mes => mes.key === monthKey)?.label || monthKey

  const linhas = [
    ['Posts postados', resumo.postsPostados, `${resumo.postsComPlacar} com placar preenchido`],
    ['Alcance somado', resumo.alcance.toLocaleString('pt-BR'), 'só posts com placar'],
    ['Comentários da palavra-chave', resumo.keywordComments, 'comentário que vira Direct'],
    ['Salvamentos', resumo.saves, 'quem guardou pra usar'],
    ['Directs recebidos', resumo.directs, 'conversa aberta pelo conteúdo'],
    ['Diagnósticos pedidos', resumo.diagnostics, 'conteúdo virando venda'],
    ['Leads novos', resumo.leadsNovos, 'entraram no CRM no mês'],
    ['Propostas enviadas', resumo.propostasEnviadas, 'com data de envio no mês'],
    [
      'Propostas aprovadas',
      resumo.propostasAprovadas,
      resumo.propostasAprovadas ? formatMoney(resumo.valorAprovado) : 'nenhuma aprovada no mês',
    ],
    ['Fechados no CRM', resumo.fechados, 'lead que virou cliente'],
  ]

  return (
    <motion.section className="central-block" variants={riseItem}>
      <div className="section-header">
        <div>
          <div className="eyebrow">CONTEÚDO + VENDA · SEM NÚMERO INVENTADO</div>
          <h2>{rotulo} em números</h2>
        </div>
        <label className="central-field central-month">
          <span>Mês</span>
          <select value={monthKey} onChange={event => setMonthKey(event.target.value)}>
            {meses.map(mes => (
              <option key={mes.key} value={mes.key}>
                {mes.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {resumo.vazio ? (
        <div className="central-empty">
          <img src={capivaraEntediado} alt="" aria-hidden="true" width="420" height="420" />
          <div>
            <strong>{rotulo} ainda tá em branco, e tudo bem.</strong>
            <p>
              Nenhum post postado, lead novo ou proposta nesse mês dentro do Studio. O resumo
              aparece quando houver dado real — placar preenchido, CRM alimentado, proposta com
              data. Sem isso, número bonito aqui seria inventado.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="central-month-grid">
            {linhas.map(([label, value, detail]) => (
              <div key={label} className="central-month-card">
                <span>{label}</span>
                <strong>{value}</strong>
                <small>{detail}</small>
              </div>
            ))}
          </div>
          {resumo.melhorPost && (
            <p className="central-note">
              O que mais gerou conversa: “{resumo.melhorPost.title}”, com{' '}
              {resumo.melhorPost.conversas} conversa(s) somando palavra-chave e Directs.
            </p>
          )}
          {resumo.postsPostados > resumo.postsComPlacar && (
            <p className="central-note">
              {resumo.postsPostados - resumo.postsComPlacar} post(s) postado(s) sem placar: o
              alcance e os Directs deles não entram na soma. Preenche no card que o mês fecha.
            </p>
          )}
        </>
      )}
    </motion.section>
  )
}

export default Central
