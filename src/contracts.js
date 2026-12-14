/* ------------------------------------------------------------------ */
/* Gerador de contratos (v20) — modelos, cláusulas e regras puras      */
/* (Contracts: lista/editor/prévia/PDF · App: estado + nuvem/backup)   */
/*                                                                     */
/* Formato de cada contrato:                                           */
/*   id, status: 'rascunho'|'enviado'|'assinado'|'cancelado',          */
/*   clientId, leadId,                                                 */
/*   client:     { name, document, address, email, phone },            */
/*   contractor: { name, document, address, email, representative },   */
/*   serviceType (id do modelo), serviceTitle, scope, deliverables,    */
/*   totalValue, downPaymentPercent, installments, paymentMethod,      */
/*   deadlineDays, deadlineType: 'corridos'|'uteis'|'meses',           */
/*   revisionsIncluded, lateFeePercent, lateInterestPercent,           */
/*   terminationNoticeDays, allowPortfolio, confidentiality,           */
/*   confidentialityMonths, signedCity, signedDate (AAAA-MM-DD),       */
/*   forumCity, extraClauses,                                          */
/*   receiptId, transactionId, receiptAt, transactionAt,               */
/*   createdAt, updatedAt, sentAt, signedAt, cancelledAt               */
/*                                                                     */
/* AVISO: modelo gerado automaticamente a partir de textos padrão.     */
/* Não é aconselhamento jurídico; revisão por advogado é recomendada   */
/* antes de assinar, principalmente em valores altos.                  */
/* ------------------------------------------------------------------ */

import { formatMoney, todayKey } from './leads.js'

export const CONTRACTS_KEY = 'mb-carousel-contracts'

export const CONTRACT_STATUSES = ['rascunho', 'enviado', 'assinado', 'cancelado']

export const CONTRACT_STATUS_LABELS = {
  rascunho: 'Rascunho',
  enviado: 'Enviado',
  assinado: 'Assinado',
  cancelado: 'Cancelado',
}

export const PAYMENT_METHODS = [
  'Pix',
  'Transferência bancária',
  'Cartão de crédito',
  'Boleto',
  'Dinheiro',
  'A combinar',
]

export const DEADLINE_TYPES = [
  { id: 'corridos', label: 'dias corridos' },
  { id: 'uteis', label: 'dias úteis' },
  { id: 'meses', label: 'meses de vigência' },
]

export const DEFAULT_CONTRACTOR = {
  name: 'MB Design e Desenvolvimento',
  document: '',
  address: '',
  email: '',
  representative: 'Matheus Braz',
}

export const LEGAL_DISCLAIMER =
  'Modelo gerado automaticamente a partir de textos padrão — não é aconselhamento jurídico. ' +
  'Antes de assinar (principalmente em valores altos), vale uma revisão de advogado. ' +
  'Confira nomes, documentos, valores e prazos: o que está nos campos é o que sai no documento.'

/* ------------------------------------------------------------------ */
/* Modelos de serviço — escopo/entregáveis/prazo/revisões pré-         */
/* preenchidos e editáveis; as cláusulas são montadas em               */
/* buildContractClauses() usando os textos específicos de cada modelo. */
/* ------------------------------------------------------------------ */

