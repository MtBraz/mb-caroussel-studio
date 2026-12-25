import { useMemo, useRef, useState } from 'react'
import './Criar.css'
import {
  DESIGN_CHECK,
  FUNCOES,
  MODOS,
  criarState,
  draftPadrao,
  parseRoteiro,
  pedidoMudancaTexto,
  pedidoRoteiroTexto,
  pngDoSlideRoteiro,
  roteiroPronto,
  slugify,
  upsertCriar,
  zipArquivos,
} from './criar'
import capivaraDeOlho from './assets/capivara-de-olho.webp'
import capivaraApontando from './assets/capivara-apontando.webp'

const ETAPAS = [
  { id: 'criar', label: 'Criar' },
  { id: 'roteiro', label: 'Roteiro' },
  { id: 'editor', label: 'Editor' },
  { id: 'exportar', label: 'Exportar' },
]

const EXEMPLOS_MUDANCA = ['deixa o fundo mais suave', 'aumenta a capivara', 'título maior, menos texto']

async function copiar(texto, toast, rotulo) {
  try {
    await navigator.clipboard.writeText(texto)
    toast(`${rotulo} copiado — cola no chat com o zezinho.`)
    return true
  } catch {
    toast('Não consegui copiar aqui — segura o texto e copia na mão.')
    return false
  }
}

