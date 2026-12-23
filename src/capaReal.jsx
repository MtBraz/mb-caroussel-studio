/* eslint-disable react-refresh/only-export-components -- hook e loader moram junto dos componentes da biblioteca de proposito */
/* MB Studio — biblioteca de capas reais do banco de 20 na criação.
   As imagens (WebP otimizado em data URI) moram em capasBanco20.js e
   só entram por import dinâmico quando uma tela de criação abre:
   o PWA não carrega o pacote das capas na abertura, e depois do
   primeiro uso o service worker guarda o chunk com hash em cache.
   Metadados (tema, palavra, CTA) ficam em centralV30.js. */
import { useEffect, useState } from 'react'
import { BANCO20_CAPAS, capaBanco20 } from './centralV30.js'

let imagensPromise = null

export function carregarImagensCapas() {
  if (!imagensPromise) {
    imagensPromise = import('./capasBanco20.js').then(modulo => modulo.CAPAS_BANCO20_IMAGENS)
  }
  return imagensPromise
}

export function useImagensCapas() {
  const [imagens, setImagens] = useState(null)
  useEffect(() => {
    let vivo = true
    carregarImagensCapas()
      .then(carregadas => {
        if (vivo) setImagens(carregadas)
      })
      .catch(() => {
        if (vivo) setImagens({})
      })
    return () => {
      vivo = false
    }
  }, [])
  return imagens
}

/* Imagem da capa real. Enquanto o chunk não chega, mostra a palavra
   dominante sobre a cor da capa — nunca um blocão vazio. */
export function CapaRealImg({ coverId, className = '', alt }) {
  const imagens = useImagensCapas()
  const capa = capaBanco20(coverId)
  if (!capa) return null
  const src = imagens?.[coverId]
  if (!src) {
    return (
      <span
        className={`capa-real-carregando ${className}`}
        style={{ background: capa.bg, color: capa.bg === '#0A0A0A' ? '#D8FF3E' : '#0A0A0A' }}
        role="img"
        aria-label={alt || `Capa ${capa.dominantWord}`}
      >
        {capa.dominantWord}
      </span>
    )
  }
  return (
    <img
      className={className}
      src={src}
      alt={alt || `Capa real: ${capa.dominantWord} — ${capa.subtitle}`}
      width="864"
      height="1080"
      loading="lazy"
      decoding="async"
    />
  )
}

/* Grade da biblioteca: as 20 capas reais pra escolher na criação.
   Toque escolhe (e de novo desmarca, se permitirLimpar). */
export function BibliotecaCapas({ value = '', onChange, permitirLimpar = false, compacta = false }) {
  const imagens = useImagensCapas()
  return (
    <div className={`biblioteca-capas${compacta ? ' biblioteca-capas-compacta' : ''}`} role="group" aria-label="Biblioteca de capas reais do banco de 20">
      {BANCO20_CAPAS.map(capa => {
        const ativa = value === capa.coverId
        const src = imagens?.[capa.coverId]
        return (
          <button
            key={capa.coverId}
            type="button"
            className={ativa ? 'active' : ''}
            aria-pressed={ativa}
            aria-label={`Capa ${capa.n}: ${capa.dominantWord}, ${capa.subtitle} CTA ${capa.cta}`}
            title={`${capa.dominantWord} · CTA ${capa.cta}`}
            onClick={() => onChange(ativa && permitirLimpar ? '' : capa.coverId)}
          >
            {src ? (
              <img src={src} alt="" aria-hidden="true" width="864" height="1080" loading="lazy" decoding="async" />
            ) : (
              <span
                className="capa-real-carregando"
                style={{ background: capa.bg, color: capa.bg === '#0A0A0A' ? '#D8FF3E' : '#0A0A0A' }}
                aria-hidden="true"
              >
                {capa.dominantWord}
              </span>
            )}
            <small>{capa.dominantWord}</small>
            {ativa && <span className="biblioteca-capas-check" aria-hidden="true">✓</span>}
          </button>
        )
      })}
    </div>
  )
}
