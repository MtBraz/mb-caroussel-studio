import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './theme-light.css'
import App from './App.jsx'
import './Glass.css'
import { initPwa } from './pwa'
import { applyStoredTheme } from './theme'

// Tema (v21): aplica a escolha salva antes do primeiro render —
// o script inline do index.html já aplicou ainda mais cedo; aqui é
// a garantia quando o HTML veio de cache antigo.
applyStoredTheme()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

initPwa()
