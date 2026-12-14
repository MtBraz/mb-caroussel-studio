/* Tema claro/escuro (v21).
   ------------------------------------------------------------------
   - A escolha mora no localStorage DESTE aparelho
     ('mb-carousel-theme': 'claro' | 'escuro') — não sincroniza na
     nuvem de propósito: celular e PC podem ter temas diferentes.
   - O atributo data-theme="light" no <html> liga os overrides de
     theme-light.css. Sem atributo = tema escuro original, intacto.
   - applyStoredTheme() roda no main.jsx ANTES do primeiro render e
     um script inline no index.html aplica ainda mais cedo (antes do
     CSS pintar), então não tem flash de tema errado.
   - O preview/exportação dos slides NÃO muda com o tema: o slide é
     a peça do cliente, não a interface do Studio. */

export const THEME_KEY = 'mb-carousel-theme'

export function readTheme() {
  try {
    return localStorage.getItem(THEME_KEY) === 'claro' ? 'claro' : 'escuro'
  } catch {
    return 'escuro'
  }
}

export function applyTheme(theme) {
  const root = document.documentElement
  if (theme === 'claro') root.setAttribute('data-theme', 'light')
  else root.removeAttribute('data-theme')
  // Barra do navegador/PWA acompanha o fundo do tema.
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', theme === 'claro' ? '#F2F0EB' : '#0A0A0A')
  return theme
}

export function applyStoredTheme() {
  return applyTheme(readTheme())
}

export function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    /* sem storage: o tema vale só nesta sessão */
  }
  return applyTheme(theme)
}
