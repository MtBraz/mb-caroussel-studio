import { useEffect, useState } from 'react'
import './Clock.css'

/* Relógio em tempo real (topbar) + contagem regressiva pro próximo post.
   Fuso fixo America/Sao_Paulo, formato pt-BR, mono no sistema MB.
   Sem lib nova: Intl.DateTimeFormat + timer alinhado ao segundo. */

const TZ = 'America/Sao_Paulo'

const timeFmt = new Intl.DateTimeFormat('pt-BR', {
  timeZone: TZ,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

const dateFmt = new Intl.DateTimeFormat('pt-BR', {
  timeZone: TZ,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

/* "seg., 14 de dez." -> "seg, 14 dez" */
function shortDate(now) {
  const parts = Object.fromEntries(
    dateFmt.formatToParts(now).map(p => [p.type, p.value.replace(/\./g, '')]),
  )
  return `${parts.weekday}, ${parts.day} ${parts.month}`
}

/* Atualiza a cada segundo, alinhado à virada do segundo. */
function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let timer
    const tick = () => {
      setNow(new Date())
      timer = setTimeout(tick, 1000 - (Date.now() % 1000) + 20)
    }
    timer = setTimeout(tick, 1000 - (Date.now() % 1000) + 20)
    return () => clearTimeout(timer)
  }, [])
  return now
}

export function LiveClock() {
  const now = useNow()
  const [hh, mm, ss] = timeFmt.format(now).split(':')
  return (
    <span
      className="live-clock"
      role="timer"
      aria-label={`Agora são ${hh} horas e ${mm} minutos, ${shortDate(now)}`}
      title="Horário de Brasília (America/Sao_Paulo)"
    >
      <span className="live-clock-date">{shortDate(now)}</span>
      <span className="live-clock-time">
        {hh}:{mm}
        <span className="live-clock-seconds">:{ss}</span>
      </span>
    </span>
  )
}

/* Próximo post agendado (não postado, data/hora futuras). */
function nextScheduledPost(posts, now) {
  let best = null
  for (const post of posts || []) {
    if (!post?.date || post.status === 'Postado') continue
    const target = new Date(`${post.date}T${post.time || '19:00'}:00`)
    if (Number.isNaN(target.getTime()) || target <= now) continue
    if (!best || target < best.target) best = { post, target }
  }
  return best
}

function countdownLabel(ms) {
  const totalSec = Math.floor(ms / 1000)
  const d = Math.floor(totalSec / 86400)
  const h = Math.floor((totalSec % 86400) / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  if (d > 0) return `faltam ${d}d ${h}h ${String(m).padStart(2, '0')}m`
  if (h > 0) return `faltam ${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`
  if (m > 0) return `faltam ${m}m ${String(s).padStart(2, '0')}s`
  return `faltam ${s}s`
}

export function NextPostCountdown({ posts }) {
  const now = useNow()
  const next = nextScheduledPost(posts, now)
  if (!next) return null
  return (
    <span className="next-post-countdown" title={next.post.title}>
      <span className="next-post-countdown-dot" aria-hidden="true" />
      Próximo post em {countdownLabel(next.target - now).replace(/^faltam /, '')}
      <span className="next-post-countdown-title"> · {next.post.title}</span>
    </span>
  )
}
