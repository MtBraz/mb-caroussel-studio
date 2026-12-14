import { useState } from 'react'
import './ThemeToggle.css'
import { readTheme, saveTheme } from './theme'

/* Botão sol/lua do tema (v21) — topbar, login e Configurações.
   A escolha fica neste aparelho (localStorage), sem nuvem. */
export default function ThemeToggle({ className = '' }) {
  const [theme, setTheme] = useState(() => readTheme())
  const claro = theme === 'claro'

  function toggle() {
    setTheme(saveTheme(claro ? 'escuro' : 'claro'))
  }

  return (
    <button
      type="button"
      className={`theme-toggle ${className}`}
      onClick={toggle}
      aria-pressed={claro}
      aria-label={claro ? 'Voltar para o tema escuro' : 'Usar tema claro'}
      title={claro ? 'Tema escuro' : 'Tema claro'}
    >
      <span aria-hidden="true">{claro ? '☾' : '☀'}</span>
      <span className="theme-toggle-label">{claro ? 'Escuro' : 'Claro'}</span>
    </button>
  )
}