export const SERVICE_TEMPLATES = [
  {
    id: 'website',
    label: 'Website',
    serviceTitle: 'Criação de website institucional',
    scope:
      'Planejamento, design e desenvolvimento de website institucional responsivo (computador, tablet e celular), ' +
      'com as páginas combinadas entre as partes (ex.: início, sobre, serviços, portfólio/cases e contato), ' +
      'formulário de contato e/ou botão de WhatsApp, otimização básica de velocidade e SEO técnico inicial ' +
      '(títulos, descrições e estrutura de cabeçalhos).',
    deliverables: [
      'Website publicado no domínio da CONTRATANTE',
      'Layout responsivo aprovado nas revisões incluídas',
      'Acessos administrativos do site (quando houver painel)',
      'Orientação básica de uso (vídeo ou reunião curta)',
    ],
    outOfScope:
      'Não estão incluídos, salvo acordo escrito em contrário: hospedagem, registro/renovação de domínio, ' +
      'produção de textos e fotos profissionais, loja virtual/e-commerce, manutenção contínua após a entrega ' +
      'e campanhas de tráfego pago. Custos de hospedagem e domínio são da CONTRATANTE.',
    deadlineDays: 30,
    deadlineType: 'corridos',
    revisionsIncluded: 2,
    objectText:
      'a criação de um website institucional para a CONTRATANTE, conforme o escopo detalhado na Cláusula Segunda',
    contractorDuties: [
      'Desenvolver o website conforme o escopo e o layout aprovados',
      'Testar o funcionamento nas principais telas (computador e celular) antes da entrega',
      'Publicar o website no domínio indicado pela CONTRATANTE, após a quitação combinada',
    ],
    clientDuties: [
      'Enviar textos, imagens, logotipo e acessos (domínio/hospedagem) necessários ao projeto',
      'Aprovar layout e conteúdo dentro dos prazos combinados, para não travar o cronograma',
    ],
    rightsNote:
      'O código e o layout desenvolvidos especificamente para este projeto passam a ser de uso da CONTRATANTE após a quitação total. ' +
      'Bibliotecas, fontes e ferramentas de terceiros seguem as licenças dos respectivos donos.',
  },
  {
    id: 'landing-page',
    label: 'Landing page',
    serviceTitle: 'Criação de landing page',
    scope:
      'Planejamento, design e desenvolvimento de landing page de página única, focada em conversão ' +
      '(captação de leads, vendas ou agendamentos), com chamada principal, benefícios, prova social/depoimentos ' +
      'fornecidos pela CONTRATANTE, chamada para ação (formulário e/ou WhatsApp) e versão responsiva para celular.',
    deliverables: [
      'Landing page publicada no endereço combinado',
      'Botão/formulário de contato funcionando',
      'Instalação de pixel/etiqueta de medição, se a CONTRATANTE fornecer os códigos',
    ],
    outOfScope:
      'Não estão incluídos, salvo acordo escrito em contrário: gestão de tráfego pago/anúncios, verba de mídia, ' +
      'hospedagem e domínio, produção de vídeos e páginas adicionais além da página única contratada.',
    deadlineDays: 15,
    deadlineType: 'corridos',
    revisionsIncluded: 2,
    objectText:
      'a criação de uma landing page focada em conversão para a CONTRATANTE, conforme o escopo detalhado na Cláusula Segunda',
    contractorDuties: [
      'Desenvolver a landing page conforme o escopo e o layout aprovados',
      'Testar links, botões e formulário antes da entrega',
    ],
    clientDuties: [
      'Enviar oferta, textos-base, depoimentos, imagens e acessos necessários',
      'Aprovar o layout dentro dos prazos combinados',
    ],
    rightsNote:
      'A página desenvolvida especificamente para este projeto passa a ser de uso da CONTRATANTE após a quitação total. ' +
      'Ferramentas e bibliotecas de terceiros seguem as licenças dos respectivos donos.',
  },
  {
    id: 'social-media',
    label: 'Social media / gestão de conteúdo',
    serviceTitle: 'Gestão de conteúdo para redes sociais',
    scope:
      'Planejamento e produção de conteúdo para as redes sociais da CONTRATANTE durante a vigência deste contrato: ' +
      'calendário de conteúdo, criação das artes/peças combinadas por mês (feed e/ou stories, conforme combinado entre as partes), ' +
      'legendas e agendamento/publicação nos perfis indicados. Quantidade mensal de peças: a combinar e registrar por escrito entre as partes.',
    deliverables: [
      'Calendário mensal de conteúdo',
      'Peças de conteúdo produzidas conforme a quantidade combinada',
      'Legendas das peças produzidas',
      'Publicação ou agendamento nos perfis indicados pela CONTRATANTE',
    ],
    outOfScope:
      'Não estão incluídos, salvo acordo escrito em contrário: verba e gestão de anúncios/tráfego pago, ' +
      'produção audiovisual presencial (filmagem/fotografia no local), atendimento de mensagens/comentários ' +
      'em nome da CONTRATANTE e peças além da quantidade mensal combinada (cobradas à parte, mediante aprovação).',
    deadlineDays: 3,
    deadlineType: 'meses',
    revisionsIncluded: 2,
    objectText:
      'a gestão e produção de conteúdo para as redes sociais da CONTRATANTE, conforme o escopo detalhado na Cláusula Segunda',
    contractorDuties: [
      'Produzir e entregar o conteúdo dentro do calendário combinado',
      'Manter a identidade visual e o tom de voz da CONTRATANTE nas peças',
      'Guardar sigilo sobre senhas e acessos recebidos, usando-os só para este trabalho',
    ],
    clientDuties: [
      'Fornecer acessos aos perfis, informações, fotos e materiais necessários',
      'Aprovar as peças nos prazos combinados; atraso na aprovação pode empurrar as publicações',
      'Responder pelos produtos/serviços anunciados e pela veracidade das informações fornecidas',
    ],
    rightsNote:
      'As peças produzidas e pagas podem ser usadas pela CONTRATANTE nos seus canais. ' +
      'Modelos, métodos e arquivos de trabalho da CONTRATADA não são transferidos, salvo acordo escrito.',
  },
  {
    id: 'identidade-visual',
    label: 'Identidade visual / branding',
    serviceTitle: 'Identidade visual completa',
    scope:
      'Criação da identidade visual da marca da CONTRATANTE: estudo inicial, conceito, logotipo e variações, ' +
      'paleta de cores, tipografia, elementos gráficos de apoio e manual/guia de uso da marca, ' +
      'com aplicações combinadas entre as partes (ex.: perfil e destaques de Instagram, papelaria ou apresentação).',
    deliverables: [
      'Logotipo principal e variações (arquivos em PNG, JPG, PDF e/ou vetor, conforme combinado)',
      'Paleta de cores e tipografia definidas',
      'Manual/guia de uso da marca em PDF',
      'Aplicações combinadas entre as partes',
    ],
    outOfScope:
      'Não estão incluídos, salvo acordo escrito em contrário: registro da marca no INPI e taxas oficiais, ' +
      'pesquisa jurídica de anterioridade, impressão de materiais, compra de fontes pagas e aplicações além das combinadas.',
    deadlineDays: 30,
    deadlineType: 'corridos',
    revisionsIncluded: 3,
    objectText:
      'a criação da identidade visual da marca da CONTRATANTE, conforme o escopo detalhado na Cláusula Segunda',
    contractorDuties: [
      'Apresentar o conceito e as propostas dentro do processo combinado',
      'Entregar os arquivos finais nos formatos combinados, após a quitação',
    ],
    clientDuties: [
      'Responder o briefing e enviar referências e informações da marca',
      'Escolher e aprovar a direção criativa nos prazos combinados',
      'Verificar, se quiser, a registrabilidade da marca (INPI) — a criação não garante registro',
    ],
    rightsNote:
      'Após a quitação total, a CONTRATANTE pode usar a identidade criada para a sua marca, inclusive registrar no INPI por conta própria. ' +
      'Propostas não aprovadas continuam sendo da CONTRATADA e não podem ser usadas.',
  },
  {
    id: 'ui-ux',
    label: 'UI/UX design',
    serviceTitle: 'Design de interface e experiência (UI/UX)',
    scope:
      'Design de interface e experiência do usuário (UI/UX) do produto digital da CONTRATANTE: entendimento do fluxo, ' +
      'arquitetura das telas combinadas, design visual das telas (desktop e/ou mobile, conforme combinado), ' +
      'protótipo navegável e guia de componentes/estilos para o desenvolvimento.',
    deliverables: [
      'Telas desenhadas no escopo combinado (arquivo de design compartilhado)',
      'Protótipo navegável das telas principais',
      'Guia de cores, tipografia e componentes utilizados',
    ],
    outOfScope:
      'Não estão incluídos, salvo acordo escrito em contrário: desenvolvimento/programação do produto, ' +
      'testes com usuários recrutados, ilustrações personalizadas, redação completa do produto e telas além das combinadas.',
    deadlineDays: 30,
    deadlineType: 'corridos',
    revisionsIncluded: 2,
    objectText:
      'o design de interface e experiência do usuário (UI/UX) do produto digital da CONTRATANTE, conforme o escopo detalhado na Cláusula Segunda',
    contractorDuties: [
      'Desenhar as telas e fluxos combinados, apresentando para aprovação nas etapas combinadas',
      'Entregar o arquivo de design organizado para o time de desenvolvimento',
    ],
    clientDuties: [
      'Fornecer regras do negócio, acessos, textos e materiais necessários',
      'Validar fluxos e aprovar telas nos prazos combinados',
    ],
    rightsNote:
      'Após a quitação total, a CONTRATANTE pode usar os designs criados neste projeto no seu produto. ' +
      'Componentes e bibliotecas de terceiros seguem as licenças dos respectivos donos.',
  },
  {
    id: 'solucoes-digitais',
    label: 'Soluções digitais',
    serviceTitle: 'Solução digital sob medida',
    scope:
      'Desenvolvimento da solução digital combinada entre as partes (ex.: sistema, automação, página especial, ' +
      'ferramenta interna ou integração), conforme as funcionalidades descritas e aprovadas por escrito entre as partes. ' +
      'Detalhe aqui as funcionalidades incluídas antes de assinar.',
    deliverables: [
      'Solução funcionando conforme as funcionalidades combinadas',
      'Acessos necessários ao uso pela CONTRATANTE',
      'Orientação básica de uso (vídeo ou reunião curta)',
    ],
    outOfScope:
      'Não estão incluídos, salvo acordo escrito em contrário: funcionalidades não descritas neste contrato, ' +
      'custos de serviços de terceiros (hospedagem, APIs pagas, licenças), suporte/manutenção contínua após a entrega ' +
      'e treinamento de equipe além da orientação básica.',
    deadlineDays: 45,
    deadlineType: 'corridos',
    revisionsIncluded: 2,
    objectText:
      'o desenvolvimento de solução digital sob medida para a CONTRATANTE, conforme o escopo detalhado na Cláusula Segunda',
    contractorDuties: [
      'Desenvolver as funcionalidades combinadas e testar antes da entrega',
      'Corrigir, sem custo, defeitos que impeçam o uso do que foi entregue, comunicados em até 30 dias após a entrega',
    ],
    clientDuties: [
      'Descrever as regras do negócio e fornecer acessos e dados necessários',
      'Testar e aprovar as entregas nos prazos combinados',
      'Arcar com custos de serviços de terceiros necessários à solução, salvo acordo escrito',
    ],
    rightsNote:
      'Após a quitação total, a CONTRATANTE pode usar a solução desenvolvida neste projeto na sua operação. ' +
      'Bibliotecas e serviços de terceiros seguem as licenças dos respectivos donos.',
  },
]

