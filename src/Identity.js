/* Identidade visual do cliente (v13) — resolução retrocompatível.
   Campos antigos: primaryColor (destaque), secondaryColor (fundo),
   font (tipografia preferencial), logo (data URL).
   Campos novos opcionais: textColor ('' = automático por contraste),
   titleFont, bodyFont, logoUrl (espelho novo de logo).
   Cliente antigo, sem os campos novos, continua exatamente como antes:
   título Syne, texto Inter, cor de texto automática. */

export const FONT_OPTIONS = [
  'Syne',
  'Inter',
  'Space Grotesk',
  'DM Sans',
  'Manrope',
  'Playfair Display',
  'Instrument Serif',
  'Archivo',
  'Montserrat',
  'JetBrains Mono',
]

const SERIF_FONTS = ['Playfair Display', 'Instrument Serif']

export function isHexColor(value) {
  return /^#[0-9a-fA-F]{6}$/.test(String(value || '').trim())
}

export function normalizeHex(value, fallback) {
  const clean = String(value || '').trim()
  if (isHexColor(clean)) return clean.toUpperCase()
  const short = clean.replace('#', '')
  if (/^[0-9a-fA-F]{3}$/.test(short)) {
    return `#${short.split('').map(c => c + c).join('')}`.toUpperCase()
  }
  return fallback
}

function validFont(value, fallback) {
  return FONT_OPTIONS.includes(value) ? value : fallback
}

export function fontStack(name) {
  if (name === 'JetBrains Mono') return `'JetBrains Mono', ui-monospace, Consolas, monospace`
  if (SERIF_FONTS.includes(name)) return `'${name}', Georgia, serif`
  return `'${name}', Inter, system-ui, sans-serif`
}

/* Identidade resolvida para preview/exportação. text === null significa
   "automático": quem desenha escolhe por contraste com o fundo. */
export function resolveIdentity(client) {
  return {
    accent: normalizeHex(client?.primaryColor, '#D8FF3E'),
    background: normalizeHex(client?.secondaryColor, '#0A0A0A'),
    text: isHexColor(client?.textColor) ? client.textColor.toUpperCase() : null,
    titleFont: validFont(client?.titleFont, 'Syne'),
    bodyFont: validFont(client?.bodyFont, 'Inter'),
    logo: client?.logoUrl || client?.logo || '',
  }
}

/* Rascunho editável da tela Identidade visual a partir do cliente salvo. */
export function identityDraft(client) {
  const identity = resolveIdentity(client)
  return {
    name: client?.name || '',
    instagram: client?.instagram || '',
    accent: identity.accent,
    background: identity.background,
    textColor: identity.text || '',
    titleFont: identity.titleFont,
    bodyFont: identity.bodyFont,
    logo: identity.logo,
  }
}

/* Aplica o rascunho no cadastro preservando todo o resto do cliente
   (nicho, tom, público, notas, createdAt…). logo e logoUrl andam juntos
   e font espelha a fonte de título, para telas antigas não quebrarem. */
export function applyIdentityDraft(client, draft) {
  return {
    ...client,
    name: draft.name.trim(),
    instagram: draft.instagram.trim(),
    primaryColor: normalizeHex(draft.accent, '#D8FF3E'),
    secondaryColor: normalizeHex(draft.background, '#0A0A0A'),
    textColor: isHexColor(draft.textColor) ? draft.textColor.toUpperCase() : '',
    titleFont: validFont(draft.titleFont, 'Syne'),
    bodyFont: validFont(draft.bodyFont, 'Inter'),
    font: validFont(draft.titleFont, 'Syne'),
    logo: draft.logo || '',
    logoUrl: draft.logo || '',
  }
}

/* Logo: comprime para caber com folga no cadastro (jsonb + localStorage).
   Teto de ~300 mil caracteres de data URL (~225 KB de arquivo), maior
   lado de 512px, transparência preservada (WebP, com PNG de reserva). */
export const LOGO_MAX_CHARS = 300000
const LOGO_MAX_UPLOAD_BYTES = 25 * 1024 * 1024

export async function compressLogoFile(file) {
  if (!file?.type?.startsWith('image/')) {
    throw new Error('Esse arquivo não é uma imagem. Escolhe a logo em PNG, JPG, WebP ou SVG.')
  }
  if (file.size > LOGO_MAX_UPLOAD_BYTES) {
    throw new Error('Essa imagem passou de 25 MB. Exporta a logo menor e tenta de novo.')
  }
  const objectUrl = URL.createObjectURL(file)
  try {
    const image = await new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('Não consegui ler essa imagem. Tenta outra logo.'))
      img.src = objectUrl
    })
    const naturalWidth = image.naturalWidth || 512
    const naturalHeight = image.naturalHeight || 512
    for (const maxSide of [512, 384, 256, 192]) {
      const scale = Math.min(1, maxSide / Math.max(naturalWidth, naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(naturalHeight * scale))
      const context = canvas.getContext('2d')
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      const candidates = [
        canvas.toDataURL('image/webp', 0.92),
        canvas.toDataURL('image/webp', 0.82),
        canvas.toDataURL('image/png'),
      ]
      const fitting = candidates.find(dataUrl => dataUrl.length <= LOGO_MAX_CHARS)
      if (fitting) return fitting
    }
    throw new Error('Essa logo ficou pesada demais mesmo comprimida. Tenta uma versão menor.')
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}
