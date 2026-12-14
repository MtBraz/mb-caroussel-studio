import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import './Notifications.css'
import { useFeedback } from './anim'
import {
  notificationPermission,
  requestNotificationPermission,
  visibleNotifications,
} from './notifications'

/* Notificações (v21): sino no topo com badge, central em painel e
   resumo do dia na dashboard. A geração mora em notifications.js —
   aqui é só apresentação + permissão do navegador. */

const KIND_ICONS = {
  followup: '◎',
  post: '▦',
  due: 'R$',
  briefing: '✎',
  approval: '✓',
  contract: '§',
}

export function NotificationPermissionButton() {
  const { toast } = useFeedback()
  const [permission, setPermission] = useState(() => notificationPermission())

  async function ask() {
    const result = await requestNotificationPermission()
    setPermission(result)
    if (result === 'granted') {
      toast('Notificações do navegador ativadas ✓ Só aviso novidade de verdade, sem spam.')
    } else if (result === 'denied') {
      toast('O navegador bloqueou. Libera nas configurações do site se quiser — a central aqui dentro continua funcionando.')
    }
  }

  if (permission === 'unsupported') {
    return (
      <p className="notif-permission-note">
        Este navegador não suporta notificação web. No iPhone, ela só funciona com o Studio
        instalado na tela de início (iOS 16.4 ou mais novo) — a central de notificações aqui
        dentro funciona de qualquer jeito.
      </p>
    )
  }
  if (permission === 'granted') {
    return (
      <p className="notif-permission-note">
        ✓ Notificações do navegador ativadas neste aparelho. Só disparamos para novidade nova
        (follow-up vencendo, resposta de cliente, conta vencendo) — no iPhone, precisa do
        Studio instalado na tela de início (iOS 16.4+).
      </p>
    )
  }
  return (
    <div className="notif-permission">
      <button type="button" className="ghost-button" onClick={ask}>
        Ativar notificações do navegador
      </button>
      <p className="notif-permission-note">
        {permission === 'denied'
          ? 'Permissão negada neste navegador. Libera nas configurações do site se mudar de ideia — a central aqui dentro segue valendo.'
          : 'Opcional: o navegador avisa mesmo com o Studio fechado. No iPhone, só com o app instalado na tela de início (iOS 16.4+).'}
      </p>
    </div>
  )
}

export function NotificationBell({ notifications, state, onMarkRead, onMarkAllRead, onDismiss, onNavigate }) {
  const [open, setOpen] = useState(false)
  const visible = visibleNotifications(notifications, state)
  const unread = visible.filter(item => !item.read).length

  useEffect(() => {
    if (!open) return undefined
    function onKey(event) {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  function openItem(item) {
    onMarkRead(item.id)
    setOpen(false)
    onNavigate(item.page)
  }

  return (
    <>
      <button
        type="button"
        className="notif-bell"
        onClick={() => setOpen(true)}
        aria-label={
          unread > 0
            ? `Notificações: ${unread} não lida(s)`
            : 'Notificações: nenhuma não lida'
        }
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {unread > 0 && <span className="notif-badge">{unread > 9 ? '9+' : unread}</span>}
      </button>

      {createPortal(
      <AnimatePresence>
        {open && (
          <motion.div
            className="notif-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          >
            <motion.div
              className="notif-panel"
              role="dialog"
              aria-modal="true"
              aria-label="Central de notificações"
              initial={{ y: 28, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 18, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 340, damping: 32 }}
              onClick={event => event.stopPropagation()}
            >
              <div className="notif-panel-head">
                <div>
                  <div className="eyebrow">CENTRAL</div>
                  <h2>Notificações{unread > 0 ? ` (${unread})` : ''}</h2>
                </div>
                <button
                  type="button"
                  className="notif-close"
                  aria-label="Fechar notificações"
                  onClick={() => setOpen(false)}
                >
                  ✕
                </button>
              </div>

              {visible.length === 0 ? (
                <p className="notif-empty">
                  Nada por aqui. Follow-up vencendo, post do dia, conta vencendo, resposta de
                  cliente e contrato parado aparecem nesta central automaticamente.
                </p>
              ) : (
                <div className="notif-list">
                  {visible.map(item => (
                    <div key={item.id} className={`notif-item ${item.read ? 'is-read' : ''}`}>
                      <button type="button" className="notif-item-main" onClick={() => openItem(item)}>
                        <span className="notif-item-icon" aria-hidden="true">
                          {KIND_ICONS[item.kind] || '•'}
                        </span>
                        <span className="notif-item-text">
                          <strong>{item.title}</strong>
                          {item.body && <small>{item.body}</small>}
                        </span>
                        {!item.read && <span className="notif-item-dot" aria-label="Não lida" />}
                      </button>
                      <button
                        type="button"
                        className="notif-dismiss"
                        aria-label={`Dispensar: ${item.title}`}
                        onClick={() => onDismiss(item.id)}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="notif-panel-foot">
                {unread > 0 && (
                  <button type="button" className="ghost-button" onClick={onMarkAllRead}>
                    Marcar todas como lidas
                  </button>
                )}
                <NotificationPermissionButton />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>,
      document.body,
      )}
    </>
  )
}

/* Resumo do dia na dashboard: o que pede atenção hoje, em uma lista
   curta clicável. Sem nada = estado vazio honesto, sem inventar. */
export function DaySummary({ notifications, state, onNavigate, onMarkRead }) {
  const visible = visibleNotifications(notifications, state)
  const top = visible.slice(0, 6)
  const unread = visible.filter(item => !item.read).length
  return (
    <div className="day-summary">
      {top.length === 0 ? (
        <div className="followup-empty">
          Nada pedindo atenção agora: sem follow-up vencendo, post de hoje, conta vencendo ou
          resposta nova de cliente. Quando aparecer, cai aqui e no sino lá em cima.
        </div>
      ) : (
        <div className="followup-list">
          {top.map(item => (
            <button
              key={item.id}
              type="button"
              className="followup-row"
              onClick={() => {
                onMarkRead(item.id)
                onNavigate(item.page)
              }}
            >
              <span className="followup-name">
                <strong>
                  {item.read ? '' : '● '}
                  {item.title}
                </strong>
                {item.body && <small>{item.body}</small>}
              </span>
              <span className={`followup-when ${item.urgency === 0 ? 'overdue' : 'today'}`}>
                {item.urgency === 0 ? 'HOJE' : item.urgency === 1 ? 'EM BREVE' : 'SEMANA'}
              </span>
            </button>
          ))}
        </div>
      )}
      {visible.length > top.length && (
        <p className="notif-permission-note">
          + {visible.length - top.length} outra(s) na central (sino lá em cima)
          {unread > 0 ? ` · ${unread} não lida(s)` : ''}.
        </p>
      )}
    </div>
  )
}
