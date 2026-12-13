// v18 PWA — registro do service worker + captura do prompt de
// instalação. Sem biblioteca nova.
//
// - Registra o SW só em produção (no dev do Codespaces ele só
//   atrapalharia, servindo código velho enquanto você edita).
// - O caminho é relativo (BASE_URL './'), então funciona na raiz
//   e no subcaminho do GitHub Pages (/mb-caroussel-studio/).
// - Quando uma versão nova fica esperando, avisa a UI pelo evento
//   'mb-pwa-update' (o card em Configurações mostra "Atualizar").

let deferredInstallPrompt = null
let waitingWorker = null
let reloadingForUpdate = false

export function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  )
}

export function isIOS() {
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent)
}

export function canPromptInstall() {
  return deferredInstallPrompt !== null
}

export async function promptInstall() {
  if (!deferredInstallPrompt) return 'unavailable'
  deferredInstallPrompt.prompt()
  const choice = await deferredInstallPrompt.userChoice
  deferredInstallPrompt = null
  window.dispatchEvent(new CustomEvent('mb-pwa-installable'))
  return choice.outcome // 'accepted' | 'dismissed'
}

export function hasWaitingUpdate() {
  return waitingWorker !== null
}

export function applyUpdate() {
  if (!waitingWorker) return
  waitingWorker.postMessage({ type: 'SKIP_WAITING' })
}

export function initPwa() {
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    deferredInstallPrompt = event
    window.dispatchEvent(new CustomEvent('mb-pwa-installable'))
  })
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null
    window.dispatchEvent(new CustomEvent('mb-pwa-installable'))
  })

  if (!import.meta.env.PROD) return
  if (!('serviceWorker' in navigator)) return

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Só recarrega quando foi o usuário que pediu a atualização.
    if (!waitingWorker || reloadingForUpdate) return
    reloadingForUpdate = true
    window.location.reload()
  })

  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register(
        `${import.meta.env.BASE_URL}sw.js`,
      )
      if (registration.waiting && navigator.serviceWorker.controller) {
        waitingWorker = registration.waiting
        window.dispatchEvent(new CustomEvent('mb-pwa-update'))
      }
      registration.addEventListener('updatefound', () => {
        const installing = registration.installing
        if (!installing) return
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            waitingWorker = installing
            window.dispatchEvent(new CustomEvent('mb-pwa-update'))
          }
        })
      })
    } catch {
      // SW é melhoria progressiva: se falhar, o app segue normal.
    }
  })
}