export function templateById(id) {
  return SERVICE_TEMPLATES.find(template => template.id === id) || SERVICE_TEMPLATES[0]
}

/* ------------------------------------------------------------------ */
/* Leitura / criação                                                   */
/* ------------------------------------------------------------------ */

export function readContracts() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CONTRACTS_KEY))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function emptyParty() {
  return { name: '', document: '', address: '', email: '', phone: '' }
}

/* Aplica o modelo nos campos editáveis (escopo, entregáveis, prazo,
   revisões, título). Não mexe em cliente, valores nem status. */
export function applyTemplate(contract, templateId) {
  const template = templateById(templateId)
  return {
    ...contract,
    serviceType: template.id,
    serviceTitle: template.serviceTitle,
    scope: template.scope,
    deliverables: template.deliverables.join('\n'),
    deadlineDays: template.deadlineDays,
    deadlineType: template.deadlineType,
    revisionsIncluded: template.revisionsIncluded,
  }
}

export function newContract(seed = {}) {
  const now = new Date()
  const base = {
    id: crypto.randomUUID(),
    status: 'rascunho',
    clientId: seed.clientId || '',
    leadId: seed.leadId || '',
    client: { ...emptyParty(), ...(seed.client || {}) },
    contractor: { ...DEFAULT_CONTRACTOR, ...(seed.contractor || {}) },
    serviceType: seed.serviceType || SERVICE_TEMPLATES[0].id,
    serviceTitle: '',
    scope: '',
    deliverables: '',
    totalValue: seed.totalValue ?? null,
    downPaymentPercent: seed.downPaymentPercent ?? 50,
    installments: seed.installments ?? 1,
    paymentMethod: seed.paymentMethod || 'Pix',
    deadlineDays: null,
    deadlineType: 'corridos',
    revisionsIncluded: 2,
    lateFeePercent: 2,
    lateInterestPercent: 1,
    terminationNoticeDays: 15,
    allowPortfolio: true,
    confidentiality: true,
    confidentialityMonths: 12,
    signedCity: seed.signedCity || '',
    signedDate: seed.signedDate || todayKey(now),
    forumCity: seed.forumCity || '',
    extraClauses: '',
    receiptId: null,
    transactionId: null,
    receiptAt: null,
    transactionAt: null,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    sentAt: null,
    signedAt: null,
    cancelledAt: null,
  }
  const withTemplate = applyTemplate(base, base.serviceType)
  /* Seed pode sobrescrever o que o modelo preencheu (ex.: vindo de proposta). */
  return {
    ...withTemplate,
    ...(seed.serviceTitle ? { serviceTitle: seed.serviceTitle } : {}),
    ...(seed.scope ? { scope: seed.scope } : {}),
    ...(seed.deliverables ? { deliverables: seed.deliverables } : {}),
  }
}

