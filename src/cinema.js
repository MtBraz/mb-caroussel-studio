/* Layout Cinema (v19): capa cinematográfica em camadas.
   Fundo cheio -> brilho -> título gigante -> personagem recortado ->
   palavra script na frente -> moldura editorial. Os ajustes vivem em
   slide.cinema; slides antigos sem o campo usam os padrões daqui. */

export const CINEMA_DEFAULTS = {
  bgZoom: 100, // 100–250 (% sobre o cover)
  bgX: 50, // 0–100 posição horizontal do fundo
  charImage: '', // PNG/WebP transparente do personagem (dataURL)
  charScale: 92, // 40–170 largura do personagem em % do slide
  charX: 50, // 0–100 centro horizontal do personagem
  charY: 0, // -25–55 distância da base em % da altura
  titleSize: 100, // 55–150 escala do título
  titleY: 13, // 4–60 topo do título em % da altura
  titleAlign: 'center', // center | left
  titleStyle: 'metalico', // metalico | solido | destaque | contorno
  scriptWord: '', // palavra manuscrita na frente do personagem
  scriptSize: 100, // 50–180
  scriptY: 62, // 20–90 posição vertical da script em %
  subtitle: '', // serifada elegante (itálico)
  vignette: 55, // 0–100
  glow: 45, // 0–100 brilho atrás do personagem
  grain: 35, // 0–100 grão de filme
  frame: true, // @ no topo + numeração
  swipe: true, // selo "arrasta pro lado"
}

function clampNumber(value, min, max, fallback) {
  const number = Number(value)
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback
}

export function cinemaOf(slide) {
  const raw = slide?.cinema && typeof slide.cinema === 'object' ? slide.cinema : {}
  return {
    bgZoom: clampNumber(raw.bgZoom, 100, 250, CINEMA_DEFAULTS.bgZoom),
    bgX: clampNumber(raw.bgX, 0, 100, CINEMA_DEFAULTS.bgX),
    charImage: typeof raw.charImage === 'string' ? raw.charImage : '',
    charScale: clampNumber(raw.charScale, 40, 170, CINEMA_DEFAULTS.charScale),
    charX: clampNumber(raw.charX, 0, 100, CINEMA_DEFAULTS.charX),
    charY: clampNumber(raw.charY, -25, 55, CINEMA_DEFAULTS.charY),
    titleSize: clampNumber(raw.titleSize, 55, 150, CINEMA_DEFAULTS.titleSize),
    titleY: clampNumber(raw.titleY, 4, 60, CINEMA_DEFAULTS.titleY),
    titleAlign: raw.titleAlign === 'left' ? 'left' : 'center',
    titleStyle: ['metalico', 'solido', 'destaque', 'contorno'].includes(raw.titleStyle)
      ? raw.titleStyle
      : CINEMA_DEFAULTS.titleStyle,
    scriptWord: typeof raw.scriptWord === 'string' ? raw.scriptWord : '',
    scriptSize: clampNumber(raw.scriptSize, 50, 180, CINEMA_DEFAULTS.scriptSize),
    scriptY: clampNumber(raw.scriptY, 20, 90, CINEMA_DEFAULTS.scriptY),
    subtitle: typeof raw.subtitle === 'string' ? raw.subtitle : '',
    vignette: clampNumber(raw.vignette, 0, 100, CINEMA_DEFAULTS.vignette),
    glow: clampNumber(raw.glow, 0, 100, CINEMA_DEFAULTS.glow),
    grain: clampNumber(raw.grain, 0, 100, CINEMA_DEFAULTS.grain),
    frame: raw.frame !== false,
    swipe: raw.swipe !== false,
  }
}

export function blankCinema(overrides = {}) {
  return { ...CINEMA_DEFAULTS, ...overrides }
}

/* Layout Papel (v19): caderno creme com grade, pill de paginação e
   listas em pills (ranking com nota, etapas, timeline, chat). O objeto
   3D recortado que sangra na borda reaproveita cinema.charImage/scale/x/y. */
export const PAPEL_DEFAULTS = {
  variant: 'ranking', // ranking | etapas | timeline | chat
  items: '',
  grid: true,
  pagePill: true,
}

export function papelOf(slide) {
  const raw = slide?.papel && typeof slide.papel === 'object' ? slide.papel : {}
  return {
    variant: ['ranking', 'etapas', 'timeline', 'chat'].includes(raw.variant)
      ? raw.variant
      : PAPEL_DEFAULTS.variant,
    items: typeof raw.items === 'string' ? raw.items : '',
    grid: raw.grid !== false,
    pagePill: raw.pagePill !== false,
  }
}

export function blankPapel(overrides = {}) {
  return { ...PAPEL_DEFAULTS, ...overrides }
}

/* Itens do Papel, um por linha:
   ranking "Nome | 88" · etapas "[x] texto" (destacada) ·
   timeline "09:00 | texto" · chat "eu: texto" / "ia: texto" */
export function papelItems(text) {
  return String(text || '')
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const checked = /^\[(x|X)\]\s*/.test(line)
      const clean = line.replace(/^\[(x|X| )\]\s*/, '').trim()
      const [left, ...rest] = clean.split('|')
      const chat = clean.match(/^(eu|ia|cliente|voce|você)\s*:\s*(.+)$/i)
      return {
        checked,
        label: (rest.length ? left : clean).trim(),
        value: rest.join('|').trim(),
        who: chat ? chat[1].toLowerCase() : '',
        text: chat ? chat[2].trim() : clean,
      }
    })
    .filter(item => item.label || item.text)
}
