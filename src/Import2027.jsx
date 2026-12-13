import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import './Import2027.css'
import { useFeedback } from './anim'
import {
  buildCalendar2027Posts,
  previewCalendar2027,
  removeCalendar2027Posts,
} from './calendar2027'

function formatDate(key) {
  const [year, month, day] = String(key || '').split('-').map(Number)
  if (!year || !month || !day) return key || '—'
  return new Date(year, month - 1, day).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

/* Importar calendário 2027 (v12): prévia com contagem antes de gravar,
   idempotente (reimportar não duplica) e com desfazer do lote.
   Usado no Calendário e em Configurações. */
function Import2027({ posts, clients, onChangePosts, variant = 'button' }) {
  const { toast } = useFeedback()
  const [open, setOpen] = useState(false)
  const [confirmUndo, setConfirmUndo] = useState(false)
  const [doneMessage, setDoneMessage] = useState('')

  const preview = useMemo(
    () => previewCalendar2027(posts, clients),
    [posts, clients],
  )

  function openModal() {
    setConfirmUndo(false)
    setDoneMessage('')
    setOpen(true)
  }

  function doImport() {
    const fresh = buildCalendar2027Posts(posts, clients)
    if (fresh.length === 0) {
      setDoneMessage('Nada novo pra importar — o calendário 2027 já está todo aqui.')
      return
    }
    onChangePosts([...posts, ...fresh])
    setDoneMessage(
      `${fresh.length} post(s) de 2027 importado(s)${preview.client ? ` para ${preview.client.name}` : ' sem cliente vinculado'}. Já estão no Calendário e no Quadro.`,
    )
    toast(`Calendário 2027 importado: ${fresh.length} post(s) novo(s).`)
  }

  function doUndo() {
    const remaining = removeCalendar2027Posts(posts)
    const removed = posts.length - remaining.length
    onChangePosts(remaining)
    setConfirmUndo(false)
    setDoneMessage(
      `${removed} post(s) importado(s) removido(s). Os posts criados manualmente continuam aqui.`,
    )
    toast(`Importação desfeita: ${removed} post(s) removido(s).`)
  }

  const examples = preview.freshEntries.slice(0, 4)

  return (
    <>
      {variant === 'card' ? (
        <div className="import2027-card">
          <div className="panel-title">CALENDÁRIO 2027 DA MB</div>
          <p className="settings-note">
            Traz o ano inteiro planejado pro Calendário e pro Quadro:{' '}
            {preview.total} posts ({preview.carrosseis} carrosséis ter/qui 19h +{' '}
            {preview.reels} reels de sexta), de {formatDate(preview.start)} a{' '}
            {formatDate(preview.end)}.
            {preview.importedNow > 0
              ? ` Hoje já existem ${preview.importedNow} post(s) importado(s) — reimportar não duplica.`
              : ''}
          </p>
          <motion.button
            type="button"
            className="primary-button full"
            onClick={openModal}
            whileTap={{ scale: 0.98 }}
          >
            Importar calendário 2027
          </motion.button>
        </div>
      ) : (
        <motion.button
          type="button"
          className="ghost-button import2027-trigger"
          onClick={openModal}
          whileTap={{ scale: 0.98 }}
        >
          Importar 2027
        </motion.button>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            className="import2027-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          >
            <motion.div
              className="import2027-panel"
              role="dialog"
              aria-modal="true"
              aria-label="Importar calendário 2027"
              initial={{ opacity: 0, y: 18, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.99 }}
              transition={{ type: 'spring', stiffness: 340, damping: 32 }}
              onClick={event => event.stopPropagation()}
            >
              <div className="eyebrow">CONTEÚDO · 2027 ENGATILHADO</div>
              <h2>Importar calendário 2027.</h2>
              <p className="import2027-intro">
                O ano inteiro da MB, do plano que você já aprovou: carrossel
                terça e quinta às 19h, reel de sexta, título e palavra-chave
                de cada post. Tudo entra como <strong>Ideia</strong> (o Sinais
                de 04/01 entra <strong>Pronto</strong>).
              </p>

              <ul className="import2027-stats">
                <li>
                  <span>Total no plano</span>
                  <strong>{preview.total} posts</strong>
                </li>
                <li>
                  <span>Carrosséis / Reels</span>
                  <strong>
                    {preview.carrosseis} / {preview.reels}
                  </strong>
                </li>
                <li>
                  <span>Período</span>
                  <strong>
                    {formatDate(preview.start)} — {formatDate(preview.end)}
                  </strong>
                </li>
                <li>
                  <span>Já existem aqui</span>
                  <strong>{preview.existing}</strong>
                </li>
                <li>
                  <span>Novos nesta importação</span>
                  <strong>{preview.fresh}</strong>
                </li>
                <li>
                  <span>Cliente vinculado</span>
                  <strong>{preview.client ? preview.client.name : 'Nenhum'}</strong>
                </li>
              </ul>

              {!preview.client && (
                <p className="import2027-warning" role="alert">
                  Não achei o cliente MB no cadastro (nome “MB Design…” ou
                  Instagram @mb.desenvolvimento), então os posts entram{' '}
                  <strong>sem cliente</strong>. Dá pra vincular depois, ou
                  cadastrar a MB em Clientes e importar de novo — sem duplicar.
                </p>
              )}

              {examples.length > 0 && (
                <div className="import2027-examples">
                  <div className="import2027-examples-label">COMEÇA ASSIM</div>
                  {examples.map(entry => (
                    <div className="import2027-example" key={entry.importKey}>
                      <span>{formatDate(entry.date)}</span>
                      <strong>{entry.title}</strong>
                      <small>
                        {entry.format}
                        {entry.time ? ` · ${entry.time}` : ''}
                        {entry.cta ? ` · CTA ${entry.cta}` : ''}
                      </small>
                    </div>
                  ))}
                </div>
              )}

              <p className="import2027-note">
                Datas de respiro respeitadas: 02/02 só o FEED, 04/02 CARNAVAL,
                09/02 sem carrossel (stories leves), 25/03 PÁSCOA e 05/08 PAIS.
                Importar de novo não duplica nada.
              </p>

              {doneMessage && (
                <p className="import2027-done" role="status">
                  {doneMessage}
                </p>
              )}

              <div className="import2027-actions">
                <button type="button" className="ghost-button" onClick={() => setOpen(false)}>
                  {doneMessage ? 'Fechar' : 'Cancelar'}
                </button>
                <motion.button
                  type="button"
                  className="primary-button"
                  onClick={doImport}
                  disabled={preview.fresh === 0}
                  whileTap={{ scale: 0.98 }}
                >
                  {preview.fresh === 0
                    ? 'Tudo já importado'
                    : `Importar ${preview.fresh} post(s)`}
                </motion.button>
              </div>

              {preview.importedNow > 0 && (
                <div className="import2027-undo">
                  {confirmUndo ? (
                    <>
                      <p>
                        Apagar os {preview.importedNow} post(s) importado(s) do
                        calendário 2027? Posts criados manualmente ficam.
                      </p>
                      <div className="import2027-actions">
                        <button
                          type="button"
                          className="ghost-button"
                          onClick={() => setConfirmUndo(false)}
                        >
                          Manter
                        </button>
                        <button type="button" className="ghost-button danger" onClick={doUndo}>
                          Apagar importados
                        </button>
                      </div>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="text-button import2027-undo-trigger"
                      onClick={() => setConfirmUndo(true)}
                    >
                      Desfazer importação ({preview.importedNow} post(s)) →
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

export default Import2027
