import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import './GlobalSearch.css'
import { searchAll, searchSuggestions } from './search'

const TYPE_ICONS = { post: '▦', project: '▤', template: '▧', note: '✎', client: '♙', lead: '◎', proposal: 'R$' }

/* Busca global (v12): Ctrl+K / Cmd+K ou botão na topbar. Resultados
   agrupados por tipo; setas + Enter + Esc; clicar/Enter navega para o
   módulo certo já abrindo o item (App decide o destino). No mobile
   vira tela cheia. */
function GlobalSearch({ open, data, onClose, onNavigate }) {
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef(null)
  const listRef = useRef(null)

  const groups = useMemo(
    () => (query.trim() ? searchAll(data, query) : searchSuggestions(data)),
    [data, query],
  )
  const flat = useMemo(() => groups.flatMap(group => group.items), [groups])

  // Ao abrir, começa limpa; ao digitar, volta pro primeiro resultado.
  const [wasOpen, setWasOpen] = useState(false)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setQuery('')
      setActiveIndex(0)
    }
  }
  const [lastQuery, setLastQuery] = useState('')
  if (query !== lastQuery) {
    setLastQuery(query)
    setActiveIndex(0)
  }

  useEffect(() => {
    if (!open) return undefined
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // Esc fecha mesmo se o foco saiu do campo de busca.
    function onEscape(event) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onEscape)
    return () => {
      window.clearTimeout(timer)
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onEscape)
    }
  }, [open, onClose])

  useEffect(() => {
    listRef.current
      ?.querySelector('[data-active="true"]')
      ?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, groups])

  function choose(item) {
    if (!item) return
    onClose()
    onNavigate(item)
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex(index => Math.min(index + 1, Math.max(flat.length - 1, 0)))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex(index => Math.max(index - 1, 0))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      choose(flat[activeIndex])
    }
  }

  let flatIndex = -1

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="gsearch-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="gsearch-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Busca global"
            initial={{ opacity: 0, y: 22, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            onClick={event => event.stopPropagation()}
          >
            <div className="gsearch-head">
              <span className="gsearch-icon" aria-hidden="true">⌕</span>
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={event => setQuery(event.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Buscar cliente, lead, post, nota, carrossel, template…"
                aria-label="Buscar em todo o Studio"
                autoComplete="off"
              />
              <button type="button" className="gsearch-close" onClick={onClose} aria-label="Fechar busca">
                Esc
              </button>
            </div>

            <div className="gsearch-results" ref={listRef} role="listbox" aria-label="Resultados da busca">
              {flat.length === 0 ? (
                <div className="gsearch-empty">
                  {query.trim()
                    ? `Nada encontrado para “${query.trim()}”. Tenta outro termo — vale título, nome, tag, CTA ou cliente.`
                    : 'Começa a digitar para buscar em clientes, leads, posts, notas, carrosséis e templates.'}
                </div>
              ) : (
                groups.map(group => (
                  <div className="gsearch-group" key={`${group.type}-${group.label}`}>
                    <div className="gsearch-group-label">{group.label}</div>
                    {group.items.map(item => {
                      flatIndex += 1
                      const index = flatIndex
                      const isActive = index === activeIndex
                      return (
                        <motion.button
                          key={`${item.type}-${item.id}`}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: Math.min(index * 0.025, 0.25), duration: 0.18 }}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          data-active={isActive}
                          className={`gsearch-item ${isActive ? 'active' : ''}`}
                          onMouseEnter={() => setActiveIndex(index)}
                          onClick={() => choose(item)}
                        >
                          <span className="gsearch-item-icon" aria-hidden="true">
                            {TYPE_ICONS[item.type] || '•'}
                          </span>
                          <span className="gsearch-item-main">
                            <strong>{item.title}</strong>
                            {item.subtitle && <small>{item.subtitle}</small>}
                          </span>
                          <span className="gsearch-item-arrow" aria-hidden="true">→</span>
                        </motion.button>
                      )
                    })}
                  </div>
                ))
              )}
            </div>

            <div className="gsearch-foot" aria-hidden="true">
              <span>↑↓ navegar</span>
              <span>Enter abrir</span>
              <span>Esc fechar</span>
              <span>Ctrl+K / Cmd+K</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export default GlobalSearch