/* Duplicar: cópia limpa — novo id, rascunho, sem recibo/receita
   vinculados (senão a cópia nasceria "já gerada" e travaria os botões). */
export function duplicateContract(contract) {
  const now = new Date()
  const copy = JSON.parse(JSON.stringify(contract))
  return {
    ...copy,
    id: crypto.randomUUID(),
    status: 'rascunho',
    serviceTitle: copy.serviceTitle ? `${copy.serviceTitle} (cópia)` : copy.serviceTitle,
    signedDate: todayKey(now),
    receiptId: null,
    transactionId: null,
    receiptAt: null,
    transactionAt: null,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    sentAt: null,
    signedAt: null,
    cancelledAt: null,
  }
}

/* Trocar o status carimba as datas que importam (1ª vez conta). */
export function applyContractStatus(contract, status, now = new Date()) {
  const next = { ...contract, status, updatedAt: now.toISOString() }
  if (status === 'enviado') next.sentAt = contract.sentAt || now.toISOString()
  if (status === 'assinado') {
    next.signedAt = contract.signedAt || now.toISOString()
    next.sentAt = contract.sentAt || now.toISOString()
    next.cancelledAt = null
  }
  if (status === 'cancelado') next.cancelledAt = now.toISOString()
  if (status === 'rascunho') next.cancelledAt = null
  return next
}

export function sortContracts(contracts) {
  return [...(contracts || [])].sort((a, b) =>
    String(b.updatedAt || b.createdAt || '').localeCompare(
      String(a.updatedAt || a.createdAt || ''),
    ),
  )
}

export function contractMetrics(contracts) {
  const list = contracts || []
  const signed = list.filter(contract => contract.status === 'assinado')
  const sent = list.filter(contract => contract.status === 'enviado')
  const drafts = list.filter(contract => contract.status === 'rascunho')
  return {
    signedCount: signed.length,
    signedTotal: signed.reduce((sum, c) => sum + (Number(c.totalValue) || 0), 0),
    sentCount: sent.length,
    sentTotal: sent.reduce((sum, c) => sum + (Number(c.totalValue) || 0), 0),
    draftCount: drafts.length,
  }
}

/* ------------------------------------------------------------------ */
/* Valor por extenso (pt-BR)                                           */
/* ------------------------------------------------------------------ */

const UNITS = [
  '', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove',
  'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis',
  'dezessete', 'dezoito', 'dezenove',
]
const TENS = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa']
const HUNDREDS = [
  '', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos',
  'seiscentos', 'setecentos', 'oitocentos', 'novecentos',
]
const SCALES = [
  ['', ''],
  ['mil', 'mil'],
  ['milhão', 'milhões'],
  ['bilhão', 'bilhões'],
  ['trilhão', 'trilhões'],
]

function underThousandWords(number) {
  if (number === 100) return 'cem'
  const parts = []
  const hundreds = Math.floor(number / 100)
  const rest = number % 100
  if (hundreds) parts.push(HUNDREDS[hundreds])
  if (rest >= 20) {
    parts.push(TENS[Math.floor(rest / 10)])
    if (rest % 10) parts.push(UNITS[rest % 10])
  } else if (rest > 0) {
    parts.push(UNITS[rest])
  }
  return parts.join(' e ')
}

