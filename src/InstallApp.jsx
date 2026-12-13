import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import './InstallApp.css'
import { riseItem } from './anim'
import {
  applyUpdate,
  canPromptInstall,
  hasWaitingUpdate,
  isIOS,
  isStandalone,
  promptInstall,
} from './pwa'

// v18 PWA — card discreto em Configurações:
// - Android/Chrome: botão "Instalar app" quando o navegador oferece.
// - iPhone/iPad: instrução manual (a Apple não tem prompt automático).
// - Já instalado (standalone): some o convite, fica só o status.
// - Nova versão esperando: botão "Atualizar agora".
function InstallApp() {
  const [standalone, setStandalone] = useState(() => isStandalone())
  const [installable, setInstallable] = useState(() => canPromptInstall())
  const [updateReady, setUpdateReady] = useState(() => hasWaitingUpdate())
  const [installing, setInstalling] = useState(false)

  useEffect(() => {
    const refresh = () => {
      setStandalone(isStandalone())
      setInstallable(canPromptInstall())
    }
    const onUpdate = () => setUpdateReady(true)
    window.addEventListener('mb-pwa-installable', refresh)
    window.addEventListener('mb-pwa-update', onUpdate)
    const media = window.matchMedia('(display-mode: standalone)')
    media.addEventListener?.('change', refresh)
    return () => {
      window.removeEventListener('mb-pwa-installable', refresh)
      window.removeEventListener('mb-pwa-update', onUpdate)
      media.removeEventListener?.('change', refresh)
    }
  }, [])

  async function handleInstall() {
    setInstalling(true)
    try {
      await promptInstall()
    } finally {
      setInstalling(false)
      setStandalone(isStandalone())
      setInstallable(canPromptInstall())
    }
  }

  return (
    <motion.div className="settings-card install-card" variants={riseItem}>
      <div className="panel-title">APP NO CELULAR</div>
      <div className="install-row">
        <img
          className="install-icon"
          src={`${import.meta.env.BASE_URL}icon-192.png`}
          alt="Ícone do MB Studio"
        />
        <div className="install-copy">
          <strong>MB Studio</strong>
          <span>
            {standalone
              ? 'Instalado neste aparelho. Abre em tela cheia, sem barra do navegador.'
              : 'Instala o Studio como app: ícone na tela inicial, tela cheia e abertura rápida.'}
          </span>
        </div>
      </div>

      {updateReady && (
        <div className="install-update" role="status">
          <span>Nova versão do Studio disponível.</span>
          <button type="button" className="install-button" onClick={applyUpdate}>
            Atualizar agora
          </button>
        </div>
      )}

      {!standalone && installable && (
        <button
          type="button"
          className="install-button install-button-primary"
          onClick={handleInstall}
          disabled={installing}
        >
          {installing ? 'Instalando…' : 'Instalar app'}
        </button>
      )}

      {!standalone && !installable && isIOS() && (
        <ol className="install-steps">
          <li>
            Toca em <strong>Compartilhar</strong> na barra do Safari
          </li>
          <li>
            Escolhe <strong>Adicionar à Tela de Início</strong>
          </li>
          <li>
            Confirma em <strong>Adicionar</strong> — o ícone MB aparece junto dos teus apps
          </li>
        </ol>
      )}

      {!standalone && !installable && !isIOS() && (
        <p className="install-hint">
          Se o botão não aparecer aqui, abre o menu do navegador (⋮) e escolhe{' '}
          <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong>.
        </p>
      )}
    </motion.div>
  )
}

export default InstallApp
