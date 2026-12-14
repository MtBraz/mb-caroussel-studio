/* MB Studio — service worker (v18 PWA, identidade v22)
 *
 * Estratégia (segura contra cache velho e contra vazamento de dados):
 * - HTML (navegação): NETWORK-FIRST. Online, sempre a versão nova;
 *   offline, cai para o shell em cache. Ninguém fica preso numa
 *   versão antiga depois de um deploy.
 * - Assets com hash do Vite (/assets/*): CACHE-FIRST (o nome muda a
 *   cada build, então cache velho nunca é servido para código novo).
 * - Ícones/manifest/fontes: stale-while-revalidate / cache-first.
 * - Supabase e qualquer outra API: NUNCA intercepta, NUNCA cacheia.
 *   Resposta de API/dado do usuário não entra em cache nenhum.
 * - Portal de aprovação (#/aprovar/...): é a mesma página (hash), o
 *   snapshot vem da API (não cacheada) — nada do cliente fica salvo.
 * - Ao ativar uma versão nova, caches antigos são apagados.
 *
 * Para forçar uma limpeza geral um dia: suba o número da VERSION.
 */
const VERSION = 'v22-identidade'
const SHELL_CACHE = `mb-studio-shell-${VERSION}`
const RUNTIME_CACHE = `mb-studio-runtime-${VERSION}`
const FONT_CACHE = `mb-studio-fonts-${VERSION}`
const CURRENT_CACHES = [SHELL_CACHE, RUNTIME_CACHE, FONT_CACHE]

const SHELL_FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.png',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './selo-mb-studio.png',
]

self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE)
      await cache.addAll(SHELL_FILES)
      // Descobre os assets com hash referenciados pelo index.html e
      // já deixa o shell completo em cache na primeira instalação
      // (senão o offline só funcionaria depois da segunda visita).
      try {
        const response = await fetch('./index.html', { cache: 'no-cache' })
        const html = await response.text()
        const assetUrls = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
          .map(match => match[1])
          .filter(url => url.includes('assets/'))
        if (assetUrls.length > 0) {
          const runtime = await caches.open(RUNTIME_CACHE)
          await runtime.addAll(assetUrls)
        }
      } catch {
        // Sem rede na instalação: o runtime cache enche na próxima
        // visita online. Nada quebra.
      }
    })(),
  )
})

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(
        keys
          .filter(key => key.startsWith('mb-studio-') && !CURRENT_CACHES.includes(key))
          .map(key => caches.delete(key)),
      )
      await self.clients.claim()
    })(),
  )
})

// A página pede para ativar a versão nova quando o usuário aceita
// o aviso "nova versão disponível" (ver src/pwa.js).
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

async function networkFirstNavigation(request) {
  const cache = await caches.open(SHELL_CACHE)
  try {
    const response = await fetch(request)
    // Guarda só o shell limpo (sem query/hash) para o modo offline.
    if (response.ok) {
      cache.put('./index.html', response.clone())
    }
    return response
  } catch {
    const cached = (await cache.match('./index.html')) || (await cache.match('./'))
    if (cached) return cached
    throw new Error('offline-sem-shell')
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(request)
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok || response.type === 'opaque') {
    cache.put(request, response.clone())
  }
  return response
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(request)
  const network = fetch(request)
    .then(response => {
      if (response.ok || response.type === 'opaque') {
        cache.put(request, response.clone())
      }
      return response
    })
    .catch(() => cached)
  return cached || network
}

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)

  // Fontes do Google: CSS atualiza em segundo plano, arquivos são
  // imutáveis e ficam em cache (app offline mantém a tipografia).
  if (url.hostname === 'fonts.googleapis.com') {
    event.respondWith(staleWhileRevalidate(request, FONT_CACHE))
    return
  }
  if (url.hostname === 'fonts.gstatic.com') {
    event.respondWith(cacheFirst(request, FONT_CACHE))
    return
  }

  // Qualquer outra origem (Supabase/API/terceiros): NÃO intercepta.
  // Dado do usuário nunca passa por cache.
  if (url.origin !== self.location.origin) return

  // Navegação: network-first (versão nova sempre que houver rede).
  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(request))
    return
  }

  // Assets com hash do build: imutáveis, cache-first.
  if (url.pathname.includes('/assets/')) {
    event.respondWith(cacheFirst(request, RUNTIME_CACHE))
    return
  }

  // Ícones, manifest, favicon e demais arquivos do shell.
  if (/\.(?:png|svg|ico|webmanifest)$/.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(request, SHELL_CACHE))
  }
  // O resto segue para a rede sem interceptação.
})
