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

/* v17 MOTION LOUCURA — tokens compartilhados */
export const springSnappy = { type: 'spring', stiffness: 420, damping: 32 }
export const springSoft = { type: 'spring', stiffness: 260, damping: 28 }
export const hoverLift = { y: -3, transition: springSnappy }
export const tapPress = { scale: 0.97 }
export const popItem = {
  hidden: { opacity: 0, y: 16, scale: 0.97 },
  show: { opacity: 1, y: 0, scale: 1, transition: springSoft },
  exit: { opacity: 0, scale: 0.96, transition: { duration: 0.16 } },
}
export const listContainer = {
  hidden: {},
  show: { transition: { staggerChildren: 0.045 } },
}
