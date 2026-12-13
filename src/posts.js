/* Calendário de conteúdo — constantes e datas compartilhadas.
   Formato do post: id, title, clientId, date (AAAA-MM-DD), time (HH:MM),
   format, status, cta, notes, createdAt, updatedAt.
   Os status são os mesmos estágios do futuro quadro de produção (v10). */

export const POSTS_KEY = 'mb-carousel-posts'
export const POST_FORMATS = ['Carrossel', 'Reel', 'Stories', 'Post único']
export const POST_STATUSES = ['Ideia', 'Roteiro', 'Design', 'Aprovação', 'Pronto', 'Postado']

export function readPosts() {
  try {
    const parsed = JSON.parse(localStorage.getItem(POSTS_KEY))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function toKey(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function parseKey(key) {
  const [y, m, d] = String(key || '').split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

export function addDays(date, days) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

/* Segunda-feira da semana que contém a data. */
export function startOfWeek(date) {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const offset = (day.getDay() + 6) % 7
  return addDays(day, -offset)
}

/* 42 dias (6 semanas) cobrindo o mês, começando na segunda. */
export function monthGrid(cursor) {
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1)
  const start = startOfWeek(first)
  return Array.from({ length: 42 }, (_, i) => addDays(start, i))
}

export function weekDays(cursor) {
  const start = startOfWeek(cursor)
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

export function sortPosts(posts) {
  return [...posts].sort(
    (a, b) =>
      String(a.date).localeCompare(String(b.date)) ||
      String(a.time || '99:99').localeCompare(String(b.time || '99:99')) ||
      String(a.title || '').localeCompare(String(b.title || '')),
  )
}

export function upcomingPosts(posts, days = 7) {
  const today = toKey(new Date())
  const limit = toKey(addDays(new Date(), days - 1))
  return sortPosts(posts.filter(p => p.date >= today && p.date <= limit))
}

export function formatDayLabel(key) {
  return parseKey(key).toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  })
}
