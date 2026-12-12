import { createContext, useContext } from 'react'

/* Variants compartilhadas de entrada (cascata suave) */
export const staggerContainer = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
}

export const riseItem = {
  hidden: { opacity: 0, y: 14 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring', stiffness: 320, damping: 30 },
  },
}

/* Spotlight lima que segue o mouse num card, via CSS vars (sem re-render). */
export function spotlightMove(event) {
  const rect = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty('--mx', `${event.clientX - rect.left}px`)
  event.currentTarget.style.setProperty('--my', `${event.clientY - rect.top}px`)
}

export const FeedbackContext = createContext({ toast: () => {}, confetti: () => {} })

export function useFeedback() {
  return useContext(FeedbackContext)
}