export default function Criar({
  management,
  onChangeManagement,
  projects = [],
  toast,
  onOpenProject,
  onCreateProjectFromCriar,
}) {
  const estado = useMemo(() => criarState(management), [management])
  const { brands, draft } = estado
  const marca = brands[draft.brandId]
  const [slideIndex, setSlideIndex] = useState(0)
  const [mudanca, setMudanca] = useState('')
  const [erroRoteiro, setErroRoteiro] = useState('')
  const [anexos, setAnexos] = useState({})
  const [zipando, setZipando] = useState(false)
  const fileRef = useRef(null)

  const slideAtual = draft.slides[Math.min(slideIndex, draft.slides.length - 1)]
  const checkFeitos = DESIGN_CHECK.filter(item => draft.designCheck[item.id]).length
  const anexosCount = draft.slides.filter(slide => anexos[slide.id]).length
  const recentes = useMemo(
    () =>
      [...projects]
        .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0))
        .slice(0, 6),
    [projects],
  )

  function salvarDraft(patch) {
    onChangeManagement(upsertCriar(management, { draft: { ...draft, ...patch } }))
  }

  function salvarDna(patch) {
    const nextBrands = {
      ...brands,
      [marca.id]: { ...marca, dna: { ...marca.dna, ...patch } },
    }
    onChangeManagement(upsertCriar(management, { brands: nextBrands }))
  }

  function trocarMarca(brandId) {
    setSlideIndex(0)
    salvarDraft({ brandId })
  }

  function gerarPedido() {
    if (!draft.tema.trim()) {
      toast('Escreve o tema primeiro — uma frase já basta.')
      return
    }
    salvarDraft({ stage: 'roteiro', pedidoGeradoEm: new Date().toISOString(), aprovadoEm: '' })
    toast('Pedido montado. Copia, cola no chat e o roteiro volta pra aprovar aqui.')
  }

  function novoCarrossel() {
    const temTrabalho = draft.tema.trim() || draft.slides.some(slide => slide.titulo.trim())
    if (temTrabalho && !window.confirm('Começar um carrossel novo? O rascunho atual da Criar sai da tela (DNA das marcas fica).')) return
    setSlideIndex(0)
    setMudanca('')
    setErroRoteiro('')
    salvarDraft({ ...draftPadrao(), brandId: draft.brandId, mode: draft.mode })
  }

  function irParaEtapa(stage) {
    if ((stage === 'editor' || stage === 'exportar') && !draft.aprovadoEm) {
      toast('Portão fechado: aprova o roteiro antes de montar.')
      return
    }
    if (stage === 'roteiro' && !draft.tema.trim()) {
      toast('Escreve o tema na Criar primeiro.')
      return
    }
    salvarDraft({ stage })
  }

  function importarRoteiro() {
    const resultado = parseRoteiro(draft.roteiroColado)
    if (resultado.erro) {
      setErroRoteiro(resultado.erro)
      return
    }
    setErroRoteiro('')
    setSlideIndex(0)
    salvarDraft({
      slides: resultado.slides,
      legenda: resultado.legenda || draft.legenda,
      aprovadoEm: '',
    })
    toast(`Roteiro importado: ${resultado.slides.length} slides por função. Revisa e aprova.`)
  }

  function aprovarRoteiro() {
    if (!roteiroPronto(draft.slides)) {
      toast('Roteiro ainda não tá pronto: capa com título e pelo menos 3 slides preenchidos.')
      return
    }
    setSlideIndex(0)
    salvarDraft({ aprovadoEm: new Date().toISOString(), stage: 'editor' })
    toast('Roteiro aprovado ✓ Portão aberto — bora montar.')
  }

  function patchSlide(id, patch) {
    salvarDraft({
      slides: draft.slides.map(slide => (slide.id === id ? { ...slide, ...patch } : slide)),
    })
  }

  function adicionarSlide() {
    const novo = { id: crypto.randomUUID(), funcao: 'Passo', titulo: '', corpo: '' }
    const slides = [...draft.slides]
    slides.splice(slideIndex + 1, 0, novo)
    salvarDraft({ slides })
    setSlideIndex(slideIndex + 1)
  }

  function removerSlide() {
    if (draft.slides.length <= 2) {
      toast('Carrossel precisa de pelo menos 2 slides.')
      return
    }
    if (!window.confirm(`Remover o slide ${slideAtual.funcao}?`)) return
    salvarDraft({ slides: draft.slides.filter(slide => slide.id !== slideAtual.id) })
    setSlideIndex(Math.max(0, slideIndex - 1))
  }

  async function pedirMudanca() {
    if (!mudanca.trim()) {
      toast('Escreve a mudança — curta e direta funciona melhor.')
      return
    }
    const texto = pedidoMudancaTexto({ marca, draft, slide: slideAtual, mudanca })
    const copiou = await copiar(texto, toast, 'Pedido de mudança')
    salvarDraft({
      mudancas: [
        {
          id: crypto.randomUUID(),
          slideFuncao: slideAtual.funcao,
          slideTitulo: slideAtual.titulo,
          texto: mudanca.trim(),
          criadoEm: new Date().toISOString(),
        },
        ...draft.mudancas,
      ].slice(0, 12),
    })
    if (copiou) setMudanca('')
  }

  function anexarPng(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast('Anexa uma imagem PNG/JPG do slide final.')
      return
    }
    const anterior = anexos[slideAtual.id]
    if (anterior?.url) URL.revokeObjectURL(anterior.url)
    setAnexos(prev => ({
      ...prev,
      [slideAtual.id]: { blob: file, url: URL.createObjectURL(file), nome: file.name },
    }))
    toast(`PNG final anexado no slide ${slideAtual.funcao}. Ele zipa nesta sessão.`)
  }

  function removerAnexo() {
    const anterior = anexos[slideAtual.id]
    if (anterior?.url) URL.revokeObjectURL(anterior.url)
    setAnexos(prev => {
      const next = { ...prev }
      delete next[slideAtual.id]
      return next
    })
  }

  async function baixarZip() {
    if (zipando) return
    setZipando(true)
    try {
      const arquivos = []
      for (let index = 0; index < draft.slides.length; index += 1) {
        const slide = draft.slides[index]
        const anexo = anexos[slide.id]
        const blob =
          anexo?.blob ||
          (await pngDoSlideRoteiro({ marca, slide, index, total: draft.slides.length }))
        arquivos.push({
          nome: `${String(index + 1).padStart(2, '0')}-${slugify(slide.funcao)}.png`,
          blob,
        })
      }
      const zip = await zipArquivos(arquivos)
      const url = URL.createObjectURL(zip)
      const link = document.createElement('a')
      link.href = url
      link.download = `${slugify(draft.tema || 'carrossel')}.zip`
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 4000)
      toast(
        anexosCount === draft.slides.length
          ? 'ZIP baixado com os PNGs finais anexados.'
          : 'ZIP baixado. Slide sem anexo entrou como prévia do roteiro — anexa o PNG final pra zipar a peça.',
      )
    } catch {
      toast('Algo deu errado no ZIP. Tenta de novo.')
    } finally {
      setZipando(false)
    }
  }

  function abrirCanva() {
    const url = draft.canvaUrl.trim()
    let parsed
    try {
      parsed = new URL(url)
    } catch {
      toast('Cola o link do Canva editável primeiro.')
      return
    }
    if (parsed.protocol !== 'https:' || !parsed.hostname.includes('canva')) {
      toast('Esse link não parece do Canva. Confere e cola de novo.')
      return
    }
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  function montarNoEditor() {
    if (!onCreateProjectFromCriar) return
    const projectId = onCreateProjectFromCriar({
      title: draft.tema.trim() || 'Carrossel da Criar',
      caption: draft.legenda,
      slides: draft.slides.map(slide => ({
        funcao: slide.funcao,
        titulo: slide.titulo,
        corpo: slide.corpo,
      })),
    })
    if (projectId) salvarDraft({ projetoId: projectId })
  }

  const pedidoTexto = pedidoRoteiroTexto({ marca, draft })

  return (
    <div
      className="criar-page"
      style={{ '--criar-accent': marca.accent, '--criar-accent-text': marca.accentText }}
    >
      <nav className="criar-etapas" aria-label="Etapas da criação">
        {ETAPAS.map((etapa, index) => {
          const ativa = draft.stage === etapa.id
          const travada = (etapa.id === 'editor' || etapa.id === 'exportar') && !draft.aprovadoEm
          return (
            <button
              key={etapa.id}
              type="button"
              className={`${ativa ? 'ativa' : ''} ${travada ? 'travada' : ''}`}
              aria-current={ativa ? 'step' : undefined}
              onClick={() => irParaEtapa(etapa.id)}
            >
              <span>{index + 1}</span>
              {etapa.label}
            </button>
          )
        })}
        <button type="button" className="criar-novo" onClick={novoCarrossel}>
          + Novo
        </button>
      </nav>

      {draft.stage === 'criar' && (
        <>
          <section className="criar-hero">
            <div className="criar-hero-texto">
              <div className="eyebrow">CRIAR · PROMPT-FIRST · {marca.handle}</div>
              <h1>O que vamos criar hoje?</h1>
              <p>
                Uma frase, a marca certa e o modo. O zezinho devolve o roteiro,
                tu aprova no portão e só então monta — sem peça sem direção.
              </p>
            </div>
            <img className="criar-capivara" src={capivaraDeOlho} alt="Capivara MB de olho na ideia" />
          </section>

          <section className="criar-caixa" aria-label="Novo carrossel">
            <label className="criar-tema-label" htmlFor="criar-tema">
              Tema do carrossel
            </label>
            <textarea
              id="criar-tema"
              rows={3}
              placeholder="Ex.: 7 sinais de que sua marca afasta clientes"
              value={draft.tema}
              onChange={event => salvarDraft({ tema: event.target.value })}
            />
            <div className="criar-marcas" role="group" aria-label="Marca do carrossel">
              {Object.values(brands).map(item => (
                <button
                  key={item.id}
                  type="button"
                  className={draft.brandId === item.id ? 'ativa' : ''}
                  aria-pressed={draft.brandId === item.id}
                  onClick={() => trocarMarca(item.id)}
                >
                  <span className="criar-marca-dot" style={{ background: item.accent }} aria-hidden="true" />
                  {item.nome}
                  <small>{item.handle}</small>
                </button>
              ))}
            </div>
            <p className="criar-dna-resumo">
              <strong>Style DNA {marca.nome}:</strong> {marca.dna.conceito} · {marca.dna.formato}
            </p>
            <div className="criar-modos" role="group" aria-label="Modo de criação">
              {MODOS.map(modo => (
                <button
                  key={modo.id}
                  type="button"
                  className={draft.mode === modo.id ? 'ativo' : ''}
                  aria-pressed={draft.mode === modo.id}
                  onClick={() => salvarDraft({ mode: modo.id })}
                >
                  <strong>{modo.label}</strong>
                  <span>{modo.hint}</span>
                </button>
              ))}
            </div>
            {draft.mode !== 'zero' && (
              <label className="criar-campo">
                <span>{draft.mode === 'template' ? 'Qual estrutura/template?' : 'O que reaproveitar? (link, post ou texto)'}</span>
                <textarea
                  rows={2}
                  placeholder={
                    draft.mode === 'template'
                      ? 'Ex.: estrutura do carrossel SINAIS, 9 slides'
                      : 'Ex.: Reel de sexta sobre prévia, ou cola o texto aqui'
                  }
                  value={draft.fonte}
                  onChange={event => salvarDraft({ fonte: event.target.value })}
                />
              </label>
            )}
            <button type="button" className="criar-gerar" onClick={gerarPedido}>
              Gerar pedido pro zezinho →
            </button>
            <p className="criar-honesto">
              Sem IA fingida: o Studio monta o pedido com tema, marca, modo e Style DNA.
              Tu cola no chat, o roteiro volta e tu aprova aqui.
            </p>
          </section>

          <div className="criar-portao" aria-label="Portão do processo">
            <span>1 · Pedido</span>
            <span aria-hidden="true">→</span>
            <span>2 · Roteiro</span>
            <span aria-hidden="true">→</span>
            <strong>3 · Tua aprovação</strong>
            <span aria-hidden="true">→</span>
            <span>4 · Montagem</span>
          </div>

          <section className="criar-recentes" aria-label="Teus carrosséis">
            <div className="criar-secao-head">
              <h2>Teus carrosséis</h2>
              <span>{projects.length} no Studio</span>
            </div>
            {recentes.length === 0 ? (
              <p className="criar-vazio">Nenhum carrossel ainda — o primeiro nasce do pedido acima.</p>
            ) : (
              <div className="criar-recentes-grid">
                {recentes.map(project => {
                  const capa = project.slides?.[0]
                  return (
                    <button
                      key={project.id}
                      type="button"
                      className="criar-recente"
                      onClick={() => onOpenProject?.(project.id)}
                    >
                      <span className="criar-recente-capa">
                        {capa?.image ? (
                          <img src={capa.image} alt="" />
                        ) : (
                          <>
                            <small>Carrossel · MB Studio</small>
                            <strong>{(capa?.title || project.title || 'MB').slice(0, 42)}</strong>
                          </>
                        )}
                      </span>
                      <span className="criar-recente-info">
                        <strong>{project.title || 'Sem título'}</strong>
                        <small>
                          {project.slides?.length || 0} slides · {project.status || 'Rascunho'}
                        </small>
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </section>
        </>
      )}

      {draft.stage === 'roteiro' && (
        <section className="criar-painel">
          <div className="criar-secao-head">
            <div>
              <div className="eyebrow">PORTÃO DO ROTEIRO · {marca.nome}</div>
              <h2>{draft.tema || 'Roteiro do carrossel'}</h2>
            </div>
            <img className="criar-capivara-mini" src={capivaraApontando} alt="" aria-hidden="true" />
          </div>

          <div className="criar-bloco">
            <div className="criar-bloco-head">
              <h3>1 · Pedido pro zezinho</h3>
              <button type="button" onClick={() => copiar(pedidoTexto, toast, 'Pedido')}>
                Copiar pedido
              </button>
            </div>
            <textarea className="criar-pedido" rows={9} readOnly value={pedidoTexto} aria-label="Pedido estruturado pro zezinho" />
          </div>

          <div className="criar-bloco">
            <div className="criar-bloco-head">
              <h3>2 · Cola o roteiro que voltou</h3>
              <button type="button" onClick={importarRoteiro}>
                Importar roteiro
              </button>
            </div>
            <textarea
              rows={7}
              placeholder={'CAPA: título | corpo\nTESE: título | corpo\nPROVA: título | corpo\nPASSO: título | corpo\nVIRADA: título | corpo\nCTA: título | corpo\nLEGENDA: legenda pronta'}
              value={draft.roteiroColado}
              onChange={event => salvarDraft({ roteiroColado: event.target.value })}
              aria-label="Roteiro colado"
            />
            {erroRoteiro && (
              <p className="criar-erro" role="alert">
                {erroRoteiro}
              </p>
            )}
          </div>

          <div className="criar-bloco">
            <h3>3 · Revisa por função e aprova</h3>
            <div className="criar-roteiro-lista">
              {draft.slides.map((slide, index) => (
                <article key={slide.id} className="criar-roteiro-slide">
                  <span className="criar-funcao">{slide.funcao}</span>
                  <label>
                    <span className="sr-only">Título do slide {index + 1} ({slide.funcao})</span>
                    <input
                      placeholder={`Título — ${slide.funcao}`}
                      value={slide.titulo}
                      onChange={event => patchSlide(slide.id, { titulo: event.target.value })}
                    />
                  </label>
                  <label>
                    <span className="sr-only">Corpo do slide {index + 1} ({slide.funcao})</span>
                    <textarea
                      rows={2}
                      placeholder="Corpo: uma ideia, prova real, sem enrolação"
                      value={slide.corpo}
                      onChange={event => patchSlide(slide.id, { corpo: event.target.value })}
                    />
                  </label>
                </article>
              ))}
            </div>
            <button
              type="button"
              className="criar-gerar"
              disabled={!roteiroPronto(draft.slides)}
              onClick={aprovarRoteiro}
            >
              {draft.aprovadoEm ? 'Roteiro aprovado ✓ Ir pro Editor' : 'Aprovar roteiro e montar →'}
            </button>
            <p className="criar-honesto">
              Nada monta antes da tua aprovação. Editou o roteiro depois de aprovar?
              Aprova de novo pra valer a versão nova.
            </p>
          </div>
        </section>
      )}

      {draft.stage === 'editor' && slideAtual && (
        <section className="criar-editor">
          <div className="criar-secao-head">
            <div>
              <div className="eyebrow">EDITOR · {marca.nome} · {marca.dna.formato}</div>
              <h2>{draft.tema || 'Carrossel'}</h2>
            </div>
            <button type="button" className="criar-secundario" onClick={() => salvarDraft({ stage: 'exportar' })}>
              Exportar →
            </button>
          </div>

          <div className="criar-editor-grid">
            <nav className="criar-rail" aria-label="Slides por função">
              {draft.slides.map((slide, index) => (
                <button
                  key={slide.id}
                  type="button"
                  className={index === slideIndex ? 'ativo' : ''}
                  aria-current={index === slideIndex ? 'true' : undefined}
                  onClick={() => setSlideIndex(index)}
                >
                  <span className="criar-rail-thumb">
                    {anexos[slide.id] ? (
                      <img src={anexos[slide.id].url} alt="" />
                    ) : (
                      <strong>{slide.funcao}</strong>
                    )}
                  </span>
                  <span className="criar-rail-info">
                    <strong>{slide.funcao}</strong>
                    <small>{slide.titulo || 'Sem título ainda'}</small>
                  </span>
                  {anexos[slide.id] && <span className="criar-rail-ok" aria-label="PNG final anexado">✓</span>}
                </button>
              ))}
              <div className="criar-rail-acoes">
                <button type="button" onClick={adicionarSlide}>+ Slide</button>
                <button type="button" onClick={removerSlide}>Remover</button>
              </div>
            </nav>

            <div className="criar-canvas-col">
              <div
                className={`criar-canvas ${marca.dna.formato === '1:1' ? 'quadrado' : ''}`}
                aria-label={`Slide ${slideAtual.funcao}`}
              >
                {anexos[slideAtual.id] ? (
                  <img src={anexos[slideAtual.id].url} alt={`PNG final do slide ${slideAtual.funcao}`} />
                ) : (
                  <>
                    <span className="criar-canvas-funcao">
                      {slideAtual.funcao} · {marca.nome} · {marca.dna.formato}
                    </span>
                    <strong className="criar-canvas-titulo">
                      {slideAtual.titulo || 'Título do slide'}
                    </strong>
                    {slideAtual.corpo && <p>{slideAtual.corpo}</p>}
                    {marca.id === 'mb' && <img className="criar-canvas-capivara" src={capivaraDeOlho} alt="" aria-hidden="true" />}
                    <span className="criar-canvas-handle">{marca.handle}</span>
                  </>
                )}
              </div>
              <div className="criar-thumbs" aria-label="Miniaturas dos slides">
                {draft.slides.map((slide, index) => (
                  <button
                    key={slide.id}
                    type="button"
                    className={index === slideIndex ? 'ativo' : ''}
                    aria-label={`Abrir slide ${slide.funcao}`}
                    onClick={() => setSlideIndex(index)}
                  >
                    {anexos[slide.id] ? (
                      <img src={anexos[slide.id].url} alt="" />
                    ) : (
                      <span>{slide.funcao}</span>
                    )}
                  </button>
                ))}
              </div>

              <div className="criar-bloco">
                <h3>Slide {slideAtual.funcao}</h3>
                <label className="criar-campo">
                  <span>Função</span>
                  <select
                    value={slideAtual.funcao}
                    onChange={event => patchSlide(slideAtual.id, { funcao: event.target.value })}
                  >
                    {FUNCOES.map(funcao => (
                      <option key={funcao} value={funcao}>
                        {funcao}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="criar-campo">
                  <span>Headline</span>
                  <input
                    value={slideAtual.titulo}
                    onChange={event => patchSlide(slideAtual.id, { titulo: event.target.value })}
                  />
                </label>
                <label className="criar-campo">
                  <span>Corpo</span>
                  <textarea
                    rows={3}
                    value={slideAtual.corpo}
                    onChange={event => patchSlide(slideAtual.id, { corpo: event.target.value })}
                  />
                </label>
                <div className="criar-anexo">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    aria-label="Anexar PNG final deste slide"
                    onChange={anexarPng}
                  />
                  <button type="button" className="criar-secundario" onClick={() => fileRef.current?.click()}>
                    {anexos[slideAtual.id] ? 'Trocar PNG final' : 'Anexar PNG final'}
                  </button>
                  {anexos[slideAtual.id] && (
                    <>
                      <span>{anexos[slideAtual.id].nome}</span>
                      <button type="button" className="criar-texto" onClick={removerAnexo}>
                        Remover
                      </button>
                    </>
                  )}
                </div>
                <p className="criar-honesto">
                  Anexo fica nesta sessão pra zipar a peça final. Roteiro, DNA, legenda
                  e link do Canva salvam e sincronizam.
                </p>
              </div>

              <div className="criar-bloco">
                <div className="criar-bloco-head">
                  <h3>Pedir mudança neste slide</h3>
                  <span className="criar-trava">Trava ativa · muda só este slide</span>
                </div>
                <div className="criar-exemplos">
                  {EXEMPLOS_MUDANCA.map(exemplo => (
                    <button key={exemplo} type="button" onClick={() => setMudanca(exemplo)}>
                      {exemplo}
                    </button>
                  ))}
                </div>
                <label className="criar-campo">
                  <span>Mudança no slide {slideAtual.funcao}</span>
                  <textarea
                    rows={2}
                    placeholder="Ex.: deixa o fundo mais suave, o resto fica"
                    value={mudanca}
                    onChange={event => setMudanca(event.target.value)}
                  />
                </label>
                <button type="button" className="criar-gerar" onClick={pedirMudanca}>
                  Copiar pedido com trava
                </button>
                {draft.mudancas.length > 0 && (
                  <ul className="criar-mudancas">
                    {draft.mudancas.slice(0, 4).map(item => (
                      <li key={item.id}>
                        <strong>{item.slideFuncao}:</strong> {item.texto}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <aside className="criar-dna" aria-label={`Style DNA ${marca.nome}`}>
              <div className="criar-dna-head">
                <span>STYLE DNA</span>
                <strong>{marca.nome}</strong>
              </div>
              <label className="criar-campo escuro">
                <span>Conceito</span>
                <textarea
                  rows={2}
                  value={marca.dna.conceito}
                  onChange={event => salvarDna({ conceito: event.target.value })}
                />
              </label>
              <div className="criar-dna-tags" role="group" aria-label="Elementos do Style DNA">
                {marca.dna.tags.map(tag => {
                  const ativa = marca.dna.tagsAtivas.includes(tag)
                  return (
                    <button
                      key={tag}
                      type="button"
                      className={ativa ? 'ativa' : ''}
                      aria-pressed={ativa}
                      onClick={() =>
                        salvarDna({
                          tagsAtivas: ativa
                            ? marca.dna.tagsAtivas.filter(item => item !== tag)
                            : [...marca.dna.tagsAtivas, tag],
                        })
                      }
                    >
                      {tag}
                    </button>
                  )
                })}
              </div>
              <div className="criar-dna-palette">
                {marca.dna.palette.map((cor, index) => (
                  <label key={`${cor.nome}-${index}`}>
                    <span className="criar-swatch" style={{ background: cor.hex }} aria-hidden="true" />
                    <span>{cor.nome}</span>
                    <input
                      aria-label={`Hex de ${cor.nome}`}
                      value={cor.hex}
                      onChange={event =>
                        salvarDna({
                          palette: marca.dna.palette.map((item, i) =>
                            i === index ? { ...item, hex: event.target.value } : item,
                          ),
                        })
                      }
                    />
                  </label>
                ))}
              </div>
              <label className="criar-campo escuro">
                <span>Tipografia</span>
                <textarea
                  rows={2}
                  value={marca.dna.tipografia}
                  onChange={event => salvarDna({ tipografia: event.target.value })}
                />
              </label>
              <div className="criar-dna-formato" role="group" aria-label="Formato do carrossel">
                {['4:5', '1:1'].map(formato => (
                  <button
                    key={formato}
                    type="button"
                    className={marca.dna.formato === formato ? 'ativo' : ''}
                    aria-pressed={marca.dna.formato === formato}
                    onClick={() => salvarDna({ formato })}
                  >
                    {formato}
                  </button>
                ))}
              </div>
              <label className="criar-campo escuro">
                <span>Proibições da casa (uma por linha)</span>
                <textarea
                  rows={6}
                  value={marca.dna.proibicoes.join('\n')}
                  onChange={event =>
                    salvarDna({
                      proibicoes: event.target.value.split('\n').map(linha => linha.trim()).filter(Boolean),
                    })
                  }
                />
              </label>
              <p className="criar-dna-nota">
                DNA editável por marca: salvou aqui, o próximo pedido já nasce com ele.
              </p>
            </aside>
          </div>
        </section>
      )}

      {draft.stage === 'exportar' && (
        <section className="criar-painel">
          <div className="criar-secao-head">
            <div>
              <div className="eyebrow">EXPORTAR · {marca.nome}</div>
              <h2>{draft.tema || 'Carrossel pronto'}</h2>
            </div>
            <span className="criar-check-resumo">
              Design check {checkFeitos}/{DESIGN_CHECK.length}
            </span>
          </div>

          <div className="criar-leque" aria-label="Slides do carrossel">
            {draft.slides.map((slide, index) => (
              <button
                key={slide.id}
                type="button"
                style={{ '--i': index }}
                onClick={() => {
                  setSlideIndex(index)
                  salvarDraft({ stage: 'editor' })
                }}
                aria-label={`Editar slide ${slide.funcao}`}
              >
                {anexos[slide.id] ? (
                  <img src={anexos[slide.id].url} alt="" />
                ) : (
                  <>
                    <small>{slide.funcao}</small>
                    <strong>{slide.titulo || slide.funcao}</strong>
                  </>
                )}
              </button>
            ))}
          </div>

          <div className="criar-export-grid">
            <div className="criar-bloco">
              <h3>Design check MB</h3>
              <div className="criar-check">
                {DESIGN_CHECK.map(item => (
                  <label key={item.id}>
                    <input
                      type="checkbox"
                      checked={Boolean(draft.designCheck[item.id])}
                      onChange={event =>
                        salvarDraft({
                          designCheck: { ...draft.designCheck, [item.id]: event.target.checked },
                        })
                      }
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
              <p className="criar-honesto">
                {checkFeitos === DESIGN_CHECK.length
                  ? '7/7 — pode postar sem medo.'
                  : 'Marca só o que tu conferiu olhando a peça, não de memória.'}
              </p>
            </div>

            <div className="criar-bloco">
              <div className="criar-bloco-head">
                <h3>Legenda pronta</h3>
                <button
                  type="button"
                  onClick={() =>
                    draft.legenda.trim()
                      ? copiar(draft.legenda, toast, 'Legenda')
                      : toast('Escreve ou cola a legenda primeiro.')
                  }
                >
                  Copiar legenda
                </button>
              </div>
              <textarea
                rows={7}
                placeholder="Legenda com CTA de uma ação só"
                value={draft.legenda}
                onChange={event => salvarDraft({ legenda: event.target.value })}
                aria-label="Legenda do post"
              />
              <p className="criar-honesto">{draft.legenda.length}/2200 caracteres</p>
            </div>
          </div>

          <div className="criar-bloco">
            <h3>Saídas</h3>
            <div className="criar-saidas">
              <button type="button" className="criar-gerar" disabled={zipando} onClick={baixarZip}>
                {zipando ? 'Zipando…' : `Baixar ZIP PNG (${draft.slides.length} slides)`}
              </button>
              <button type="button" className="criar-secundario" onClick={montarNoEditor}>
                Montar no Editor do Studio
              </button>
            </div>
            <p className="criar-honesto">
              {anexosCount === draft.slides.length
                ? 'ZIP com os PNGs finais anexados, numerados em ordem.'
                : `${anexosCount}/${draft.slides.length} PNGs finais anexados. Sem anexo, o slide entra como prévia do roteiro ${marca.dna.formato === '1:1' ? '1080×1080' : '1080×1350'} — a peça final nasce no Editor/zezinho.`}
            </p>
            <label className="criar-campo">
              <span>Link do Canva editável deste carrossel</span>
              <input
                inputMode="url"
                placeholder="https://canva.link/…"
                value={draft.canvaUrl}
                onChange={event => salvarDraft({ canvaUrl: event.target.value })}
              />
            </label>
            <div className="criar-saidas">
              <button type="button" className="criar-canva" onClick={abrirCanva}>
                Continuar no Canva ↗
              </button>
              {marca.id === 'mb' && !draft.canvaUrl && (
                <button
                  type="button"
                  className="criar-texto"
                  onClick={() => salvarDraft({ canvaUrl: 'https://canva.link/yrfst6vtqw38cr5' })}
                >
                  Usar link do teste SINAIS
                </button>
              )}
            </div>
            <p className="criar-honesto">
              Canva é ponte editável: cliente ajusta texto e exporta sem te chamar.
              A peça final — capa, capivara oficial, hierarquia fina — nasce no Studio.
            </p>
          </div>
        </section>
      )}
    </div>
  )
}
