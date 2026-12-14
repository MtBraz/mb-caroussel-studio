import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import './Calculator.css'
import { riseItem, staggerContainer, useFeedback } from './anim'
import { formatMoney } from './leads'
import { moneyInputValue, parseMoneyInput } from './proposals'
import {
  CALC_SERVICES,
  calcItemFromService,
  calcTotals,
  emptyCalcItem,
  newPackage,
  proposalSeedFromCalc,
  sortPackages,
} from './calculator'

/* Calculadora de preço (v21): valor/hora × horas estimadas, margem,
   desconto, preço final editável, pacotes reutilizáveis e botão que
   manda tudo pra uma proposta nova pré-preenchida.
   Decisão de UX: página própria no menu (perto de Propostas), porque
   montar pacote é uma tarefa com começo/meio/fim — dentro de
   Propostas viraria aba escondida. */

function NumberField({ label, value, onChange, suffix, placeholder }) {
  return (
    <label className="calc-field">
      <span>{label}</span>
      <span className="calc-input-wrap">
        <input
          inputMode="decimal"
          value={value}
          placeholder={placeholder}
          onChange={event => onChange(event.target.value)}
        />
        {suffix && <small>{suffix}</small>}
      </span>
    </label>
  )
}

function Calculator({
  packages,
  onChangePackages,
  clients,
  leads,
  hourlyRate,
  onSaveHourlyRate,
  onSendToProposal,
}) {
  const { toast } = useFeedback()
  const [name, setName] = useState('')
  const [target, setTarget] = useState('')
  const [items, setItems] = useState(() => [calcItemFromService(CALC_SERVICES[2])])
  const [margin, setMargin] = useState('20')
  const [discount, setDiscount] = useState('0')
  const [finalText, setFinalText] = useState('')
  const [hourlyText, setHourlyText] = useState(() => moneyInputValue(hourlyRate) || '')
  const [editingPackageId, setEditingPackageId] = useState('')

  const hourly = parseMoneyInput(hourlyText) || 0
  const marginPercent = parseMoneyInput(margin) || 0
  const discountPercent = parseMoneyInput(discount) || 0
  const finalPrice = finalText === '' ? null : parseMoneyInput(finalText)

  const totals = useMemo(
    () => calcTotals({ items, hourlyRate: hourly, marginPercent, discountPercent, finalPrice }),
    [items, hourly, marginPercent, discountPercent, finalPrice],
  )
  const sorted = useMemo(() => sortPackages(packages), [packages])
  const hasMensal = items.some(item => item.recurrence === 'mensal')
  const hasUnico = items.some(item => item.recurrence !== 'mensal')

  function updateItem(id, patch) {
    setItems(current => current.map(item => (item.id === id ? { ...item, ...patch } : item)))
  }

  function addService(serviceId) {
    const service = CALC_SERVICES.find(item => item.id === serviceId)
    if (service) setItems(current => [...current, calcItemFromService(service)])
  }

  function saveHourly() {
    onSaveHourlyRate(hourly)
    toast(
      hourly > 0
        ? `Valor/hora salvo: ${formatMoney(hourly)}. Vale pra calculadora em qualquer aparelho.`
        : 'Valor/hora zerado. Define um valor pra conta fazer sentido.',
    )
  }

  function currentPackage() {
    return {
      name,
      items,
      hourlyRate: hourly,
      marginPercent,
      discountPercent,
      finalPrice,
    }
  }

  function savePackage() {
    if (!items.some(item => item.description.trim())) {
      toast('Adiciona pelo menos um item com descrição antes de salvar o pacote.')
      return
    }
    if (editingPackageId) {
      onChangePackages(
        packages.map(item =>
          item.id === editingPackageId
            ? {
                ...item,
                ...currentPackage(),
                name: name.trim() || item.name,
                updatedAt: new Date().toISOString(),
              }
            : item,
        ),
      )
      toast(`Pacote "${name.trim() || 'sem nome'}" atualizado ✓`)
    } else {
      const pkg = newPackage(currentPackage())
      onChangePackages([pkg, ...packages])
      setEditingPackageId(pkg.id)
      toast(`Pacote "${pkg.name}" salvo ✓ Reutiliza quando quiser, aqui embaixo.`)
    }
  }

  function loadPackage(pkg) {
    setEditingPackageId(pkg.id)
    setName(pkg.name)
    setItems((pkg.items || []).map(item => ({ ...item, id: item.id || crypto.randomUUID() })))
    setMargin(String(pkg.marginPercent ?? 0))
    setDiscount(String(pkg.discountPercent ?? 0))
    setFinalText(pkg.finalPrice === null || pkg.finalPrice === undefined ? '' : moneyInputValue(pkg.finalPrice))
    if (pkg.hourlyRate) setHourlyText(moneyInputValue(pkg.hourlyRate))
    window.scrollTo({ top: 0, behavior: 'smooth' })
    toast(`Pacote "${pkg.name}" carregado — ajusta e manda pra proposta.`)
  }

  function removePackage(pkg) {
    if (!window.confirm(`Excluir o pacote "${pkg.name}"? Propostas já criadas a partir dele não mudam.`)) return
    onChangePackages(packages.filter(item => item.id !== pkg.id))
    if (editingPackageId === pkg.id) setEditingPackageId('')
    toast('Pacote excluído.')
  }

  function newCalc() {
    setEditingPackageId('')
    setName('')
    setTarget('')
    setItems([emptyCalcItem()])
    setMargin('20')
    setDiscount('0')
    setFinalText('')
  }

  function sendToProposal() {
    if (!items.some(item => item.description.trim())) {
      toast('Adiciona pelo menos um item com descrição antes de mandar pra proposta.')
      return
    }
    if (hourly <= 0) {
      toast('Define o valor/hora primeiro — sem ele o preço sai zerado.')
      return
    }
    const [kind, id] = target.split(':')
    const client = kind === 'client' ? clients.find(item => item.id === id) : null
    const lead = kind === 'lead' ? leads.find(item => item.id === id) : null
    onSendToProposal(
      proposalSeedFromCalc({ ...currentPackage(), client, lead }),
    )
  }

  return (
    <motion.div
      className="page-content calculator-page"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      <motion.section className="welcome" variants={riseItem}>
        <div>
          <div className="eyebrow">COMERCIAL · PREÇO</div>
          <h1>Calculadora.</h1>
          <p>
            Monta o pacote por horas, aplica margem e desconto, fecha o preço e manda pra
            proposta sem redigitar nada.
          </p>
        </div>
        <motion.button type="button" className="ghost-button" onClick={newCalc} whileTap={{ scale: 0.98 }}>
          Nova conta
        </motion.button>
      </motion.section>

      <div className="calc-layout">
        <motion.section className="calc-card" variants={riseItem}>
          <div className="eyebrow">1 · PACOTE</div>
          <div className="calc-grid-2">
            <label className="calc-field">
              <span>Nome do pacote</span>
              <input
                value={name}
                onChange={event => setName(event.target.value)}
                placeholder="Ex.: Social media Essencial"
              />
            </label>
            <label className="calc-field">
              <span>Para quem? (cliente ou lead)</span>
              <select value={target} onChange={event => setTarget(event.target.value)}>
                <option value="">Avulso (sem vínculo)</option>
                {clients.length > 0 && (
                  <optgroup label="Clientes">
                    {clients.map(client => (
                      <option key={client.id} value={`client:${client.id}`}>
                        {client.name}
                      </option>
                    ))}
                  </optgroup>
                )}
                {leads.length > 0 && (
                  <optgroup label="Leads">
                    {leads.map(lead => (
                      <option key={lead.id} value={`lead:${lead.id}`}>
                        {lead.name} · {lead.stage}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </label>
          </div>

          <div className="calc-hourly">
            <NumberField
              label="Seu valor/hora (R$)"
              value={hourlyText}
              onChange={setHourlyText}
              suffix="/h"
              placeholder="Ex.: 90"
            />
            <button type="button" className="ghost-button" onClick={saveHourly}>
              Salvar valor/hora
            </button>
          </div>
          {hourly <= 0 && (
            <p className="calc-note">
              Sem valor/hora a conta sai zerada. Pensa no que sua hora precisa valer pra fechar
              o mês — a Gestão mostra seu custo/hora real pra comparar.
            </p>
          )}

          <div className="calc-items">
            {items.map(item => (
              <div className="calc-item" key={item.id}>
                <label className="calc-field calc-item-desc">
                  <span>Serviço / item</span>
                  <input
                    value={item.description}
                    onChange={event => updateItem(item.id, { description: event.target.value })}
                    placeholder="Descreve o item…"
                  />
                </label>
                <NumberField
                  label="Horas estimadas"
                  value={String(item.hours ?? '')}
                  onChange={value => updateItem(item.id, { hours: parseMoneyInput(value) || 0 })}
                  suffix="h"
                />
                <NumberField
                  label="Quantidade"
                  value={String(item.qty ?? 1)}
                  onChange={value => updateItem(item.id, { qty: Math.max(1, Math.round(parseMoneyInput(value) || 1)) })}
                />
                <label className="calc-field">
                  <span>Recorrência</span>
                  <select
                    value={item.recurrence}
                    onChange={event => updateItem(item.id, { recurrence: event.target.value })}
                  >
                    <option value="unico">Único</option>
                    <option value="mensal">Mensal</option>
                  </select>
                </label>
                <div className="calc-item-value">
                  <span>{formatMoney((Number(item.hours) || 0) * (Number(item.qty) || 1) * hourly)}</span>
                  <button
                    type="button"
                    aria-label={`Remover item ${item.description || ''}`}
                    className="calc-remove"
                    onClick={() => setItems(current => current.filter(entry => entry.id !== item.id))}
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="calc-add-row">
            <label className="calc-field">
              <span>Adicionar serviço MB</span>
              <select
                value=""
                onChange={event => {
                  addService(event.target.value)
                  event.target.value = ''
                }}
              >
                <option value="">Escolhe um serviço…</option>
                {CALC_SERVICES.map(service => (
                  <option key={service.id} value={service.id}>
                    {service.label} · ~{service.hours}h{service.recurrence === 'mensal' ? '/mês' : ''}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="ghost-button"
              onClick={() => setItems(current => [...current, emptyCalcItem()])}
            >
              + Item livre
            </button>
          </div>
        </motion.section>

        <motion.section className="calc-card calc-summary" variants={riseItem}>
          <div className="eyebrow">2 · PREÇO</div>
          <div className="calc-grid-2">
            <NumberField label="Margem" value={margin} onChange={setMargin} suffix="%" />
            <NumberField label="Desconto" value={discount} onChange={setDiscount} suffix="%" />
          </div>
          <dl className="calc-lines">
            <div>
              <dt>Base ({totals.totalHours}h × {formatMoney(hourly)})</dt>
              <dd>{formatMoney(totals.base)}</dd>
            </div>
            <div>
              <dt>Margem ({marginPercent}%)</dt>
              <dd>+ {formatMoney(totals.margin)}</dd>
            </div>
            <div>
              <dt>Desconto ({discountPercent}%)</dt>
              <dd>− {formatMoney(totals.discount)}</dd>
            </div>
            <div className="calc-line-suggested">
              <dt>Preço sugerido</dt>
              <dd>{formatMoney(totals.suggested)}</dd>
            </div>
          </dl>
          <label className="calc-field">
            <span>Preço final (editável — vazio usa o sugerido)</span>
            <input
              inputMode="decimal"
              value={finalText}
              placeholder={moneyInputValue(Math.round(totals.suggested * 100) / 100)}
              onChange={event => setFinalText(event.target.value)}
            />
          </label>
          <div className="calc-final">
            <span>FECHA EM</span>
            <strong>{formatMoney(totals.final)}</strong>
            {hasMensal && hasUnico && (
              <small>
                {formatMoney(totals.finalUnico)} único + {formatMoney(totals.finalMensal)}/mês
              </small>
            )}
            {hasMensal && !hasUnico && <small>por mês, recorrente</small>}
            {totals.totalHours > 0 && (
              <small>hora efetiva: {formatMoney(totals.effectiveHourly)}/h</small>
            )}
          </div>
          <div className="calc-actions">
            <button type="button" className="ghost-button" onClick={savePackage}>
              {editingPackageId ? 'Atualizar pacote' : 'Salvar pacote'}
            </button>
            <button type="button" className="primary-button" onClick={sendToProposal}>
              Enviar pra proposta →
            </button>
          </div>
          <p className="calc-note">
            A proposta nasce com itens, valores e recorrência preenchidos — você só revisa e
            manda. Nada aqui cobra o cliente: preço é pra proposta, cobrança é outro passo.
          </p>
        </motion.section>
      </div>

      <motion.section className="calc-card" variants={riseItem}>
        <div className="eyebrow">PACOTES SALVOS</div>
        <h2>Reutilizar pacote</h2>
        {sorted.length === 0 ? (
          <p className="calc-note">
            Nenhum pacote salvo ainda. Monta um acima (ex.: Social media Essencial, Website
            completo) e salva — na próxima proposta é um clique pra carregar.
          </p>
        ) : (
          <div className="calc-packages">
            {sorted.map(pkg => {
              const pkgTotals = calcTotals(pkg)
              return (
                <article className="calc-package" key={pkg.id}>
                  <div className="calc-package-info">
                    <strong>{pkg.name}</strong>
                    <small>
                      {(pkg.items || []).length} item(ns) · {pkgTotals.totalHours}h ·{' '}
                      {formatMoney(pkgTotals.final)}
                      {(pkg.items || []).some(item => item.recurrence === 'mensal') ? ' (com mensal)' : ''}
                    </small>
                  </div>
                  <div className="calc-package-actions">
                    <button type="button" className="ghost-button" onClick={() => loadPackage(pkg)}>
                      Carregar
                    </button>
                    <button type="button" className="ghost-button danger" onClick={() => removePackage(pkg)}>
                      Excluir
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </motion.section>
    </motion.div>
  )
}

export default Calculator
