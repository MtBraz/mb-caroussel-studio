import { useMemo, useState } from 'react'
import './Reels.css'
import {
  CHECKLIST_POSTAR,
  REELS_TEMPORADA,
  REGRAS_TEMPORADA,
  STATUS_REEL,
  estadoDoReel,
  reelsState,
  upsertReels,
} from './reels'

const PLACAR_CAMPOS = [
  { id: 'views', label: 'Views' },
  { id: 'compartilhamentos', label: 'Compartilhamentos' },
  { id: 'comentariosPalavra', label: 'Comentários com a palavra' },
  { id: 'directs', label: 'Directs que responderam' },
  { id: 'diagnosticos', label: 'Diagnósticos pedidos' },
]

async function copiar(texto, toast, rotulo) {
  try {
    await navigator.clipboard.writeText(texto)
    toast(`${rotulo} copiado.`)
  } catch {
    toast('Não consegui copiar aqui — segura o texto e copia na mão.')
  }
}

export default function Reels({ management, onChangeManagement, toast }) {
  const estado = useMemo(() => reelsState(management), [management])
  const [abertoId, setAbertoId] = useState(null)
  const [regrasAbertas, setRegrasAbertas] = useState(false)

  const postados = REELS_TEMPORADA.filter(
    reel => estadoDoReel(estado.porReel, reel.id).status === 'postado',
  ).length
  const gravados = REELS_TEMPORADA.filter(
    reel => estadoDoReel(estado.porReel, reel.id).status === 'gravado',
  ).length

  function salvarReel(id, patch) {
    const atual = estadoDoReel(estado.porReel, id)
    onChangeManagement(
      upsertReels(management, {
        porReel: { ...estado.porReel, [id]: { ...atual, ...patch } },
      }),
    )
  }

  return (
    <div className="reels-page">
      <header className="reels-hero">
        <div className="reels-hero-texto">
          <div className="eyebrow">TEMPORADA · 08/01 A 12/03/2027 · SEXTA</div>
          <h1>Reels — Te achou amador</h1>
          <p>
            Acesso e ritual do Brian, tour detalhe a detalhe da Mônica, identidade MB.
            Um Reel por sexta, 20–35s, sem cara de amador.
          </p>
        </div>
        <div className="reels-hero-placar" aria-label="Progresso da temporada">
          <strong>{postados}/10</strong>
          <span>postados</span>
          <strong>{gravados}</strong>
          <span>gravados</span>
        </div>
      </header>

      <section className="reels-regras">
        <button
          type="button"
          className="reels-regras-toggle"
          aria-expanded={regrasAbertas}
          onClick={() => setRegrasAbertas(valor => !valor)}
        >
          <span>Regras da temporada — ritual, Tour MB e placar</span>
          <span aria-hidden="true">{regrasAbertas ? '⌃' : '⌄'}</span>
        </button>
        {regrasAbertas && (
          <div className="reels-regras-grid">
            {REGRAS_TEMPORADA.map(regra => (
              <article key={regra.titulo}>
                <h2>{regra.titulo}</h2>
                <p>{regra.texto}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="reels-lista">
        {REELS_TEMPORADA.map(reel => {
          const salvo = estadoDoReel(estado.porReel, reel.id)
          const aberto = abertoId === reel.id
          const checklistFeitos = CHECKLIST_POSTAR.filter(
            item => salvo.checklist[item],
          ).length
          return (
            <article className={`reel-card ${aberto ? 'aberto' : ''}`} key={reel.id}>
              <button
                type="button"
                className="reel-card-head"
                aria-expanded={aberto}
                onClick={() => setAbertoId(aberto ? null : reel.id)}
              >
                <span className="reel-numero">{String(reel.numero).padStart(2, '0')}</span>
                <span className="reel-card-titulo">
                  <small>
                    {reel.dataLabel} · {reel.nicho} · capa “{reel.capa}”
                  </small>
                  <strong>{reel.titulo}</strong>
                  <small className="reel-portao">Portão: {reel.portao}</small>
                </span>
                <span className="reel-palavra">{reel.palavra}</span>
                <span className="reel-chevron" aria-hidden="true">
                  {aberto ? '⌃' : '⌄'}
                </span>
              </button>

              <div className="reel-status" role="group" aria-label={`Status do Reel ${reel.numero}`}>
                {STATUS_REEL.map(status => (
                  <button
                    type="button"
                    key={status.id}
                    className={salvo.status === status.id ? 'ativo' : ''}
                    aria-pressed={salvo.status === status.id}
                    onClick={() => salvarReel(reel.id, { status: status.id })}
                  >
                    {status.label}
                  </button>
                ))}
                <span className="reel-checklist-resumo">
                  Checklist {checklistFeitos}/{CHECKLIST_POSTAR.length}
                </span>
              </div>

              {aberto && (
                <div className="reel-kit">
                  <section>
                    <div className="reel-kit-head">
                      <h2>Falas — gravar frase a frase</h2>
                      <button
                        type="button"
                        onClick={() =>
                          copiar(
                            reel.falas.map((fala, i) => `${i + 1}. ${fala}`).join('\n'),
                            toast,
                            'Falas',
                          )
                        }
                      >
                        Copiar falas
                      </button>
                    </div>
                    <ol className="reel-falas">
                      {reel.falas.map((fala, i) => (
                        <li key={i}>
                          <span>{i + 1}</span>
                          <p>{fala}</p>
                        </li>
                      ))}
                    </ol>
                    <p className="reel-nota">
                      Colchetes = preencher com o dado real da semana. Sem dado real,
                      usa o plano B — nunca inventar número, nome ou reação.
                    </p>
                  </section>

                  <section className="reel-grid-2">
                    <div>
                      <h2>Tela por frase</h2>
                      <p>{reel.tela}</p>
                      <h2 className="reel-sub">Capa</h2>
                      <p>
                        “{reel.capa}” — {reel.capaDetalhe}
                      </p>
                    </div>
                    <div>
                      <h2>Stories</h2>
                      <p>{reel.stories}</p>
                      {reel.partes && (
                        <>
                          <h2 className="reel-sub">Partes</h2>
                          <p>{reel.partes}</p>
                        </>
                      )}
                    </div>
                  </section>

                  {reel.planoB && (
                    <section>
                      <h2>Plano B</h2>
                      <p>{reel.planoB}</p>
                    </section>
                  )}

                  <section>
                    <div className="reel-kit-head">
                      <h2>Legenda pronta</h2>
                      <button
                        type="button"
                        onClick={() => copiar(reel.legenda, toast, 'Legenda')}
                      >
                        Copiar legenda
                      </button>
                    </div>
                    <p className="reel-legenda">{reel.legenda}</p>
                  </section>

                  <section>
                    <h2>Checklist antes de postar</h2>
                    <div className="reel-checklist">
                      {CHECKLIST_POSTAR.map(item => (
                        <label key={item}>
                          <input
                            type="checkbox"
                            checked={Boolean(salvo.checklist[item])}
                            onChange={event =>
                              salvarReel(reel.id, {
                                checklist: {
                                  ...salvo.checklist,
                                  [item]: event.target.checked,
                                },
                              })
                            }
                          />
                          <span>{item}</span>
                        </label>
                      ))}
                    </div>
                  </section>

                  <section>
                    <h2>Placar do Reel</h2>
                    <div className="reel-placar">
                      {PLACAR_CAMPOS.map(campo => (
                        <label key={campo.id}>
                          <span>{campo.label}</span>
                          <input
                            inputMode="numeric"
                            placeholder="—"
                            value={salvo.placar[campo.id] || ''}
                            onChange={event =>
                              salvarReel(reel.id, {
                                placar: {
                                  ...salvo.placar,
                                  [campo.id]: event.target.value.replace(/[^\d]/g, ''),
                                },
                              })
                            }
                          />
                        </label>
                      ))}
                    </div>
                  </section>
                </div>
              )}
            </article>
          )
        })}
      </div>

      <section className="reels-maior">
        <h2>Placar de sexta</h2>
        <p>
          Outlier manda: olha o maior da semana, não a média. O que ele tinha —
          acesso, superlativo, lugar, personagem?
        </p>
        <label>
          <span>Maior da semana foi ___ porque tinha ___</span>
          <textarea
            rows={2}
            placeholder="Ex.: Reel 5, porque tinha reação real da arquiteta. Semana que vem vario assim: ..."
            value={estado.maiorDaSemana}
            onChange={event =>
              onChangeManagement(
                upsertReels(management, { maiorDaSemana: event.target.value }),
              )
            }
          />
        </label>
      </section>
    </div>
  )
}
