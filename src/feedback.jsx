import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, animate, motion, useReducedMotion } from 'motion/react'
import './feedback.css'
import { FeedbackContext } from './anim'

/* ------------------------------------------------------------------ */
/* Número que conta de 0 até o valor real                              */
/* ------------------------------------------------------------------ */

export function CountUp({ value, pad = 2 }) {
  const reduced = useReducedMotion()
  const [animated, setAnimated] = useState(0)
  const previous = useRef(0)
  const shown = reduced || value === 0 ? value : animated

  useEffect(() => {
    if (reduced || value === 0) {
      previous.current = value
      return undefined
    }
    const controls = animate(previous.current, value, {
      duration: 0.9,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: latest => setAnimated(Math.round(latest)),
      onComplete: () => {
        previous.current = value
      },
    })
    return () => controls.stop()
  }, [value, reduced])

  return <>{String(shown).padStart(pad, '0')}</>
}

/* Dinheiro contando até o valor (v17): anima entre valores quando o
   período muda; reduced-motion mostra direto. Formata via callback. */
export function MoneyCountUp({ value, format }) {
  const reduced = useReducedMotion()
  const [animated, setAnimated] = useState(0)
  const previous = useRef(0)
  const shown = reduced ? value : animated
  useEffect(() => {
    if (reduced) { previous.current = value; return undefined }
    const controls = animate(previous.current, value, {
      duration: 0.65, ease: [0.16, 1, 0.3, 1],
      onUpdate: latest => setAnimated(latest),
      onComplete: () => { previous.current = value },
    })
    return () => controls.stop()
  }, [value, reduced])
  return <>{format(shown)}</>
}

/* ------------------------------------------------------------------ */
/* Toast + confete lima                                                */
/* ------------------------------------------------------------------ */

const CONFETTI_COLORS = ['#d8ff3e', '#f2f0eb', '#d8ff3e', '#8a8782']

function makePieces(seed) {
  // Pseudo-aleatório determinístico por explosão: peças variadas sem
  // precisar guardar estado por peça.
  let state = seed
  const next = () => {
    state = (state * 1103515245 + 12345) % 2147483648
    return state / 2147483648
  }
  return Array.from({ length: 72 }, (_, index) => {
    const angle = -Math.PI / 2 + (next() - 0.5) * 1.9
    const power = 260 + next() * 380
    return {
      id: index,
      x: Math.cos(angle) * power,
      peak: Math.sin(angle) * power,
      fall: 180 + next() * 260,
      rotate: (next() - 0.5) * 720,
      size: 5 + next() * 6,
      round: next() > 0.6,
      color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
      delay: next() * 0.08,
    }
  })
}

export function FeedbackProvider({ children }) {
  const reduced = useReducedMotion()
  const [toasts, setToasts] = useState([])
  const [bursts, setBursts] = useState([])
  const idRef = useRef(0)

  const toast = useCallback(message => {
    idRef.current += 1
    const id = idRef.current
    setToasts(current => [...current.slice(-2), { id, message }])
    window.setTimeout(() => {
      setToasts(current => current.filter(item => item.id !== id))
    }, 4200)
  }, [])

  const confetti = useCallback(() => {
    if (reduced) return
    idRef.current += 1
    const id = idRef.current
    setBursts(current => [...current, { id, pieces: makePieces(id * 7919 + 13) }])
    window.setTimeout(() => {
      setBursts(current => current.filter(item => item.id !== id))
    }, 1600)
  }, [reduced])

  return (
    <FeedbackContext.Provider value={{ toast, confetti }}>
      {children}

      <div className="toast-stack" aria-live="polite">
        <AnimatePresence>
          {toasts.map(item => (
            <motion.div
              key={item.id}
              className="toast"
              role="status"
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            >
              <span className="toast-check" aria-hidden="true">✓</span>
              {item.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {bursts.map(burst => (
        <div className="confetti-layer" key={burst.id} aria-hidden="true">
          {burst.pieces.map(piece => (
            <motion.span
              key={piece.id}
              className="confetti-piece"
              style={{
                width: piece.size,
                height: piece.round ? piece.size : piece.size * 0.45,
                borderRadius: piece.round ? '50%' : 2,
                background: piece.color,
              }}
              initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
              animate={{
                x: piece.x,
                y: [0, piece.peak, piece.peak + piece.fall],
                rotate: piece.rotate,
                opacity: [1, 1, 0],
              }}
              transition={{
                duration: 1.25,
                delay: piece.delay,
                ease: [0.16, 0.84, 0.44, 1],
                times: [0, 0.45, 1],
              }}
            />
          ))}
        </div>
      ))}
    </FeedbackContext.Provider>
  )
}