function integerWords(number) {
  if (number === 0) return 'zero'
  /* Grupos de mil: [unidades, mil, milhões, ...] */
  const groups = []
  let remaining = number
  while (remaining > 0) {
    groups.push(remaining % 1000)
    remaining = Math.floor(remaining / 1000)
  }
  const parts = [] // { text, value } do maior pro menor
  for (let scale = groups.length - 1; scale >= 0; scale -= 1) {
    const group = groups[scale]
    if (!group) continue
    if (scale === 0) {
      parts.push({ text: underThousandWords(group), value: group })
    } else if (scale === 1 && group === 1) {
      parts.push({ text: 'mil', value: 1000 })
    } else {
      const [singular, plural] = SCALES[scale]
      parts.push({
        text: `${underThousandWords(group)} ${group === 1 ? singular : plural}`,
        value: group * 1000 ** scale,
      })
    }
  }
  /* Junção: "mil e cem", "mil cento e um", "um milhão e cem mil",
     "um milhão cento e vinte e três mil..." — o último pedaço entra
     com "e" quando é redondo ou menor que cem; senão, espaço. */
  let result = parts[0].text
  for (let index = 1; index < parts.length; index += 1) {
    const isLast = index === parts.length - 1
    const restValue = parts.slice(index).reduce((sum, part) => sum + part.value, 0)
    const separator = isLast && (restValue < 100 || restValue % 100 === 0) ? ' e ' : ' '
    result += separator + parts[index].text
  }
  return result
}

/* 1500.5 -> "mil e quinhentos reais e cinquenta centavos"
   1000000 -> "um milhão de reais" · 1 -> "um real" · 0.01 -> "um centavo" */
export function valorPorExtenso(value) {
  const number = Number(value)
  if (value === null || value === undefined || value === '' || Number.isNaN(number)) return ''
  const cents = Math.round(Math.abs(number) * 100)
  const reais = Math.floor(cents / 100)
  const centavos = cents % 100
  const parts = []
  if (reais > 0) {
    const needsDe = reais >= 1000000 && reais % 1000000 === 0
    parts.push(
      `${integerWords(reais)}${needsDe ? ' de' : ''} ${reais === 1 ? 'real' : 'reais'}`,
    )
  }
  if (centavos > 0) {
    parts.push(`${integerWords(centavos)} ${centavos === 1 ? 'centavo' : 'centavos'}`)
  }
  if (parts.length === 0) return 'zero reais'
  return `${number < 0 ? 'menos ' : ''}${parts.join(' e ')}`
}

export const moneyInWords = valorPorExtenso

/* ------------------------------------------------------------------ */
/* Pagamento: entrada + parcelas do saldo (centavos fecham exato)      */
/* ------------------------------------------------------------------ */

function roundCents(value) {
  return Math.round((Number(value) || 0) * 100) / 100
}

export function paymentBreakdown(contract) {
  const total = roundCents(contract?.totalValue)
  const percent = Math.min(100, Math.max(0, Number(contract?.downPaymentPercent) || 0))
  const downPayment = roundCents((total * percent) / 100)
  const balance = roundCents(total - downPayment)
  const count = balance > 0 ? Math.max(1, Math.floor(Number(contract?.installments) || 1)) : 0
  const installments = []
  if (count > 0) {
    const base = Math.floor((balance * 100) / count) / 100
    let allocated = 0
    for (let index = 1; index <= count; index += 1) {
      const amount =
        index === count ? roundCents(balance - allocated) : base
      allocated = roundCents(allocated + amount)
      installments.push({ number: index, amount })
    }
  }
  return {
    total,
    downPaymentPercent: percent,
    downPayment,
    balance,
    installmentCount: count,
    installmentValue: installments[0]?.amount || 0,
    lastInstallmentValue: installments[count - 1]?.amount || 0,
    installments,
  }
}

/* "50% de entrada (R$ 1.250) + saldo em 2x de R$ 625" */
export function paymentSummary(contract) {
  const { total, downPaymentPercent, downPayment, balance, installmentCount, installmentValue, lastInstallmentValue } =
    paymentBreakdown(contract)
  if (!total) return 'Valor a preencher'
  const method = contract?.paymentMethod ? ` via ${contract.paymentMethod}` : ''
  if (downPaymentPercent >= 100) return `${formatMoney(total)} integral na assinatura${method}`
  const parts = []
  if (downPayment > 0) {
    parts.push(`${downPaymentPercent}% de entrada (${formatMoney(downPayment)})`)
  }
  if (balance > 0) {
    if (installmentCount === 1) {
      parts.push(
        downPayment > 0
          ? `saldo de ${formatMoney(balance)} na entrega`
          : `${formatMoney(balance)} na entrega`,
      )
    } else {
      const differs = lastInstallmentValue !== installmentValue
      parts.push(
        `saldo em ${installmentCount}x de ${formatMoney(installmentValue)}` +
          (differs ? ` (última de ${formatMoney(lastInstallmentValue)})` : ''),
      )
    }
  }
  return `${parts.join(' + ')}${method}`
}

