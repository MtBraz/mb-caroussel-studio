/* MB Studio v30 + capas reais — telas da Central: pauta visual com
   as 20 capas reais aprovadas, editor de capa a partir da capa real,
   histórico/leitura do funil, radar do nicho e prova
   de conteúdo (story). Estado todo no item management kind 'central'
   via salvarCentral (merge, sem apagar campo nenhum). Sem pesquisa
   automática fingida: pauta/radar entram por importação, manual ou
   pedido copiado pro zezinho. */
import { useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import './CentralV30.css'
import { riseItem } from './anim'
import { formatMoney } from './leads'
import { effectiveStatus, proposalTotal } from './proposals'
import {
  CONTEXTO_PADRAO,
  COVER_ACCENT,
  COVER_BG,
  MAX_PHOTO_DATAURL,
  aprendizadoPauta,
  banco20Cards,
  capaBanco20,
  coverIdDe,
  formatarData,
  fotoDoFunil,
  frescor,
  hojeKey,
  legendaProva,
  leiturasFunil,
  novoCardPauta,
  novoRadarItem,
  novoRascunhoCapa,
  ordenarFeed,
  palavraDominante,
  parseImportPauta,
  parseImportRadar,
  pedidoPauta,
  pedidoRadar,
  radarParaPauta,
  serieFunil,
} from './centralV30.js'
import { BibliotecaCapas, CapaRealImg, carregarImagensCapas } from './capaReal.jsx'
import capivaraDeOlho from './assets/capivara-de-olho.webp'
import capivaraJoia from './assets/capivara-joia.webp'
import capivaraFechou from './assets/capivara-fechou.webp'
import capivaraApontando from './assets/capivara-apontando.webp'
import capivaraPensando from './assets/capivara-pensando.webp'
import capivaraEntediado from './assets/capivara-entediado.webp'

const POSES_V30 = {
  'de-olho': capivaraDeOlho,
  joia: capivaraJoia,
  fechou: capivaraFechou,
  apontando: capivaraApontando,
  pensando: capivaraPensando,
  entediado: capivaraEntediado,
}


async function copiarTexto(texto, toast, mensagem) {
  try {
    await navigator.clipboard.writeText(texto)
    toast?.(mensagem)
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = texto
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    let ok
    try { ok = document.execCommand('copy') } catch { ok = false }
    area.remove()
    toast?.(ok ? mensagem : 'Não consegui copiar automaticamente. Seleciona o texto e copia na mão.')
    return ok
  }
}

function fundoClaro(cor) {
  return ['#F2F0EB', '#FFFFFF', '#D8FF3E'].includes(String(cor || '').toUpperCase())
}

/* ---------------- capa em CSS (feed + prévia do editor) ---------------- */

export function CapaPreview({ titulo, subtitulo, palavra, cta, bg, accent, pose, photo, coverId = '', compacta = false }) {
  if (coverId && capaBanco20(coverId)) {
    return (
      <div className={`v30-capa v30-capa-real${compacta ? ' v30-capa-compacta' : ''}`}>
        <CapaRealImg coverId={coverId} alt={`Capa real: ${titulo || capaBanco20(coverId).dominantWord}`} />
      </div>
    )
  }
  const claro = fundoClaro(bg)
  const palavraFinal = palavraDominante(titulo, palavra)
  const palavraTamanho = Math.min(13.5, 82 / Math.max(palavraFinal.length, 1))
  return (
    <div
      className={`v30-capa${compacta ? ' v30-capa-compacta' : ''}`}
      style={{ background: bg || '#0A0A0A', color: claro ? '#0A0A0A' : '#F2F0EB', '--v30-accent': accent || '#D8FF3E' }}
      role="img"
      aria-label={`Capa: ${titulo || 'sem título'}`}
    >
      <span className="v30-capa-diagonal" aria-hidden="true" />
      <span className="v30-capa-eyebrow">MB · DESENVOLVIMENTO</span>
      <strong className="v30-capa-palavra" style={{ fontSize: `${palavraTamanho}cqw` }}>{palavraFinal}</strong>
      <span className="v30-capa-titulo">{titulo || 'Título da capa'}</span>
      {subtitulo ? <span className="v30-capa-sub">{subtitulo}</span> : null}
      {photo ? (
        <img className="v30-capa-foto" src={photo} alt="" aria-hidden="true" />
      ) : (
        <img className="v30-capa-capivara" src={POSES_V30[pose] || capivaraApontando} alt="" aria-hidden="true" width="420" height="420" />
      )}
      {cta ? <span className="v30-capa-pill">Comenta “{cta}”</span> : null}
    </div>
  )
}

/* ---------------- desenho em canvas (PNG de verdade) ---------------- */

function carregarImagem(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    if (/^https?:\/\//i.test(src)) img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

function quebrarTexto(ctx, texto, maxWidth) {
  const linhas = []
  for (const paragrafo of String(texto || '').split('\n')) {
    let linha = ''
    for (const palavra of paragrafo.split(/\s+/).filter(Boolean)) {
      const tentativa = linha ? `${linha} ${palavra}` : palavra
      if (ctx.measureText(tentativa).width > maxWidth && linha) {
        linhas.push(linha)
        linha = palavra
      } else linha = tentativa
    }
    if (linha) linhas.push(linha)
  }
  return linhas
}

function desenharLinhas(ctx, linhas, x, y, alturaLinha, maxLinhas) {
  let cursor = y
  for (const linha of linhas.slice(0, maxLinhas)) {
    ctx.fillText(linha, x, cursor)
    cursor += alturaLinha
  }
  return cursor
}

function pill(ctx, texto, x, y, accent) {
  ctx.font = '800 40px Inter, Arial, sans-serif'
  const largura = ctx.measureText(texto).width + 64
  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.roundRect(x, y, largura, 76, 38)
  ctx.fill()
  ctx.fillStyle = fundoClaro(accent) ? '#0A0A0A' : '#F2F0EB'
  ctx.textBaseline = 'middle'
  ctx.fillText(texto, x + 32, y + 40)
  ctx.textBaseline = 'alphabetic'
}

async function baixarCanvas(canvas, nome, toast) {
  try {
    const blob = await new Promise((resolve, reject) => {
      try { canvas.toBlob(resolve, 'image/png') } catch (erro) { reject(erro) }
    })
    if (!blob) throw new Error('sem blob')
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = nome
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
    toast?.(`PNG baixado: ${nome}`)
  } catch {
    toast?.('Não consegui gerar o PNG — foto de outro site pode bloquear a exportação. Baixa a foto e sobe pelo upload.')
  }
}

async function desenharCapaPng(draft) {
  const W = 1080
  const H = 1350
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  const coverId = coverIdDe(draft)
  if (coverId && draft.coverMode !== 'css' && !draft.photo) {
    try {
      const imagens = await carregarImagensCapas()
      const img = await carregarImagem(imagens[coverId])
      ctx.drawImage(img, 0, 0, W, H)
      if (draft.showOverlay) {
        const accent = draft.accent || '#D8FF3E'
        const faixaH = 300
        ctx.fillStyle = accent
        ctx.fillRect(0, H - faixaH, W, faixaH)
        ctx.fillStyle = fundoClaro(accent) ? '#0A0A0A' : '#F2F0EB'
        const palavra = palavraDominante(draft.title, draft.dominantWord)
        ctx.font = '800 92px Syne, Arial, sans-serif'
        let tamanho = 92
        while (ctx.measureText(palavra).width > W - 144 && tamanho > 44) {
          tamanho -= 6
          ctx.font = `800 ${tamanho}px Syne, Arial, sans-serif`
        }
        ctx.fillText(palavra, 72, H - faixaH + 118)
        ctx.font = '700 44px Inter, Arial, sans-serif'
        desenharLinhas(ctx, quebrarTexto(ctx, draft.title, W - 144), 72, H - faixaH + 188, 54, 2)
        if (draft.cta) {
          ctx.font = '800 38px Inter, Arial, sans-serif'
          ctx.fillText(`Comenta “${draft.cta}”`, 72, H - 44)
        }
      }
      return canvas
    } catch {
      /* sem a imagem real, cai pra capa montada em CSS abaixo */
    }
  }
  const bg = draft.bg || '#0A0A0A'
  const accent = draft.accent || '#D8FF3E'
  const texto = fundoClaro(bg) ? '#0A0A0A' : '#F2F0EB'
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.moveTo(W * 0.62, 0)
  ctx.lineTo(W, 0)
  ctx.lineTo(W, H * 0.34)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = texto
  ctx.font = '700 34px "JetBrains Mono", monospace'
  ctx.fillText('MB · DESENVOLVIMENTO', 72, 104)
  ctx.font = '800 148px Syne, Arial, sans-serif'
  const palavra = palavraDominante(draft.title, draft.dominantWord)
  let tamanho = 148
  while (ctx.measureText(palavra).width > W - 144 && tamanho > 64) {
    tamanho -= 8
    ctx.font = `800 ${tamanho}px Syne, Arial, sans-serif`
  }
  ctx.fillText(palavra, 68, 104 + tamanho + 24)
  let y = 104 + tamanho + 110
  ctx.font = '800 62px Inter, Arial, sans-serif'
  y = desenharLinhas(ctx, quebrarTexto(ctx, draft.title, W - 144), 72, y, 74, 4)
  if (draft.subtitle) {
    ctx.font = '400 42px Inter, Arial, sans-serif'
    ctx.globalAlpha = 0.82
    y = desenharLinhas(ctx, quebrarTexto(ctx, draft.subtitle, W - 144), 72, y + 18, 54, 3)
    ctx.globalAlpha = 1
  }
  const fonteFoto = draft.photo || POSES_V30[draft.pose] || capivaraApontando
  try {
    const img = await carregarImagem(fonteFoto)
    if (draft.photo) {
      const areaY = Math.max(y + 30, H - 560)
      const areaH = H - areaY
      const escala = Math.max(W / img.width, areaH / img.height)
      const w = img.width * escala
      const h = img.height * escala
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, areaY, W, areaH)
      ctx.clip()
      ctx.drawImage(img, (W - w) / 2, areaY + (areaH - h) / 2, w, h)
      ctx.restore()
    } else {
      ctx.drawImage(img, W - 500, H - 500, 460, 460)
    }
  } catch {
    /* sem foto/capivara o PNG sai só com texto — melhor que travar */
  }
  if (draft.cta) pill(ctx, `Comenta “${draft.cta}”`, 72, H - 128, accent)
  return canvas
}

/* ---------------- 1) pauta visual Pinterest ---------------- */

const FILTROS = [
  { id: 'todos', label: 'Todos' },
  { id: 'novo', label: 'Novos' },
  { id: 'salvo', label: 'Salvos' },
  { id: 'aprovado', label: 'Aprovados' },
  { id: 'descartado', label: 'Descartados' },
]

export function PautaVisual({ estado, salvarCentral, onTransformar, onEditarCapa, toast }) {
  const salvos = useMemo(() => estado.pautaCards || [], [estado.pautaCards])
  const aprendizado = useMemo(() => aprendizadoPauta(salvos), [salvos])
  const [filtro, setFiltro] = useState('todos')
  const [importTexto, setImportTexto] = useState('')
  const [importErro, setImportErro] = useState('')

  const materializados = new Set(salvos.map(card => card.originId).filter(Boolean))
  const direcao = banco20Cards().filter(card => !materializados.has(card.id))
  const feed = ordenarFeed([...salvos, ...direcao], aprendizado)
  const visiveis = filtro === 'todos' ? feed : feed.filter(card => card.status === filtro)
  const aprovados = salvos.filter(card => card.status === 'aprovado')

  function decidir(card, status) {
    const agora = new Date().toISOString()
    if (card.direcao) {
      const copia = novoCardPauta({ ...card, id: undefined, status, originId: card.id, decidedAt: agora })
      salvarCentral({ pautaCards: [copia, ...salvos] })
    } else {
      salvarCentral({
        pautaCards: salvos.map(item => (item.id === card.id ? { ...item, status, decidedAt: agora } : item)),
      })
    }
    toast?.(
      status === 'aprovado' ? 'Aprovada. Ela entra no editor de capa e na prova do dia.'
      : status === 'salvo' ? 'Salva no feed. O Studio aprende com isso.'
      : 'Descartada. O Studio aprende a mostrar menos disso.',
    )
  }

  function importar() {
    const resultado = parseImportPauta(importTexto)
    if (resultado.erro && !resultado.cards.length) {
      setImportErro(resultado.erro)
      return
    }
    setImportErro('')
    salvarCentral({ pautaCards: [...resultado.cards, ...salvos] })
    setImportTexto('')
    toast?.(`${resultado.cards.length} pauta(s) importada(s)${resultado.ignoradas ? `, ${resultado.ignoradas} linha(s) sem título ignorada(s)` : ''}.`)
  }

  return (
    <>
      <motion.section className="central-block" variants={riseItem}>
        <div className="section-header">
          <div>
            <div className="eyebrow">FEED VISUAL · 20 CAPAS REAIS APROVADAS · TU DECIDE</div>
            <h2>Pauta visual</h2>
          </div>
          <button
            type="button"
            className="primary-button"
            onClick={() =>
              copiarTexto(
                pedidoPauta({ contexto: estado.context, aprendizado, referencias: estado.references || [], aprovados }),
                toast,
                'Pedido de pauta copiado. Cola no chat com o zezinho e depois importa o JSON aqui.',
              )
            }
          >
            Copiar pedido ao zezinho
          </button>
        </div>
        <p className="central-note">
          {aprendizado.decisoes === 0
            ? 'Nenhuma decisão salva ainda: o feed mostra as 20 capas reais aprovadas do banco (a mesma cara do teu perfil 2027) e o que tu importar. Salva, aprova ou descarta que o Studio aprende teu gosto por pilar e formato.'
            : `Aprendizado com ${aprendizado.decisoes} decisão(ões) tua(s): ${aprendizado.porPilar.map(item => `${item.chave} ${item.score >= 0 ? '+' : ''}${item.score}`).join(' · ')}. Quem tem score maior sobe no feed.`}
        </p>
        <div className="v30-chips" role="group" aria-label="Filtrar pauta por decisão">
          {FILTROS.map(item => (
            <button
              key={item.id}
              type="button"
              className={filtro === item.id ? 'active' : ''}
              aria-pressed={filtro === item.id}
              onClick={() => setFiltro(item.id)}
            >
              {item.label}
              {item.id !== 'todos' && ` (${feed.filter(card => card.status === item.id).length})`}
            </button>
          ))}
        </div>
        {visiveis.length === 0 ? (
          <p className="central-note">Nada nesse filtro ainda. Decide nos cards de “Novos” ou importa uma pauta abaixo.</p>
        ) : (
          <div className="v30-feed">
            {visiveis.map(card => {
              const idade = frescor(card)
              return (
                <article key={card.id} className={`v30-card status-${card.status}`}>
                  <CapaPreview
                    coverId={coverIdDe(card)}
                    titulo={card.title}
                    subtitulo={card.subtitle}
                    palavra={card.dominantWord}
                    cta={card.cta}
                    bg={card.bg}
                    accent={card.accent}
                    pose={card.pose}
                    compacta
                  />
                  <div className="v30-card-meta">
                    <strong>{card.title}</strong>
                    <small>{card.pillar} · {card.format}{card.cta ? ` · “${card.cta}”` : ''}{card.angle ? ` · ${card.angle}` : ''}</small>
                    <small>Fonte: {card.source || 'Manual'} · {card.direcao ? 'capa aprovada, tema atemporal' : idade.idadeLabel} · {card.direcao ? 'sem validade' : idade.validadeLabel}{idade.vencido && !card.direcao ? ' · VENCIDA' : ''}</small>
                    {card.url ? (
                      <small><a href={card.url} target="_blank" rel="noreferrer">Abrir fonte</a></small>
                    ) : null}
                    <span className={`v30-status v30-status-${card.status}`}>
                      {card.status === 'novo' ? 'Novo' : card.status === 'salvo' ? 'Salvo' : card.status === 'aprovado' ? 'Aprovado' : 'Descartado'}
                    </span>
                  </div>
                  <div className="v30-card-actions">
                    <button type="button" className="primary-button" onClick={() => decidir(card, 'aprovado')}>Aprovar</button>
                    <button type="button" className="ghost-button" onClick={() => decidir(card, 'salvo')}>Salvar</button>
                    <button type="button" className="ghost-button" onClick={() => decidir(card, 'descartado')}>Descartar</button>
                    <button
                      type="button"
                      className="ghost-button"
                      onClick={() => onTransformar({ tema: card.title, format: card.format, cta: card.cta, pillar: card.pillar, angle: card.angle || '', coverId: coverIdDe(card), subtitle: card.subtitle || '', dominantWord: card.dominantWord || '' })}
                    >
                      Criar post
                    </button>
                    <button type="button" className="ghost-button" onClick={() => onEditarCapa(card)}>
                      Editar capa
                    </button>
                    {!card.direcao && (
                      <button
                        type="button"
                        className="ghost-button"
                        aria-label={`Excluir pauta ${card.title}`}
                        onClick={() => salvarCentral({ pautaCards: salvos.filter(item => item.id !== card.id) })}
                      >
                        Excluir
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </motion.section>

      <motion.section className="central-block" variants={riseItem}>
        <div className="section-header">
          <div>
            <div className="eyebrow">IMPORTAR PAUTA · JSON OU LISTA COLADA</div>
            <h2>Colar pauta pronta</h2>
          </div>
        </div>
        <label className="central-field">
          <span>JSON do zezinho ou lista: Título | Pilar | Formato | CTA (uma por linha)</span>
          <textarea
            rows={5}
            value={importTexto}
            onChange={event => setImportTexto(event.target.value)}
            placeholder={'Ex.:\n5 comandos de IA pra post | IA aplicada | Carrossel | IDEIA\nSinais da marca | Branding | Carrossel | SINAIS'}
          />
        </label>
        {importErro && <p className="v30-erro" role="alert">{importErro}</p>}
        <div className="central-card-actions">
          <button type="button" className="primary-button" disabled={!importTexto.trim()} onClick={importar}>
            Importar pro feed
          </button>
        </div>
        <p className="central-note">Importado entra com fonte e data de hoje e validade de 14 dias — frescor visível no card, nada de pauta velha disfarçada de nova.</p>
      </motion.section>

      <ContextoReferencias estado={estado} salvarCentral={salvarCentral} toast={toast} />
    </>
  )
}

function ContextoReferencias({ estado, salvarCentral, toast }) {
  const [contexto, setContexto] = useState({ ...CONTEXTO_PADRAO, ...(estado.context || {}) })
  const referencias = estado.references || []
  const [refForm, setRefForm] = useState({ title: '', url: '', note: '', styleNote: '' })
  const [editandoId, setEditandoId] = useState('')

  const campos = [
    ['nicho', 'Nicho', 'Ex.: design e social media pra negócio local'],
    ['publico', 'Público', 'Ex.: dono de negócio que é a cara da marca'],
    ['oferta', 'Oferta', 'Ex.: site em 7 dias + social media'],
    ['tom', 'Tom', 'Ex.: direto, informal, sem promessa falsa'],
    ['pilares', 'Pilares', 'Ex.: IA aplicada, Branding, Bastidor e venda'],
    ['cta', 'CTA padrão', 'Ex.: comenta IDEIA'],
    ['restricoes', 'Restrições', 'Ex.: sem número inventado, sem copiar referência'],
  ]

  function salvarReferencia() {
    if (!refForm.title.trim() && !refForm.url.trim()) return
    if (editandoId) {
      salvarCentral({
        references: referencias.map(item => (item.id === editandoId ? { ...item, ...refForm } : item)),
      })
      toast?.('Referência atualizada.')
    } else {
      salvarCentral({
        references: [
          { id: crypto.randomUUID(), ...refForm, createdAt: new Date().toISOString() },
          ...referencias,
        ],
      })
      toast?.('Referência guardada na pasta.')
    }
    setRefForm({ title: '', url: '', note: '', styleNote: '' })
    setEditandoId('')
  }

  return (
    <>
      <motion.section className="central-block" variants={riseItem}>
        <div className="section-header">
          <div>
            <div className="eyebrow">CONTEXTO EDITÁVEL · VAI JUNTO NO PEDIDO AO ZEZINHO</div>
            <h2>Contexto da pauta</h2>
          </div>
        </div>
        <div className="v30-form-grid">
          {campos.map(([chave, rotulo, placeholder]) => (
            <label key={chave} className="central-field">
              <span>{rotulo}</span>
              <input
                value={contexto[chave] || ''}
                placeholder={placeholder}
                onChange={event => setContexto({ ...contexto, [chave]: event.target.value })}
              />
            </label>
          ))}
        </div>
        <div className="central-card-actions">
          <button
            type="button"
            className="primary-button"
            onClick={() => {
              salvarCentral({ context: contexto })
              toast?.('Contexto salvo. Ele entra no pedido de pauta e de radar.')
            }}
          >
            Salvar contexto
          </button>
        </div>
      </motion.section>

      <motion.section className="central-block" variants={riseItem}>
        <div className="section-header">
          <div>
            <div className="eyebrow">PASTA DE REFERÊNCIAS · LEITURA DE ESTILO MANUAL</div>
            <h2>Referências</h2>
          </div>
        </div>
        <p className="central-note">O Studio não lê o link sozinho nem finge que leu: tu cola o link e escreve a leitura de estilo com tuas palavras. Ela vai junto no pedido ao zezinho.</p>
        <div className="v30-form-grid">
          <label className="central-field">
            <span>Título</span>
            <input value={refForm.title} onChange={e => setRefForm({ ...refForm, title: e.target.value })} placeholder="Ex.: perfil que para o dedo" />
          </label>
          <label className="central-field">
            <span>Link</span>
            <input value={refForm.url} onChange={e => setRefForm({ ...refForm, url: e.target.value })} placeholder="https://…" inputMode="url" />
          </label>
          <label className="central-field">
            <span>Nota</span>
            <input value={refForm.note} onChange={e => setRefForm({ ...refForm, note: e.target.value })} placeholder="Por que guardou" />
          </label>
          <label className="central-field">
            <span>Leitura de estilo (manual)</span>
            <input value={refForm.styleNote} onChange={e => setRefForm({ ...refForm, styleNote: e.target.value })} placeholder="Ex.: palavra dominante, fundo saturado, olho pra câmera" />
          </label>
        </div>
        <div className="central-card-actions">
          <button type="button" className="primary-button" disabled={!refForm.title.trim() && !refForm.url.trim()} onClick={salvarReferencia}>
            {editandoId ? 'Salvar referência' : 'Guardar referência'}
          </button>
          {editandoId && (
            <button type="button" className="ghost-button" onClick={() => { setEditandoId(''); setRefForm({ title: '', url: '', note: '', styleNote: '' }) }}>
              Cancelar edição
            </button>
          )}
        </div>
        {referencias.length === 0 ? (
          <p className="central-note">Pasta vazia por enquanto. Referência boa guardada aqui vira direção de pauta, não cópia.</p>
        ) : (
          <ul className="central-ideas">
            {referencias.map(item => (
              <li key={item.id} className="central-idea-item">
                <div className="central-queue-copy">
                  <strong>{item.title || item.url}</strong>
                  <small>
                    {item.url ? <a href={item.url} target="_blank" rel="noreferrer">{item.url}</a> : 'sem link'}
                    {item.note ? ` · ${item.note}` : ''}
                  </small>
                  {item.styleNote && <small>Estilo: {item.styleNote}</small>}
                </div>
                <div className="central-card-actions">
                  <button type="button" className="ghost-button" onClick={() => { setEditandoId(item.id); setRefForm({ title: item.title || '', url: item.url || '', note: item.note || '', styleNote: item.styleNote || '' }) }}>
                    Editar
                  </button>
                  <button type="button" className="ghost-button" aria-label={`Excluir referência ${item.title || item.url}`} onClick={() => salvarCentral({ references: referencias.filter(ref => ref.id !== item.id) })}>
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

/* ---------------- 2) editor de capa simplificado ---------------- */

export function EditorCapa({ estado, salvarCentral, posts = [], seedCapa, toast }) {
  const rascunhos = estado.coverDrafts || []
  const cards = (estado.pautaCards || []).filter(card => ['aprovado', 'salvo'].includes(card.status))
  const [draft, setDraft] = useState(() =>
    novoRascunhoCapa(
      seedCapa?.draft || {
        title: cards[0]?.title || '',
        subtitle: cards[0]?.subtitle || '',
        cta: cards[0]?.cta || '',
        coverId: coverIdDe(cards[0]),
        dominantWord: cards[0]?.dominantWord || '',
        bg: cards[0]?.bg,
        accent: cards[0]?.accent,
      },
    ),
  )
  const capaReal = capaBanco20(coverIdDe(draft))
  const modoReal = Boolean(capaReal) && draft.coverMode !== 'css' && !draft.photo
  const [fonte, setFonte] = useState('')
  const [fotoUrl, setFotoUrl] = useState('')
  const [avisoFoto, setAvisoFoto] = useState('')
  const passado = useRef([])
  const futuro = useRef([])
  const ultimoPush = useRef(0)
  const [historico, setHistorico] = useState({ passado: 0, futuro: 0 })
  const fotoInput = useRef(null)

  function atualizar(next, agrupar = false) {
    const agora = Date.now()
    if (!agrupar || agora - ultimoPush.current > 900) {
      passado.current = [...passado.current.slice(-39), draft]
      ultimoPush.current = agora
    }
    futuro.current = []
    setDraft(next)
    setHistorico({ passado: passado.current.length, futuro: 0 })
  }

  function desfazer() {
    const anterior = passado.current[passado.current.length - 1]
    if (!anterior) return
    passado.current = passado.current.slice(0, -1)
    futuro.current = [draft, ...futuro.current]
    setDraft(anterior)
    setHistorico({ passado: passado.current.length, futuro: futuro.current.length })
  }

  function refazer() {
    const proximo = futuro.current[0]
    if (!proximo) return
    futuro.current = futuro.current.slice(1)
    passado.current = [...passado.current, draft]
    setDraft(proximo)
    setHistorico({ passado: passado.current.length, futuro: futuro.current.length })
  }

  function escolherFonte(valor) {
    setFonte(valor)
    const [tipo, idFonte] = valor.split(/:(.+)/)
    if (tipo === 'pauta') {
      const card = (estado.pautaCards || []).find(item => item.id === idFonte)
      if (card) atualizar(novoRascunhoCapa({
        sourceType: 'pauta', sourceId: card.id, title: card.title, subtitle: card.subtitle,
        cta: card.cta, bg: card.bg, accent: card.accent, pose: card.pose, dominantWord: card.dominantWord,
        coverId: coverIdDe(card), coverMode: 'real',
      }))
    } else if (tipo === 'post') {
      const post = posts.find(item => item.id === idFonte)
      if (post) atualizar(novoRascunhoCapa({
        sourceType: 'post', sourceId: post.id, title: post.title, cta: post.cta || '',
        photo: post.cover || '', coverId: coverIdDe(post), coverMode: 'real',
      }))
    } else if (tipo === 'rascunho') {
      const salvo = rascunhos.find(item => item.id === idFonte)
      if (salvo) atualizar({ ...salvo })
    }
  }

  function escolherCapaReal(coverId) {
    const capa = capaBanco20(coverId)
    if (!capa) {
      atualizar({ ...draft, coverId: '', coverMode: 'css' })
      return
    }
    atualizar({
      ...draft,
      sourceType: 'banco20',
      sourceId: capa.coverId,
      coverId: capa.coverId,
      coverMode: 'real',
      photo: '',
      title: capa.title,
      subtitle: capa.subtitle,
      dominantWord: capa.dominantWord,
      cta: capa.cta,
      bg: capa.bg,
      accent: capa.accent,
    })
    setAvisoFoto('')
  }

  async function subirFoto(file) {
    if (!file) return
    try {
      const url = URL.createObjectURL(file)
      const img = await carregarImagem(url)
      const escala = Math.min(1, 1080 / img.width, 1350 / img.height)
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * escala)
      canvas.height = Math.round(img.height * escala)
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82)
      atualizar({ ...draft, photo: dataUrl })
      setAvisoFoto(
        dataUrl.length > MAX_PHOTO_DATAURL
          ? 'Foto grande demais pra salvar no estado (nuvem/backup): ela fica só nesta sessão do editor e entra no PNG, mas o rascunho salvo vai sem ela.'
          : '',
      )
    } catch {
      toast?.('Não consegui ler essa foto. Tenta outra imagem.')
    }
  }

  function salvarRascunho() {
    const limpo = novoRascunhoCapa(draft)
    const semAtual = rascunhos.filter(item => item.id !== limpo.id)
    salvarCentral({ coverDrafts: [limpo, ...semAtual].slice(0, 20) })
    setDraft({ ...draft, id: limpo.id })
    toast?.(
      limpo.photoOmitida
        ? 'Rascunho salvo sem a foto (grande demais pro estado). Baixa o PNG agora pra não perder.'
        : 'Rascunho de capa salvo no Studio.',
    )
  }

  return (
    <motion.section className="central-block" variants={riseItem}>
      <div className="section-header">
        <div>
          <div className="eyebrow">CAPA 4:5 · PNG 1080×1350 · SINAL LIMA</div>
          <h2>Editor de capa</h2>
        </div>
      </div>
      <div className="v30-editor-grid">
        <div className="v30-editor-preview">
          {modoReal ? (
            <div className="v30-capa v30-capa-real v30-capa-editor">
              <CapaRealImg coverId={capaReal.coverId} alt={`Capa real: ${capaReal.dominantWord}`} />
              {draft.showOverlay && (
                <div
                  className="v30-capa-faixa"
                  style={{
                    background: draft.accent || '#D8FF3E',
                    color: fundoClaro(draft.accent) ? '#0A0A0A' : '#F2F0EB',
                  }}
                >
                  <strong>{palavraDominante(draft.title, draft.dominantWord)}</strong>
                  <span>{draft.title}</span>
                  {draft.cta && <small>Comenta “{draft.cta}”</small>}
                </div>
              )}
            </div>
          ) : (
            <CapaPreview
              titulo={draft.title}
              subtitulo={draft.subtitle}
              palavra={draft.dominantWord}
              cta={draft.cta}
              bg={draft.bg}
              accent={draft.accent}
              pose={draft.pose}
              photo={draft.photo}
            />
          )}
          {modoReal && (
            <p className="central-note">
              Capa real nº {capaReal.n} do banco de 20 — {capaReal.dominantWord}, CTA {capaReal.cta}.
              Baixa o PNG do jeito que ela é, ou liga a faixa editável pra trocar palavra, título e CTA por cima.
            </p>
          )}
          <div className="central-card-actions">
            <button type="button" className="ghost-button" disabled={!historico.passado} onClick={desfazer}>Desfazer</button>
            <button type="button" className="ghost-button" disabled={!historico.futuro} onClick={refazer}>Refazer</button>
            <button
              type="button"
              className="primary-button"
              onClick={async () => baixarCanvas(await desenharCapaPng(draft), `capa-mb-${hojeKey()}.png`, toast)}
            >
              Baixar PNG 1080×1350
            </button>
            <button type="button" className="ghost-button" onClick={salvarRascunho}>Salvar rascunho</button>
          </div>
          {avisoFoto && <p className="v30-erro" role="note">{avisoFoto}</p>}
        </div>

        <div className="v30-editor-form">
          <div className="central-field">
            <span>Biblioteca de capas reais · banco de 20 aprovadas</span>
            <BibliotecaCapas value={coverIdDe(draft)} onChange={escolherCapaReal} permitirLimpar />
          </div>
          {capaReal && (
            <div className="v30-chips" role="group" aria-label="Modo da capa">
              <button
                type="button"
                className={modoReal ? 'active' : ''}
                aria-pressed={modoReal}
                onClick={() => atualizar({ ...draft, coverMode: 'real', photo: '' })}
              >
                Capa real
              </button>
              <button
                type="button"
                className={!modoReal ? 'active' : ''}
                aria-pressed={!modoReal}
                onClick={() => atualizar({ ...draft, coverMode: 'css' })}
              >
                Montar do zero
              </button>
              {modoReal && (
                <button
                  type="button"
                  className={draft.showOverlay ? 'active' : ''}
                  aria-pressed={Boolean(draft.showOverlay)}
                  onClick={() => atualizar({ ...draft, showOverlay: !draft.showOverlay })}
                >
                  Faixa editável por cima
                </button>
              )}
            </div>
          )}
          <label className="central-field">
            <span>Partir de</span>
            <select value={fonte} onChange={event => escolherFonte(event.target.value)}>
              <option value="">Capa em branco / atual</option>
              {cards.length > 0 && (
                <optgroup label="Pauta aprovada/salva">
                  {cards.map(card => (
                    <option key={card.id} value={`pauta:${card.id}`}>{card.status === 'aprovado' ? '✓ ' : ''}{card.title}</option>
                  ))}
                </optgroup>
              )}
              {posts.length > 0 && (
                <optgroup label="Posts do calendário">
                  {posts.slice(0, 30).map(post => (
                    <option key={post.id} value={`post:${post.id}`}>{post.title || 'Post sem título'} · {formatarData(post.date)}</option>
                  ))}
                </optgroup>
              )}
              {rascunhos.length > 0 && (
                <optgroup label="Rascunhos salvos">
                  {rascunhos.map(item => (
                    <option key={item.id} value={`rascunho:${item.id}`}>{item.title || 'Rascunho sem título'}</option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>
          <label className="central-field">
            <span>{modoReal && draft.showOverlay ? 'Título da faixa' : 'Título'}</span>
            <textarea rows={2} value={draft.title} onChange={e => atualizar({ ...draft, title: e.target.value }, true)} placeholder="Título que para o dedo" />
          </label>
          <label className="central-field">
            <span>{modoReal && draft.showOverlay ? 'Palavra da faixa' : 'Palavra dominante (vazio = automática)'}</span>
            <input value={draft.dominantWord || ''} onChange={e => atualizar({ ...draft, dominantWord: e.target.value.toUpperCase() }, true)} placeholder={palavraDominante(draft.title)} />
          </label>
          <label className="central-field">
            <span>Subtítulo</span>
            <input value={draft.subtitle} onChange={e => atualizar({ ...draft, subtitle: e.target.value }, true)} placeholder="Sem repetir a palavra dominante" />
          </label>
          <label className="central-field">
            <span>Palavra-chave (CTA)</span>
            <input value={draft.cta} onChange={e => atualizar({ ...draft, cta: e.target.value.toUpperCase() }, true)} placeholder="IDEIA" />
          </label>
          {!modoReal && (
          <div className="v30-swatches" role="group" aria-label="Cor de fundo">
            <span>Fundo</span>
            {COVER_BG.map(cor => (
              <button key={cor} type="button" className={draft.bg === cor ? 'active' : ''} style={{ background: cor }} aria-label={`Fundo ${cor}`} aria-pressed={draft.bg === cor} onClick={() => atualizar({ ...draft, bg: cor })} />
            ))}
            <input type="color" value={draft.bg} aria-label="Cor de fundo personalizada" onChange={e => atualizar({ ...draft, bg: e.target.value.toUpperCase() }, true)} />
          </div>
          )}
          <div className="v30-swatches" role="group" aria-label="Cor de destaque">
            <span>{modoReal ? 'Faixa' : 'Destaque'}</span>
            {COVER_ACCENT.map(cor => (
              <button key={cor} type="button" className={draft.accent === cor ? 'active' : ''} style={{ background: cor }} aria-label={`Destaque ${cor}`} aria-pressed={draft.accent === cor} onClick={() => atualizar({ ...draft, accent: cor })} />
            ))}
            <input type="color" value={draft.accent} aria-label="Cor de destaque personalizada" onChange={e => atualizar({ ...draft, accent: e.target.value.toUpperCase() }, true)} />
          </div>
          {!modoReal && (
          <label className="central-field">
            <span>Capivara (sem foto)</span>
            <select value={draft.pose} onChange={e => atualizar({ ...draft, pose: e.target.value })}>
              {Object.keys(POSES_V30).map(pose => (
                <option key={pose} value={pose}>{pose}</option>
              ))}
            </select>
          </label>
          )}
          {modoReal && (
            <p className="central-note">Pose e fundo já estão na capa real. Pra trocar pose, cor de fundo ou foto, usa “Montar do zero” — título, palavra, CTA e cor da faixa continuam editáveis aqui.</p>
          )}
          <div className="central-idea-row">
            <button type="button" className="ghost-button" onClick={() => fotoInput.current?.click()}>
              {draft.photo ? 'Trocar foto (upload)' : 'Foto por upload'}
            </button>
            {draft.photo && (
              <button type="button" className="ghost-button" onClick={() => { atualizar({ ...draft, photo: '' }); setAvisoFoto('') }}>
                Voltar pra capivara
              </button>
            )}
            <input
              ref={fotoInput}
              type="file"
              accept="image/*"
              hidden
              onChange={event => { subirFoto(event.target.files?.[0]); event.target.value = '' }}
            />
          </div>
          <div className="central-idea-row">
            <label className="central-field">
              <span>Ou foto por URL</span>
              <input value={fotoUrl} onChange={e => setFotoUrl(e.target.value)} placeholder="https://…" inputMode="url" />
            </label>
            <button
              type="button"
              className="ghost-button"
              disabled={!/^https?:\/\//i.test(fotoUrl.trim())}
              onClick={() => { atualizar({ ...draft, photo: fotoUrl.trim() }); setAvisoFoto('Foto por URL: se o site dela bloquear, o PNG pode sair sem foto — nesse caso sobe por upload.') }}
            >
              Usar URL
            </button>
          </div>
          {rascunhos.length > 0 && (
            <p className="central-note">{rascunhos.length} rascunho(s) salvo(s) — abre em “Partir de”. Guardamos os 20 mais recentes.</p>
          )}
        </div>
      </div>
    </motion.section>
  )
}

/* ---------------- 3) histórico/leitura do funil + 5) prova ---------------- */

const METRICAS = [
  { id: 'alcance', label: 'Alcance (placar)' },
  { id: 'conversas', label: 'Conversas (placar)' },
  { id: 'leadsNovos', label: 'Leads novos (CRM)' },
  { id: 'propostasEnviadas', label: 'Propostas enviadas' },
  { id: 'fotoLeads', label: 'Foto do funil: leads' },
]

function GraficoFunil({ serie, metrica }) {
  const pontos = serie
    .map(row => ({ date: row.date, valor: row[metrica] }))
    .filter(ponto => ponto.valor !== null && ponto.valor !== undefined)
  if (!pontos.length) {
    return <p className="central-note">Sem ponto nessa métrica ainda — ela só aparece com dado real datado (placar, CRM, proposta ou foto do funil).</p>
  }
  const W = 640
  const H = 220
  const pad = 36
  const max = Math.max(...pontos.map(p => p.valor), 1)
  const x = i => (pontos.length === 1 ? W / 2 : pad + (i * (W - pad * 2)) / (pontos.length - 1))
  const y = valor => H - pad - (valor / max) * (H - pad * 2)
  const resumo = pontos.map(p => `${formatarData(p.date)}: ${p.valor}`).join('; ')
  return (
    <figure className="v30-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Gráfico com ${pontos.length} ponto(s). ${resumo}`} preserveAspectRatio="xMidYMid meet">
        <line x1={pad} y1={H - pad} x2={W - pad} y2={H - pad} className="v30-chart-axis" />
        {pontos.length > 1 && (
          <polyline points={pontos.map((p, i) => `${x(i)},${y(p.valor)}`).join(' ')} className="v30-chart-line" fill="none" />
        )}
        {pontos.map((p, i) => (
          <circle key={p.date} cx={x(i)} cy={y(p.valor)} r="6" className="v30-chart-dot">
            <title>{`${formatarData(p.date)}: ${p.valor}`}</title>
          </circle>
        ))}
        <text x={pad} y={20} className="v30-chart-text">máx {max.toLocaleString('pt-BR')}</text>
        <text x={pad} y={H - 8} className="v30-chart-text">{formatarData(pontos[0].date)}</text>
        <text x={W - pad} y={H - 8} textAnchor="end" className="v30-chart-text">{formatarData(pontos[pontos.length - 1].date)}</text>
      </svg>
      <figcaption className="central-note">
        {pontos.length} data(s) com dado real. Ponto é dia que existe no Studio — não ligamos dia sem dado nem inventamos histórico passado.
      </figcaption>
    </figure>
  )
}

export function Funil({ estado, salvarCentral, posts = [], leads = [], proposals = [], resumoDia = '', pautaHoje = [], toast }) {
  const snapshots = useMemo(() => estado.funnelSnapshots || [], [estado.funnelSnapshots])
  const serie = useMemo(
    () => serieFunil({ posts, leads, proposals, snapshots }),
    [posts, leads, proposals, snapshots],
  )
  const leituras = leiturasFunil({ posts, leads, proposals })
  const [metrica, setMetrica] = useState('alcance')
  const abertas = proposals.filter(p => effectiveStatus(p) === 'enviada')
  const valorAberto = abertas.reduce((sum, p) => sum + proposalTotal(p), 0)
  const fotoHoje = snapshots.find(snap => snap.date === hojeKey())

  function registrarFoto() {
    const foto = fotoDoFunil({ leads, proposalsAbertas: abertas.length, valorAberto, posts })
    salvarCentral({
      funnelSnapshots: [...snapshots.filter(snap => snap.date !== foto.date), foto]
        .sort((a, b) => a.date.localeCompare(b.date)),
    })
    toast?.(fotoHoje ? 'Foto de hoje atualizada com os números de agora.' : 'Foto do funil de hoje registrada. Amanhã ela vira histórico de verdade.')
  }

  return (
    <>
      <motion.section className="central-block" variants={riseItem}>
        <div className="section-header">
          <div>
            <div className="eyebrow">HISTÓRICO SÓ DE DATA QUE EXISTE · SEM PASSADO INVENTADO</div>
            <h2>Funil no tempo</h2>
          </div>
          <button type="button" className="primary-button" onClick={registrarFoto}>
            {fotoHoje ? 'Atualizar foto de hoje' : 'Registrar foto de hoje'}
          </button>
        </div>
        {serie.length === 0 ? (
          <div className="central-empty">
            <img src={capivaraPensando} alt="" aria-hidden="true" width="420" height="420" />
            <div>
              <strong>Funil ainda sem histórico, e tudo bem.</strong>
              <p>
                Preenche o placar de um post, alimenta o CRM ou registra a foto de hoje aqui em
                cima. O gráfico nasce de data real — passado que não foi registrado não é
                inventado.
              </p>
            </div>
          </div>
        ) : (
          <>
            <label className="central-field v30-metric">
              <span>Métrica</span>
              <select value={metrica} onChange={event => setMetrica(event.target.value)}>
                {METRICAS.map(item => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </select>
            </label>
            <GraficoFunil serie={serie} metrica={metrica} />
            <details className="v30-table-wrap">
              <summary>Ver os números por data (tabela)</summary>
              <div className="v30-table-scroll">
                <table className="v30-table">
                  <thead>
                    <tr><th>Data</th><th>Alcance</th><th>Conversas</th><th>Leads novos</th><th>Propostas env.</th><th>Foto: leads</th></tr>
                  </thead>
                  <tbody>
                    {serie.map(row => (
                      <tr key={row.date}>
                        <td>{formatarData(row.date)}</td>
                        <td>{row.postsComPlacar ? row.alcance.toLocaleString('pt-BR') : '—'}</td>
                        <td>{row.postsComPlacar ? row.conversas : '—'}</td>
                        <td>{row.leadsNovos || '—'}</td>
                        <td>{row.propostasEnviadas || '—'}</td>
                        <td>{row.fotoLeads ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </>
        )}
        {leituras.length > 0 && (
          <div className="central-readings">
            <div className="eyebrow">LEITURA DO FUNIL · FRASE COM A CONTA</div>
            {leituras.map(leitura => (
              <article key={leitura.id} className="central-reading">
                <strong>{leitura.frase}</strong>
                <small>{leitura.conta}</small>
              </article>
            ))}
          </div>
        )}
        {snapshots.length > 0 && (
          <p className="central-note">
            {snapshots.length} foto(s) do funil registrada(s), a última em {formatarData(snapshots[snapshots.length - 1].date)} com {snapshots[snapshots.length - 1].leadsTotal} lead(s) e {formatMoney(snapshots[snapshots.length - 1].valorAberto || 0)} em proposta aberta.
          </p>
        )}
      </motion.section>

      <ProvaStory estado={estado} resumoDia={resumoDia} pautaHoje={pautaHoje} toast={toast} />
    </>
  )
}

async function desenharStoryPng({ resumoDia, pauta, dataLabel }) {
  const W = 1080
  const H = 1920
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#0A0A0A'
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = '#D8FF3E'
  ctx.beginPath()
  ctx.moveTo(W * 0.55, 0)
  ctx.lineTo(W, 0)
  ctx.lineTo(W, H * 0.22)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#F2F0EB'
  ctx.font = '700 36px "JetBrains Mono", monospace'
  ctx.fillText(`MB · ${dataLabel.toUpperCase()}`, 72, 130)
  ctx.font = '800 104px Syne, Arial, sans-serif'
  ctx.fillText('BASTIDOR', 68, 270)
  ctx.fillStyle = '#D8FF3E'
  ctx.fillText('DE HOJE', 68, 392)
  ctx.fillStyle = '#F2F0EB'
  ctx.font = '400 48px Inter, Arial, sans-serif'
  let y = desenharLinhas(ctx, quebrarTexto(ctx, resumoDia, W - 144), 72, 510, 64, 6)
  if (pauta.length) {
    y += 56
    ctx.font = '700 34px "JetBrains Mono", monospace'
    ctx.fillStyle = '#D8FF3E'
    ctx.fillText('NA PAUTA', 72, y)
    y += 30
    ctx.fillStyle = '#F2F0EB'
    ctx.font = '700 46px Inter, Arial, sans-serif'
    for (const item of pauta.slice(0, 3)) {
      y = desenharLinhas(ctx, quebrarTexto(ctx, `• ${item.title || item.hook}`, W - 144), 72, y + 62, 58, 2)
    }
  }
  try {
    const img = await carregarImagem(capivaraApontando)
    ctx.drawImage(img, W - 540, H - 620, 480, 480)
  } catch { /* story sai sem capivara antes de travar */ }
  pill(ctx, 'Comenta “IDEIA”', 72, H - 170, '#D8FF3E')
  return canvas
}

function ProvaStory({ estado, resumoDia, pautaHoje, toast }) {
  const aprovados = (estado.pautaCards || []).filter(card => card.status === 'aprovado').slice(0, 3)
  const pauta = aprovados.length ? aprovados : pautaHoje.slice(0, 3)
  const dataLabel = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long' }).format(new Date())
  const legenda = legendaProva({ resumo: resumoDia, pauta, dataLabel })

  return (
    <motion.section className="central-block" variants={riseItem}>
      <div className="section-header">
        <div>
          <div className="eyebrow">PROVA DE CONTEÚDO · STORY 9:16 · PNG 1080×1920</div>
          <h2>Story do dia</h2>
        </div>
      </div>
      <div className="v30-story-grid">
        <div className="v30-story" role="img" aria-label={`Story do dia: ${resumoDia}`}>
          <span className="v30-capa-diagonal" aria-hidden="true" />
          <span className="v30-capa-eyebrow">MB · {dataLabel.toUpperCase()}</span>
          <strong className="v30-story-titulo">BASTIDOR<br /><span>DE HOJE</span></strong>
          <p>{resumoDia}</p>
          {pauta.length > 0 && (
            <div className="v30-story-pauta">
              <span>NA PAUTA</span>
              {pauta.map(item => (
                <p key={item.id || item.title || item.hook}>• {item.title || item.hook}</p>
              ))}
            </div>
          )}
          <img src={capivaraApontando} alt="" aria-hidden="true" width="420" height="420" />
          <span className="v30-capa-pill">Comenta “IDEIA”</span>
        </div>
        <div className="v30-story-side">
          <p className="central-note">
            {aprovados.length
              ? 'Pauta do story: teus cards aprovados no feed visual.'
              : 'Sem card aprovado ainda: o story usa a pauta de hoje dos pilares. Aprova no feed que ela entra aqui.'}
          </p>
          <label className="central-field">
            <span>Legenda pronta</span>
            <textarea rows={7} readOnly value={legenda} />
          </label>
          <div className="central-card-actions">
            <button
              type="button"
              className="primary-button"
              onClick={async () => baixarCanvas(await desenharStoryPng({ resumoDia, pauta, dataLabel }), `story-mb-${hojeKey()}.png`, toast)}
            >
              Baixar PNG 1080×1920
            </button>
            <button type="button" className="ghost-button" onClick={() => copiarTexto(legenda, toast, 'Legenda copiada.')}>
              Copiar legenda
            </button>
          </div>
        </div>
      </div>
    </motion.section>
  )
}

/* ---------------- 4) radar do nicho ---------------- */

export function Radar({ estado, salvarCentral, onVerPauta, toast }) {
  const itens = [...(estado.radarItems || [])].sort(
    (a, b) => b.relevance - a.relevance || String(b.date).localeCompare(String(a.date)),
  )
  const [form, setForm] = useState({ title: '', source: '', date: hojeKey(), url: '', relevance: 3, note: '', validUntil: '' })
  const [importTexto, setImportTexto] = useState('')
  const [importErro, setImportErro] = useState('')

  function adicionarManual() {
    if (!form.title.trim()) return
    const item = novoRadarItem({ ...form, validUntil: form.validUntil || undefined })
    salvarCentral({ radarItems: [item, ...(estado.radarItems || [])] })
    setForm({ title: '', source: '', date: hojeKey(), url: '', relevance: 3, note: '', validUntil: '' })
    toast?.('Item no radar, com fonte e validade.')
  }

  function importar() {
    const resultado = parseImportRadar(importTexto)
    if (resultado.erro && !resultado.items.length) {
      setImportErro(resultado.erro)
      return
    }
    setImportErro('')
    salvarCentral({ radarItems: [...resultado.items, ...(estado.radarItems || [])] })
    setImportTexto('')
    toast?.(`${resultado.items.length} item(ns) de radar importado(s)${resultado.ignoradas ? `, ${resultado.ignoradas} sem título ignorado(s)` : ''}.`)
  }

  function converter(item) {
    const card = radarParaPauta(item)
    salvarCentral({
      pautaCards: [card, ...(estado.pautaCards || [])],
      radarItems: (estado.radarItems || []).map(radar =>
        radar.id === item.id ? { ...radar, convertedCardId: card.id } : radar,
      ),
    })
    toast?.('Virou card na pauta visual, com a fonte junto.')
  }

  return (
    <>
      <motion.section className="central-block" variants={riseItem}>
        <div className="section-header">
          <div>
            <div className="eyebrow">RADAR DO NICHO · SÓ FONTE REAL, NADA INVENTADO</div>
            <h2>Radar</h2>
          </div>
          <button
            type="button"
            className="primary-button"
            onClick={() =>
              copiarTexto(
                pedidoRadar({ contexto: estado.context, radar: itens }),
                toast,
                'Pedido de radar copiado. Cola no chat com o zezinho e importa o JSON aqui.',
              )
            }
          >
            Copiar pedido ao zezinho
          </button>
        </div>
        {itens.length === 0 ? (
          <div className="central-empty">
            <img src={capivaraDeOlho} alt="" aria-hidden="true" width="420" height="420" />
            <div>
              <strong>Radar vazio, sem notícia fingida.</strong>
              <p>
                O Studio não busca notícia sozinho. Copia o pedido pro zezinho pesquisar com
                fonte, cola o JSON aqui, ou cadastra manual o que tu viu. Item bom vira pauta
                num toque.
              </p>
            </div>
          </div>
        ) : (
          <ul className="central-ideas">
            {itens.map(item => {
              const idade = frescor({ ...item, createdAt: item.date })
              return (
                <li key={item.id} className="central-idea-item">
                  <div className="central-queue-copy">
                    <strong>{item.title}</strong>
                    <small>
                      {item.source} · {formatarData(item.date)} ({idade.idadeLabel}) · relevância {item.relevance}/5 · {idade.validadeLabel}
                      {idade.vencido ? ' · VENCIDO' : ''}
                    </small>
                    {item.note && <small>{item.note}</small>}
                    {item.url && (
                      <small><a href={item.url} target="_blank" rel="noreferrer">Abrir fonte</a></small>
                    )}
                    {item.convertedCardId && <small>Já virou pauta ✓</small>}
                  </div>
                  <div className="central-card-actions">
                    {!item.convertedCardId && (
                      <button type="button" className="primary-button" onClick={() => converter(item)}>
                        Virar pauta
                      </button>
                    )}
                    {item.convertedCardId && (
                      <button type="button" className="ghost-button" onClick={onVerPauta}>Ver na pauta</button>
                    )}
                    <button
                      type="button"
                      className="ghost-button"
                      aria-label={`Excluir do radar ${item.title}`}
                      onClick={() => salvarCentral({ radarItems: (estado.radarItems || []).filter(radar => radar.id !== item.id) })}
                    >
                      Excluir
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </motion.section>

      <motion.section className="central-block" variants={riseItem}>
        <div className="section-header">
          <div>
            <div className="eyebrow">CADASTRO MANUAL</div>
            <h2>Vi algo no nicho</h2>
          </div>
        </div>
        <div className="v30-form-grid">
          <label className="central-field">
            <span>Título</span>
            <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="O que aconteceu / o que viu" />
          </label>
          <label className="central-field">
            <span>Fonte</span>
            <input value={form.source} onChange={e => setForm({ ...form, source: e.target.value })} placeholder="Ex.: Instagram do @…, portal, evento" />
          </label>
          <label className="central-field">
            <span>Data</span>
            <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} />
          </label>
          <label className="central-field">
            <span>URL</span>
            <input value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} placeholder="https://…" inputMode="url" />
          </label>
          <label className="central-field">
            <span>Relevância</span>
            <select value={form.relevance} onChange={e => setForm({ ...form, relevance: Number(e.target.value) })}>
              {[5, 4, 3, 2, 1].map(nivel => (
                <option key={nivel} value={nivel}>{nivel}/5</option>
              ))}
            </select>
          </label>
          <label className="central-field">
            <span>Validade (vazio = 7 dias)</span>
            <input type="date" value={form.validUntil} onChange={e => setForm({ ...form, validUntil: e.target.value })} />
          </label>
          <label className="central-field">
            <span>Nota</span>
            <input value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} placeholder="Ângulo que tu enxergou" />
          </label>
        </div>
        <div className="central-card-actions">
          <button type="button" className="primary-button" disabled={!form.title.trim()} onClick={adicionarManual}>
            Guardar no radar
          </button>
        </div>
      </motion.section>

      <motion.section className="central-block" variants={riseItem}>
        <div className="section-header">
          <div>
            <div className="eyebrow">IMPORTAR RADAR · JSON OU LISTA COLADA</div>
            <h2>Colar radar pronto</h2>
          </div>
        </div>
        <label className="central-field">
          <span>JSON do zezinho ou lista: Título | Fonte | AAAA-MM-DD | URL | relevância 1-5</span>
          <textarea
            rows={5}
            value={importTexto}
            onChange={event => setImportTexto(event.target.value)}
            placeholder={'Ex.:\nInstagram testa formato novo | Portal X | 2026-12-23 | https://… | 4'}
          />
        </label>
        {importErro && <p className="v30-erro" role="alert">{importErro}</p>}
        <div className="central-card-actions">
          <button type="button" className="primary-button" disabled={!importTexto.trim()} onClick={importar}>
            Importar pro radar
          </button>
        </div>
      </motion.section>
    </>
  )
}
