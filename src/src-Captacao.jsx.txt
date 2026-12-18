import { useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import './Captacao.css'
import { riseItem, spotlightMove, staggerContainer, useFeedback } from './anim'
import { formatDateKey } from './leads'
import {
  FILTROS,
  PORTES,
  QUANTIDADES,
  REGIOES,
  SEGMENTOS,
  TIPOS_RESPOSTA,
  captacaoState,
  leadDaImportacao,
  marcarDuplicados,
  novoPerfil,
  parseFilaImportacao,
  pedidoBuscaTexto,
  perfilSecando,
  regioesLabel,
  registrarBuscaNoPerfil,
  resumoCaptacao,
  segmentoLabel,
  upsertCaptacao,
} from './captacao'

/* Captação assistida (v22): perfil que vende + pedido de busca +
   importação da fila do zezinho + frases do kit editáveis.
   O Studio NÃO busca sozinho e NÃO manda mensagem: organiza o
   pedido, recebe a fila qualificada e o Matheus aborda com a voz
   dele. Estado mora em management[] (kind 'captacao'), sem SQL novo. */

async function copiarTexto(texto, toast, mensagem) {
  try {
    await navigator.clipboard.writeText(texto)
    toast(mensagem)
    return true
  } catch {
    toast('Não consegui copiar automaticamente — seleciona o texto e copia na mão.')
    return false
  }
}

function PerfilEditor({ perfil, onSave, onDelete, onClose }) {
  const [draft, setDraft] = useState(perfil)

  function patch(changes) {
    setDraft(previous => ({ ...previous, ...changes }))
  }

  function toggleRegiao(regiao) {
    const regioes = draft.regioes.includes(regiao)
      ? draft.regioes.filter(item => item !== regiao)
      : [...draft.regioes, regiao]
    patch({ regioes })
  }

  function toggleFiltro(id) {
    patch({ filtros: { ...draft.filtros, [id]: !draft.filtros[id] } })
  }

  return (
    <div className="captacao-editor">
      <label className="form-field full">
        Nome do perfil
        <input
          value={draft.nome}
          onChange={event => patch({ nome: event.target.value })}
          placeholder="Ex.: Arquitetas Valparaíso"
        />
      </label>

      <div className="captacao-field-label">Segmento</div>
      <div className="captacao-chips">
        {SEGMENTOS.map(segmento => (
          <button
            key={segmento}
            type="button"
            className={`captacao-chip ${draft.segmento === segmento ? 'active' : ''}`}
            onClick={() => patch({ segmento })}
          >
            {segmento}
          </button>
        ))}
      </div>
      {draft.segmento === 'Outro' && (
        <label className="form-field full">
          Qual segmento?
          <input
            value={draft.segmentoCustom}
            onChange={event => patch({ segmentoCustom: event.target.value })}
            placeholder="Ex.: contabilidade consultiva"
          />
        </label>
      )}

      <div className="captacao-field-label">Região</div>
      <div className="captacao-chips">
        {REGIOES.map(regiao => (
          <button
            key={regiao}
            type="button"
            className={`captacao-chip ${draft.regioes.includes(regiao) ? 'active' : ''}`}
            onClick={() => toggleRegiao(regiao)}
          >
            {regiao}
          </button>
        ))}
      </div>
      <label className="form-field full">
        Outra cidade (opcional)
        <input
          value={draft.regiaoCustom}
          onChange={event => patch({ regiaoCustom: event.target.value })}
          placeholder="Ex.: Novo Gama, Cidade Ocidental…"
        />
      </label>

      <div className="captacao-two-col">
        <div>
          <div className="captacao-field-label">Porte</div>
          <div className="captacao-chips">
            {PORTES.map(porte => (
              <button
                key={porte.id}
                type="button"
                className={`captacao-chip ${draft.porte === porte.id ? 'active' : ''}`}
                onClick={() => patch({ porte: porte.id })}
              >
                {porte.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="captacao-field-label">Quantidade por busca</div>
          <div className="captacao-chips">
            {QUANTIDADES.map(quantidade => (
              <button
                key={quantidade}
                type="button"
                className={`captacao-chip ${draft.quantidade === quantidade ? 'active' : ''}`}
                onClick={() => patch({ quantidade })}
              >
                {quantidade}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="captacao-field-label">Teus filtros (o método)</div>
      <div className="captacao-filtros">
        {FILTROS.map(filtro => (
          <label key={filtro.id} className="captacao-filtro">
            <input
              type="checkbox"
              checked={Boolean(draft.filtros[filtro.id])}
              onChange={() => toggleFiltro(filtro.id)}
            />
            <span>
              <strong>{filtro.label}</strong>
              <small>{filtro.hint}</small>
            </span>
          </label>
        ))}
      </div>

      <label className="captacao-filtro captacao-ativo">
        <input
          type="checkbox"
          checked={draft.ativo !== false}
          onChange={event => patch({ ativo: event.target.checked })}
        />
        <span>
          <strong>Perfil ativo</strong>
          <small>Desligado fica guardado, sem pedir busca (pousadas até janeiro).</small>
        </span>
      </label>

      <div className="captacao-editor-actions">
        <button
          type="button"
          className="primary-button"
          disabled={!draft.nome.trim()}
          onClick={() => onSave({ ...draft, nome: draft.nome.trim() })}
        >
          Salvar perfil
        </button>
        <button type="button" className="cancel-button" onClick={onClose}>
          Cancelar
        </button>
        {onDelete && (
          <button type="button" className="captacao-delete" onClick={() => onDelete(draft)}>
            Excluir perfil
          </button>
        )}
      </div>
    </div>
  )
}

function Captacao({ leads, onChangeLeads, management, onChangeManagement, onGoLeads }) {
  const { toast } = useFeedback()
  const state = useMemo(() => captacaoState(management), [management])
  const resumo = useMemo(() => resumoCaptacao(leads), [leads])
  const [editingId, setEditingId] = useState(null)
  const [creating, setCreating] = useState(false)
  const [pedidoAbertoId, setPedidoAbertoId] = useState(null)
  const [pasteText, setPasteText] = useState('')
  const [preview, setPreview] = useState(null) // { itens, selecionados:Set, origem }
  const [kitAberto, setKitAberto] = useState(false)
  const [kitDraft, setKitDraft] = useState(null)
  const fileRef = useRef(null)

  function salvarPatch(patch) {
    onChangeManagement(upsertCaptacao(management, patch))
  }

  function salvarPerfil(perfil) {
    const existe = state.profiles.some(item => item.id === perfil.id)
    const profiles = existe
      ? state.profiles.map(item => (item.id === perfil.id ? perfil : item))
      : [...state.profiles, perfil]
    salvarPatch({ profiles })
    setEditingId(null)
    setCreating(false)
    toast(`Perfil "${perfil.nome}" salvo.`)
  }

  function excluirPerfil(perfil) {
    if (!window.confirm(`Excluir o perfil "${perfil.nome}"? Os leads já importados ficam no CRM.`)) return
    salvarPatch({ profiles: state.profiles.filter(item => item.id !== perfil.id) })
    setEditingId(null)
    toast('Perfil excluído.')
  }

  function montarPreview(conteudo, origem) {
    const { itens, erro } = parseFilaImportacao(conteudo)
    if (erro) {
      toast(erro)
      return
    }
    const marcados = marcarDuplicados(itens, leads, state.naoAbordar)
    setPreview({
      origem,
      itens: marcados,
      selecionados: new Set(
        marcados.map((item, index) => (item.duplicado ? null : index)).filter(index => index !== null),
      ),
    })
  }

  async function lerArquivo(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const conteudo = await file.text()
      montarPreview(conteudo, file.name)
    } catch {
      toast('Não consegui ler esse arquivo. Tenta colar o conteúdo na caixa abaixo.')
    }
  }

  function importarSelecionados() {
    if (!preview) return
    const escolhidos = preview.itens.filter((_, index) => preview.selecionados.has(index))
    if (!escolhidos.length) {
      toast('Nenhum lead selecionado pra importar.')
      return
    }
    const novos = escolhidos.map(leadDaImportacao)
    onChangeLeads([...novos, ...leads])

    // Histórico da busca no perfil que gerou a fila (pelo nome salvo
    // no arquivo), pra saber quando o nicho está secando.
    const nomePerfil = escolhidos.find(item => item.perfilBusca)?.perfilBusca
    if (nomePerfil) {
      const perfil = state.profiles.find(
        item => item.nome.toLowerCase() === nomePerfil.toLowerCase(),
      )
      if (perfil) {
        salvarPatch({
          profiles: state.profiles.map(item =>
            item.id === perfil.id ? registrarBuscaNoPerfil(item, novos.length) : item,
          ),
        })
      }
    }

    const repetidos = preview.itens.length - escolhidos.length
    toast(
      `${novos.length} ${novos.length === 1 ? 'lead entrou' : 'leads entraram'} em Novo, valor R$ 0` +
        (repetidos ? ` · ${repetidos} ficou de fora (duplicado/desmarcado).` : '.'),
    )
    setPreview(null)
    setPasteText('')
  }

  function salvarKit() {
    salvarPatch({ kitPhrases: kitDraft })
    setKitAberto(false)
    setKitDraft(null)
    toast('Frases do kit salvas — aparecem no card quando o prospect responder.')
  }

  return (
    <motion.div
      className="captacao-page"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      <motion.div className="leads-heading" variants={riseItem}>
        <div>
          <div className="eyebrow">WORKSPACE / CAPTAÇÃO ASSISTIDA</div>
          <h1>Quem tu vai abordar.</h1>
          <p>
            Tu define o perfil que vende, pede a busca e o zezinho verifica perfil a perfil.
            A fila volta pronta pra importar — e quem manda o áudio, com a tua voz, é tu.
          </p>
        </div>
        <motion.button
          className="primary-button"
          whileTap={{ scale: 0.98 }}
          onClick={() => {
            setCreating(true)
            setEditingId(null)
          }}
        >
          <span>+</span> Novo perfil
        </motion.button>
      </motion.div>

      <motion.div className="captacao-resumo spotlight" variants={riseItem} onMouseMove={spotlightMove}>
        <div>
          <span>FILA DE HOJE</span>
          <strong>
            {resumo.praAbordar} pra abordar · {resumo.aguardandoResposta} aguardando resposta
          </strong>
          <small>
            {resumo.conversandoSemAcao > 0
              ? `${resumo.conversandoSemAcao} em Conversando sem próximo passo — resolve no card do lead.`
              : 'Nenhum Conversando sem próximo passo. Pipeline limpo.'}
          </small>
        </div>
        <button type="button" className="cancel-button" onClick={onGoLeads}>
          Abrir Leads
        </button>
      </motion.div>

      <motion.section className="captacao-section" variants={riseItem}>
        <div className="captacao-section-head">
          <h2>Perfis que vendem</h2>
          <span>{state.profiles.filter(perfil => perfil.ativo !== false).length} ativos</span>
        </div>

        <AnimatePresence>
          {creating && (
            <motion.div
              className="captacao-card"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <PerfilEditor
                perfil={novoPerfil()}
                onSave={salvarPerfil}
                onClose={() => setCreating(false)}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <div className="captacao-profiles">
          {state.profiles.map(perfil => {
            const ativo = perfil.ativo !== false
            const pedidoAberto = pedidoAbertoId === perfil.id
            return (
              <motion.article
                key={perfil.id}
                className={`captacao-card spotlight ${ativo ? '' : 'is-off'}`}
                variants={riseItem}
                onMouseMove={spotlightMove}
              >
                <div className="captacao-card-top">
                  <strong>{perfil.nome}</strong>
                  <span className={`captacao-badge ${ativo ? 'on' : ''}`}>
                    {ativo ? `${perfil.quantidade}/busca` : 'DESLIGADO'}
                  </span>
                </div>
                <div className="captacao-card-meta">
                  {segmentoLabel(perfil)} · {regioesLabel(perfil)}
                </div>
                <div className="captacao-card-meta">
                  {perfil.ultimaBusca
                    ? `Última busca ${formatDateKey(perfil.ultimaBusca)} · renderam ${perfil.ultimaBuscaNovos ?? 0} novos`
                    : 'Nenhuma busca ainda'}
                  {perfilSecando(perfil) && ' · perfil secando: troca região ou nicho'}
                </div>

                <div className="captacao-card-actions">
                  <button
                    type="button"
                    className="primary-button captacao-pedir"
                    disabled={!ativo}
                    onClick={() => setPedidoAbertoId(pedidoAberto ? null : perfil.id)}
                  >
                    Pedir busca ao zezinho
                  </button>
                  <button
                    type="button"
                    className="cancel-button"
                    onClick={() => {
                      setEditingId(editingId === perfil.id ? null : perfil.id)
                      setCreating(false)
                    }}
                  >
                    Editar
                  </button>
                </div>

                <AnimatePresence>
                  {pedidoAberto && ativo && (
                    <motion.div
                      className="captacao-pedido"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                    >
                      <p>
                        Copia esse pedido e cola no chat com o zezinho. Ele verifica perfil a
                        perfil e devolve o arquivo da fila pra importar aqui embaixo.
                      </p>
                      <textarea
                        readOnly
                        rows={10}
                        value={pedidoBuscaTexto(perfil, state.naoAbordar)}
                        onFocus={event => event.target.select()}
                      />
                      <button
                        type="button"
                        className="primary-button"
                        onClick={() =>
                          copiarTexto(
                            pedidoBuscaTexto(perfil, state.naoAbordar),
                            toast,
                            'Pedido copiado — cola no chat com o zezinho.',
                          )
                        }
                      >
                        Copiar pedido
                      </button>
                    </motion.div>
                  )}
                  {editingId === perfil.id && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                    >
                      <PerfilEditor
                        perfil={perfil}
                        onSave={salvarPerfil}
                        onDelete={excluirPerfil}
                        onClose={() => setEditingId(null)}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.article>
            )
          })}
        </div>
      </motion.section>

      <motion.section className="captacao-section" variants={riseItem}>
        <div className="captacao-section-head">
          <h2>Importar fila do zezinho</h2>
          <span>arquivo JSON ou lista colada</span>
        </div>
        <div className="captacao-card">
          <p className="captacao-hint">
            A fila qualificada entra em <strong>Novo</strong>, valor <strong>R$ 0</strong>, origem{' '}
            <strong>Prospecção ativa</strong>, com elogio verificado, roteiro de áudio e textinho
            anexados em cada lead. Duplicado vem desmarcado — tu decide caso a caso. Importar é
            registrar; abordar continua sendo com a tua voz.
          </p>
          <input
            ref={fileRef}
            type="file"
            accept=".json,.txt,application/json,text/plain"
            hidden
            onChange={lerArquivo}
          />
          <div className="captacao-import-actions">
            <button
              type="button"
              className="primary-button captacao-import-main"
              onClick={() => fileRef.current?.click()}
            >
              ⬆ Importar fila do zezinho
            </button>
          </div>
          <label className="form-field full">
            Ou cola a lista aqui
            <textarea
              rows={4}
              value={pasteText}
              onChange={event => setPasteText(event.target.value)}
              placeholder={'JSON da fila, ou uma linha por prospect:\nNome | @instagram | cidade'}
            />
          </label>
          <button
            type="button"
            className="cancel-button"
            disabled={!pasteText.trim()}
            onClick={() => montarPreview(pasteText, 'lista colada')}
          >
            Conferir lista colada
          </button>

          <AnimatePresence>
            {preview && (
              <motion.div
                className="captacao-preview"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
              >
                <div className="captacao-preview-head">
                  <strong>{preview.origem}</strong>
                  <span>
                    {preview.itens.length} nomes · {preview.selecionados.size} selecionados
                  </span>
                </div>
                <div className="captacao-preview-list">
                  {preview.itens.map((item, index) => (
                    <label
                      key={`${item.nome}-${index}`}
                      className={`captacao-preview-item ${item.duplicado ? 'is-dup' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={preview.selecionados.has(index)}
                        onChange={event => {
                          const selecionados = new Set(preview.selecionados)
                          if (event.target.checked) selecionados.add(index)
                          else selecionados.delete(index)
                          setPreview({ ...preview, selecionados })
                        }}
                      />
                      <span className="captacao-preview-body">
                        <span className="captacao-preview-top">
                          <strong>{item.nome}</strong>
                          {item.nota && <span className="captacao-badge on">nota {item.nota}</span>}
                        </span>
                        <small>
                          {[item.instagram, item.cidade, item.nicho].filter(Boolean).join(' · ')}
                        </small>
                        {item.elogioVerificado && <small>elogio: “{item.elogioVerificado}”</small>}
                        {item.duplicado && (
                          <small className="captacao-dup">⚠ {item.duplicadoMotivo}</small>
                        )}
                      </span>
                    </label>
                  ))}
                </div>
                <div className="captacao-import-actions">
                  <button
                    type="button"
                    className="primary-button captacao-import-main"
                    disabled={preview.selecionados.size === 0}
                    onClick={importarSelecionados}
                  >
                    Importar {preview.selecionados.size}{' '}
                    {preview.selecionados.size === 1 ? 'lead' : 'leads'}
                  </button>
                  <button type="button" className="cancel-button" onClick={() => setPreview(null)}>
                    Descartar
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.section>

      <motion.section className="captacao-section" variants={riseItem}>
        <div className="captacao-section-head">
          <h2>Frases do kit</h2>
          <span>aparecem quando o prospect responde</span>
        </div>
        <div className="captacao-card">
          {!kitAberto ? (
            <>
              <p className="captacao-hint">
                As frases exatas por tipo de resposta, no teu tom. {'{nome}'} vira o primeiro
                nome do lead na hora de copiar. Edita do teu jeito — frase que tu não pode
                ajustar vira frase que tu não usa.
              </p>
              <button
                type="button"
                className="cancel-button"
                onClick={() => {
                  setKitDraft({ ...state.kitPhrases })
                  setKitAberto(true)
                }}
              >
                Editar frases
              </button>
            </>
          ) : (
            <>
              {TIPOS_RESPOSTA.map(tipo => (
                <label key={tipo.id} className="form-field full">
                  {tipo.label}
                  <textarea
                    rows={3}
                    value={kitDraft[tipo.id] || ''}
                    onChange={event =>
                      setKitDraft(previous => ({ ...previous, [tipo.id]: event.target.value }))
                    }
                  />
                </label>
              ))}
              <div className="captacao-editor-actions">
                <button type="button" className="primary-button" onClick={salvarKit}>
                  Salvar frases
                </button>
                <button
                  type="button"
                  className="cancel-button"
                  onClick={() => {
                    setKitAberto(false)
                    setKitDraft(null)
                  }}
                >
                  Cancelar
                </button>
              </div>
            </>
          )}
          {state.naoAbordar.length > 0 && (
            <p className="captacao-hint captacao-nao-abordar">
              Não abordar ({state.naoAbordar.length}): {state.naoAbordar.join(', ')} — quem disse
              não sai da fila e não volta em busca nova.
            </p>
          )}
        </div>
      </motion.section>
    </motion.div>
  )
}

export default Captacao