export function deadlineLabel(contract) {
  const days = Number(contract?.deadlineDays)
  if (!days) return 'prazo a combinar'
  if (contract.deadlineType === 'meses') {
    return days === 1 ? '1 mês de vigência' : `${days} meses de vigência`
  }
  const unit = contract.deadlineType === 'uteis' ? 'úteis' : 'corridos'
  return days === 1 ? `1 dia ${unit === 'úteis' ? 'útil' : 'corrido'}` : `${days} dias ${unit}`
}

/* ------------------------------------------------------------------ */
/* Montagem do documento                                               */
/* ------------------------------------------------------------------ */

const MISSING = '[preencher]'

function clean(text) {
  return String(text || '').trim()
}

function orMissing(text) {
  return clean(text) || MISSING
}

export function formatDateLong(dateKey) {
  if (!dateKey) return ''
  const [year, month, day] = String(dateKey).split('-').map(Number)
  if (!year || !month || !day) return ''
  return new Date(year, month - 1, day).toLocaleDateString('pt-BR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

/* "FULANO, CPF/CNPJ nº ..., com endereço em ..., e-mail ..." */
export function partyQualification(party, role) {
  const bits = [orMissing(party?.name).toUpperCase()]
  bits.push(
    clean(party?.document)
      ? `inscrito(a) no CPF/CNPJ sob o nº ${clean(party.document)}`
      : `CPF/CNPJ nº ${MISSING}`,
  )
  bits.push(clean(party?.address) ? `com endereço em ${clean(party.address)}` : `endereço ${MISSING}`)
  if (clean(party?.email)) bits.push(`e-mail ${clean(party.email)}`)
  if (clean(party?.representative)) {
    bits.push(`neste ato representado(a) por ${clean(party.representative)}`)
  }
  return `${bits.join(', ')}, doravante denominado(a) simplesmente ${role}`
}

function deliverableLines(contract) {
  return clean(contract.deliverables)
    .split('\n')
    .map(line => line.replace(/^[-•\s]+/, '').trim())
    .filter(Boolean)
}

const ORDINALS = [
  'PRIMEIRA', 'SEGUNDA', 'TERCEIRA', 'QUARTA', 'QUINTA', 'SEXTA', 'SÉTIMA',
  'OITAVA', 'NONA', 'DÉCIMA', 'DÉCIMA PRIMEIRA', 'DÉCIMA SEGUNDA',
  'DÉCIMA TERCEIRA', 'DÉCIMA QUARTA', 'DÉCIMA QUINTA',
]

/* Cláusulas numeradas a partir dos campos + textos do modelo.
   Retorna [{ number, ordinal, title, paragraphs: [string] }] —
   parágrafo começando com "• " é item de lista na prévia/PDF. */
export function buildContractClauses(contract) {
  const template = templateById(contract.serviceType)
  const pay = paymentBreakdown(contract)
  const totalWords = valorPorExtenso(pay.total)
  const method = clean(contract.paymentMethod) || 'a combinar'
  const clauses = []
  const add = (title, paragraphs) => clauses.push({ title, paragraphs: paragraphs.filter(Boolean) })

  add('Do objeto', [
    `O presente contrato tem por objeto ${template.objectText}, prestado pela CONTRATADA à CONTRATANTE nas condições abaixo.`,
    clean(contract.serviceTitle) ? `Serviço contratado: ${clean(contract.serviceTitle)}.` : '',
  ])

  add('Do escopo e dos entregáveis', [
    orMissing(contract.scope),
    ...(deliverableLines(contract).length
      ? ['Entregáveis incluídos:', ...deliverableLines(contract).map(line => `• ${line}`)]
      : []),
    template.outOfScope,
    'Qualquer item fora deste escopo só será executado mediante aprovação prévia e por escrito da CONTRATANTE, com valor e prazo combinados à parte.',
  ])

  add('Das obrigações da contratada', [
    ...template.contractorDuties.map(duty => `• ${duty};`),
    '• Executar o serviço com zelo e qualidade profissional, mantendo a CONTRATANTE informada sobre o andamento;',
    '• Comunicar com antecedência qualquer imprevisto que possa afetar prazo ou entrega.',
  ])

  add('Das obrigações da contratante', [
    ...template.clientDuties.map(duty => `• ${duty};`),
    '• Efetuar os pagamentos nas datas e condições combinadas;',
    '• Garantir que textos, imagens e materiais fornecidos podem ser usados sem violar direitos de terceiros.',
  ])

  add(
    contract.deadlineType === 'meses' ? 'Da vigência e das entregas' : 'Do prazo e da entrega',
    contract.deadlineType === 'meses'
      ? [
          `Este contrato vigora por ${deadlineLabel(contract)}, contados a partir da assinatura e do pagamento da entrada (quando houver), podendo ser renovado por acordo escrito entre as partes.`,
          'As entregas seguem o calendário combinado entre as partes. Atrasos de aprovação ou de envio de materiais pela CONTRATANTE podem deslocar as datas de publicação, sem que isso configure descumprimento pela CONTRATADA.',
        ]
      : [
          `O prazo de execução é de ${deadlineLabel(contract)}, contados a partir da assinatura, do pagamento da entrada (quando houver) e do recebimento de todos os materiais e acessos necessários.`,
          'Se a CONTRATANTE atrasar aprovações, materiais ou acessos, o prazo fica prorrogado pelo mesmo período do atraso, sem penalidade para a CONTRATADA.',
          'A entrega é considerada concluída com a disponibilização dos entregáveis da Cláusula Segunda e a comunicação à CONTRATANTE.',
        ],
  )

  const paymentParagraphs = [
    pay.total > 0
      ? `Pelos serviços, a CONTRATANTE pagará à CONTRATADA o valor total de ${formatMoney(pay.total)} (${totalWords}).`
      : `Pelos serviços, a CONTRATANTE pagará à CONTRATADA o valor total de ${MISSING}.`,
  ]
  if (pay.downPaymentPercent >= 100 && pay.total > 0) {
    paymentParagraphs.push(`O pagamento será integral, na assinatura deste contrato, via ${method}.`)
  } else {
    if (pay.downPayment > 0) {
      paymentParagraphs.push(
        `Entrada de ${pay.downPaymentPercent}% (${formatMoney(pay.downPayment)}), paga na assinatura deste contrato, via ${method}. O início do trabalho depende da confirmação da entrada.`,
      )
    }
    if (pay.balance > 0 && pay.installmentCount === 1) {
      paymentParagraphs.push(
        `O saldo de ${formatMoney(pay.balance)} será pago na entrega final, via ${method}.`,
      )
    } else if (pay.balance > 0) {
      const differs = pay.lastInstallmentValue !== pay.installmentValue
      paymentParagraphs.push(
        `O saldo de ${formatMoney(pay.balance)} será pago em ${pay.installmentCount} parcelas mensais de ${formatMoney(pay.installmentValue)}` +
          (differs ? `, sendo a última de ${formatMoney(pay.lastInstallmentValue)}` : '') +
          `, vencendo a primeira 30 dias após a assinatura, via ${method}.`,
      )
    }
  }
  paymentParagraphs.push(
    'A CONTRATADA emitirá recibo dos valores recebidos. Valores de terceiros (hospedagem, domínio, licenças, anúncios) não estão incluídos, salvo acordo escrito.',
  )
  add('Do valor e da forma de pagamento', paymentParagraphs)

  const revisions = Math.max(0, Math.floor(Number(contract.revisionsIncluded) || 0))
  add('Das revisões e alterações extras', [
    revisions > 0
      ? `Estão incluídas ${revisions} ${revisions === 1 ? 'rodada' : 'rodadas'} de revisão/ajustes sobre o que foi entregue, dentro do escopo contratado. Revisão é ajuste do que já foi produzido — mudança de direção, de escopo ou pedido novo conta como alteração extra.`
      : 'Não estão incluídas rodadas de revisão além dos ajustes de correção do que foi entregue fora do combinado.',
    'Alterações extras ou fora do escopo serão orçadas à parte e só executadas após aprovação da CONTRATANTE. Pedidos de revisão devem ser enviados de forma organizada (lista única por rodada), para o trabalho não travar.',
  ])

  const lateFee = Number(contract.lateFeePercent) || 0
  const lateInterest = Number(contract.lateInterestPercent) || 0
  add('Do atraso no pagamento', [
    `Em caso de atraso no pagamento, incidirá multa de ${lateFee}% sobre o valor em aberto, acrescida de juros de ${lateInterest}% ao mês, calculados proporcionalmente aos dias de atraso.`,
    'Com atraso superior a 10 dias, a CONTRATADA pode pausar o trabalho e as entregas até a regularização, com prorrogação dos prazos pelo período da pausa. A entrega final e a transferência de direitos de uso dependem da quitação total.',
  ])

  const noticeDays = Math.max(0, Math.floor(Number(contract.terminationNoticeDays) || 0))
  add('Da rescisão', [
    `Qualquer das partes pode rescindir este contrato mediante aviso por escrito (e-mail ou WhatsApp valem) com pelo menos ${noticeDays} dias de antecedência.`,
    'Na rescisão, a CONTRATANTE pagará proporcionalmente pelo trabalho já executado até a data do aviso, e a CONTRATADA entregará o que estiver produzido e pago até então. Valores de entrada não são devolvidos quando o trabalho já tiver começado, por cobrirem reserva de agenda e início da execução.',
    'O descumprimento grave de qualquer cláusula, não corrigido em até 10 dias após aviso escrito, também autoriza a rescisão imediata pela parte prejudicada.',
  ])

  add('Dos direitos de uso e portfólio', [
    template.rightsNote,
    'Enquanto houver valor em aberto, a CONTRATANTE não pode usar comercialmente os entregáveis ainda não quitados.',
    contract.allowPortfolio
      ? 'A CONTRATANTE autoriza a CONTRATADA a apresentar o trabalho finalizado em seu portfólio, redes sociais e apresentações comerciais, citando o nome/marca da CONTRATANTE, sem expor informações sigilosas.'
      : 'A CONTRATADA não apresentará este trabalho em portfólio nem citará a CONTRATANTE publicamente sem autorização prévia e por escrito.',
  ])

  if (contract.confidentiality) {
    const months = Math.max(1, Math.floor(Number(contract.confidentialityMonths) || 12))
    add('Da confidencialidade', [
      `As partes se comprometem a manter sigilo sobre informações confidenciais trocadas em razão deste contrato (estratégias, acessos, dados comerciais e materiais não públicos), durante a vigência e por ${months} meses após o seu término.`,
      'Não são confidenciais as informações já públicas ou que precisem ser reveladas por exigência legal. Senhas e acessos recebidos serão usados apenas para executar este contrato e devolvidos/excluídos ao final, se a CONTRATANTE pedir.',
    ])
  }

  add('Da proteção de dados (LGPD)', [
    'As partes se comprometem a tratar dados pessoais trocados neste contrato apenas para a sua execução, conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).',
    'Se a CONTRATANTE fornecer dados de clientes/terceiros para uso no projeto (ex.: listas, depoimentos, imagens), ela declara ter base legal para esse uso. Ao final do contrato, dados pessoais desnecessários serão excluídos ou devolvidos, mediante solicitação.',
  ])

  if (clean(contract.extraClauses)) {
    add('Das condições adicionais combinadas', [clean(contract.extraClauses)])
  }

  const forum = clean(contract.forumCity) || clean(contract.signedCity) || MISSING
  add('Das disposições gerais e do foro', [
    'Este contrato não cria vínculo empregatício nem sociedade entre as partes; a CONTRATADA atua como prestadora de serviços independente.',
    'Alterações neste contrato só valem por escrito (aditivo ou troca de e-mails/mensagens com concordância expressa das duas partes). A tolerância com algum descumprimento não significa renúncia de direitos.',
    'As partes reconhecem a validade da assinatura eletrônica/digital deste documento, inclusive por plataformas de assinatura ou aceite registrado por e-mail/WhatsApp acompanhado do documento assinado.',
    `Fica eleito o foro da comarca de ${forum} para resolver qualquer questão deste contrato, com renúncia a qualquer outro, por mais privilegiado que seja.`,
  ])

  return clauses.map((clause, index) => ({
    number: index + 1,
    ordinal: ORDINALS[index] || `${index + 1}ª`,
    ...clause,
  }))
}

export function contractTitle(contract) {
  return `CONTRATO DE PRESTAÇÃO DE SERVIÇOS${clean(contract.serviceTitle) ? ` — ${clean(contract.serviceTitle).toUpperCase()}` : ''}`
}

/* Texto completo e puro do contrato (copiar, arquivar, conferir). */
export function buildContractText(contract) {
  const clauses = buildContractClauses(contract)
  const city = clean(contract.signedCity) || MISSING
  const date = formatDateLong(contract.signedDate) || MISSING
  const lines = []
  lines.push(contractTitle(contract))
  lines.push('')
  lines.push('CONTRATANTE:')
  lines.push(`${partyQualification(contract.client, 'CONTRATANTE')}.`)
  lines.push('')
  lines.push('CONTRATADA:')
  lines.push(`${partyQualification(contract.contractor, 'CONTRATADA')}.`)
  lines.push('')
  lines.push(
    'As partes acima têm entre si justo e contratado o presente Contrato de Prestação de Serviços, que se regerá pelas cláusulas seguintes:',
  )
  for (const clause of clauses) {
    lines.push('')
    lines.push(`CLÁUSULA ${clause.ordinal} — ${clause.title.toUpperCase()}`)
    for (const paragraph of clause.paragraphs) lines.push(paragraph)
  }
  lines.push('')
  lines.push(
    `E, por estarem assim justas e contratadas, as partes assinam o presente contrato em ${city}, em ${date}.`,
  )
  lines.push('')
  lines.push('')
  lines.push('________________________________________')
  lines.push(`CONTRATANTE: ${orMissing(contract.client?.name)}`)
  if (clean(contract.client?.document)) lines.push(`CPF/CNPJ: ${clean(contract.client.document)}`)
  lines.push('')
  lines.push('')
  lines.push('________________________________________')
  lines.push(`CONTRATADA: ${orMissing(contract.contractor?.name)}`)
  if (clean(contract.contractor?.document)) {
    lines.push(`CPF/CNPJ: ${clean(contract.contractor.document)}`)
  }
  if (clean(contract.contractor?.representative)) {
    lines.push(`Representante: ${clean(contract.contractor.representative)}`)
  }
  return lines.join('\n').replace(/\u00a0/g, ' ')
}

/* Texto de envio pro WhatsApp (*negrito*): resumo + pedido de leitura
   e assinatura. O PDF vai em anexo na conversa. */
export function contractWhatsAppText(contract) {
  const firstName = clean(contract.client?.name).split(/\s+/)[0]
  const lines = []
  lines.push(firstName ? `Fala, ${firstName}! Tudo bem?` : 'Olá! Tudo bem?')
  lines.push('')
  lines.push(
    `Segue o contrato de *${clean(contract.serviceTitle) || 'prestação de serviços'}* pra você ler com calma (PDF em anexo).`,
  )
  lines.push('')
  lines.push(`*Valor:* ${formatMoney(contract.totalValue)}`)
  lines.push(`*Pagamento:* ${paymentSummary(contract)}`)
  lines.push(`*Prazo:* ${deadlineLabel(contract)}`)
  lines.push('')
  lines.push(
    'Confere se nome, CPF/CNPJ e endereço estão certinhos. Estando tudo ok, é só assinar (pode ser assinatura digital) e me devolver por aqui que a gente já começa.',
  )
  lines.push('Qualquer dúvida em alguma cláusula, me chama que eu explico.')
  lines.push('')
  lines.push('— MB Design e Desenvolvimento')
  return lines.join('\n').replace(/\u00a0/g, ' ')
}
