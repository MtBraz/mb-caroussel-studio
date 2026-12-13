/* Notas e briefings (v11) — constantes e helpers compartilhados.
   Formato da nota: id, title, body (markdown leve), clientId ('' = sem
   cliente), type, tags [..], pinned, postId (post criado a partir da
   nota, '' = ainda não virou post), createdAt, updatedAt. */

export const NOTES_KEY = 'mb-carousel-notes'
export const NOTE_TYPES = ['Briefing', 'Ideia', 'Referência', 'Reunião', 'Geral']

export function readNotes() {
  try {
    const parsed = JSON.parse(localStorage.getItem(NOTES_KEY))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/* Fixadas primeiro, depois mais recentes. */
export function sortNotes(notes) {
  return [...notes].sort(
    (a, b) =>
      Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
      String(b.updatedAt || b.createdAt || '').localeCompare(
        String(a.updatedAt || a.createdAt || ''),
      ),
  )
}

export function recentNotes(notes, limit = 3) {
  return sortNotes(notes).slice(0, limit)
}

export function parseTags(text) {
  return String(text || '')
    .split(',')
    .map(tag => tag.trim().replace(/^#/, ''))
    .filter(Boolean)
    .filter((tag, index, all) => all.indexOf(tag) === index)
    .slice(0, 12)
}

export function emptyNoteForm(clientId = '', type = 'Geral') {
  return {
    id: null,
    title: '',
    body: '',
    clientId,
    type,
    tags: [],
    pinned: false,
    postId: '',
  }
}

/* Modelo de briefing: nasce editável, é só preencher. */
export function briefingTemplate(client) {
  const name = client?.name || 'Cliente'
  return {
    ...emptyNoteForm(client?.id || '', 'Briefing'),
    title: `Briefing — ${name}`,
    body: [
      '**Tom de voz**',
      client?.tone ? `- ${client.tone}` : '- Como a marca fala? (ex.: direto, acolhedor, provocativo)',
      '',
      '**Público**',
      client?.audience ? `- ${client.audience}` : '- Para quem a marca comunica?',
      '',
      '**Oferta**',
      '- O que vende, preço e condição principal',
      '',
      '**Referências**',
      '- Perfis, posts e links que servem de direção (não copiar)',
      '',
      '**O que evitar**',
      '- Temas, palavras e promessas proibidas',
      '',
      '**Links**',
      client?.instagram ? `- Instagram: ${client.instagram}` : '- Instagram, site e WhatsApp',
    ].join('\n'),
    tags: ['briefing'],
    pinned: true,
  }
}
