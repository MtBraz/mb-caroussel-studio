/* ------------------------------------------------------------------ */
/* Captação assistida (v22) — lógica pura, sem React.                  */
/*                                                                     */
/* O zezinho encontra e qualifica fora do Studio; o Matheus manda a    */
/* primeira mensagem com a própria voz; quem responde cai no          */
/* pipeline. Nada aqui dispara mensagem, compra lista ou busca         */
/* sozinho: o Studio organiza o pedido, recebe a fila importada e      */
/* registra a resposta com um toque dele.                              */
/*                                                                     */
/* Onde mora o estado (SEM tabela nova, SEM SQL novo):                 */
/*   management[] ganha um item { kind: 'captacao', profiles,          */
/*   kitPhrases, naoAbordar } — mesmo padrão de goal/reserve/          */
/*   settings da v20. Sincroniza e entra no backup junto com a         */
/*   coleção management, com o mesmo RLS por usuário.                  */
/*                                                                     */
/* Lead importado ganha campos novos no objeto (jsonb aceita, lead     */
/* antigo sem eles abre normal):                                       */
/*   captacao: { nota, nicho, cidade, email, siteAtual,                */
/*     elogioVerificado, brecha, roteiroAudio, textinhoPosAudio,       */
/*     perfilBusca, dataBusca, audioEnviadoEm, respondeuEm,            */
/*     tipoResposta, proximaAcao }                                     */
/* ------------------------------------------------------------------ */

import { addDaysKey, todayKey } from './leads.js'

export const CAPTACAO_KIND = 'captacao'
export const ORIGEM_CAPTACAO = 'Prospecção ativa'
export const QUANTIDADES = [6, 10, 15]
export const QUANTIDADE_PADRAO = 15

export const SEGMENTOS = [
  'Arquitetura/interiores',
  'Corretor de imóveis',
  'Clínica/consultório dono-face',
  'Escola pequena',
  'Advocacia boutique',
  'Pousadas/chácaras',
  'Outro',
]

export const REGIOES = [
  'Valparaíso de Goiás',
  'Entorno do DF',
  'Luziânia',
  'Gama',
  'Goiânia meia-alçada',
  'Brasília',
  'Outra cidade',
]

export const PORTES = [
  { id: 'solo', label: 'Solo / pequeno' },
  { id: 'equipe', label: 'Equipe pequena' },
  { id: 'medio', label: 'Médio' },
]

/* Os filtros dele — não são opcionais, são o método. O perfil pode
   desligar um por busca, mas o padrão é tudo ligado. */
export const FILTROS = [
  {
    id: 'donoAcessivel',
    label: 'Dono identificável e acessível',
    hint: 'Eliminatório. Quem decide responde a mensagem. Recepção blindada, franquia e rede ficam fora.',
  },
  {
    id: 'brechaCanal',
    label: 'Sem site próprio, ou site que não mostra a força',
    hint: 'Brecha do canal, nunca crítica à pessoa. Site bom e organizado não é prospect.',
  },
  {
    id: 'postando',
    label: 'Postando trabalho',
    hint: 'Post/story recente, dono aparecendo. Perfil dormente rebaixa ou pula; viajando não aborda.',
  },
  {
    id: 'materialReal',
    label: 'Material real suficiente',
    hint: 'Projetos, imóveis ou fotos dele pra montar prévia nota A. Nada inventado.',
  },
  {
    id: 'ticketPaga',
    label: 'Ticket que paga',
    hint: 'Equipe, endereço, avaliações, agenda aberta. Iniciante sem caixa não entra.',
  },
]

function filtrosPadrao() {
  return Object.fromEntries(FILTROS.map(filtro => [filtro.id, true]))
}

function perfilBase(patch) {
  return {
    id: crypto.randomUUID(),
    nome: '',
    segmento: SEGMENTOS[0],
    segmentoCustom: '',
    regioes: [],
    regiaoCustom: '',
    porte: 'equipe',
    quantidade: QUANTIDADE_PADRAO,
    filtros: filtrosPadrao(),
    ativo: true,
    ultimaBusca: '',
    ultimaBuscaNovos: null,
    historicoBuscas: [],
    createdAt: new Date().toISOString(),
    ...patch,
  }
}

export function perfisPadrao() {
  return [
    perfilBase({
      nome: 'Arquitetura Valparaíso',
      segmento: 'Arquitetura/interiores',
      regioes: ['Valparaíso de Goiás', 'Entorno do DF', 'Luziânia', 'Gama', 'Goiânia meia-alçada'],
    }),
    perfilBase({
      nome: 'Corretores meia-alçada',
      segmento: 'Corretor de imóveis',
      regioes: ['Valparaíso de Goiás', 'Entorno do DF'],
    }),
    perfilBase({
      nome: 'Clínicas dono-face',
      segmento: 'Clínica/consultório dono-face',
      regioes: ['Valparaíso de Goiás', 'Entorno do DF', 'Luziânia'],
      porte: 'solo',
    }),
    perfilBase({
      nome: 'Escola pequena de dono presente',
      segmento: 'Escola pequena',
      regioes: ['Valparaíso de Goiás', 'Entorno do DF'],
    }),
    perfilBase({
      nome: 'Pousadas (janeiro, com Cleude)',
      segmento: 'Pousadas/chácaras',
      regioes: [],
      porte: 'medio',
      ativo: false,
    }),
  ]
}

/* ---------- frases do kit "se responder hoje" (editáveis) ----------
   {nome} é trocado pelo primeiro nome do lead ao mostrar/copiar. */
export const TIPOS_RESPOSTA = [
  { id: 'querPrevia', label: 'Quer a prévia' },
  { id: 'pediuProposta', label: 'Pediu proposta' },
  { id: 'taCaro', label: 'Tá caro / desconto' },
  { id: 'vouPensar', label: 'Vou pensar' },
  { id: 'socio', label: 'Falar com sócio/direção' },
  { id: 'naoQuer', label: 'Não quer' },
]

export function frasesPadrao() {
  return {
    querPrevia:
      'Boa, {nome}! Te mando a prévia agora. Dá uma olhada com calma, principalmente no celular, que é onde teu cliente vai ver. Depois me fala o que achou, sem compromisso.',
    pediuProposta:
      'Fechou, {nome}. Te mando a proposta ainda hoje, com tudo fechado: o que entra, prazo e valor, sem letra miúda. Aí tu decide com calma.',
    taCaro:
      'Entendo, {nome}. O valor é fechado porque entra tudo: página com teu material real, WhatsApp direto e no ar em 7 dias úteis. Dá pra dividir em duas vezes no Pix, metade pra começar e metade na entrega. Se mesmo assim não couber agora, sem problema nenhum — a gente retoma quando fizer sentido.',
    vouPensar:
      'Tranquilo, {nome}, pensa com calma. Só te peço uma coisa: me fala o que ficou pesando na decisão, que eu te respondo direto, sem enrolação. E se a resposta for não, tá tudo certo também.',
    socio:
      'Boa, {nome}. Se ajudar, te mando um resumo curtinho pra tu mostrar pra ele, com a prévia e os valores. Aí vocês decidem juntos, sem pressão.',
    naoQuer:
      'Sem problema, {nome}, obrigado por responder. Se um dia fizer sentido ter uma página à altura do teu trabalho, é só me chamar. Sucesso aí!',
  }
}

export const PROXIMAS_ACOES = [
  'Mandar prévia',
  'Mandar proposta',
  'Conversar (combinar dia)',
  'Retomada combinada',
]

/* ---------- item de configuração na coleção management ---------- */

export function captacaoItem(management) {
  return (management || []).find(item => item.kind === CAPTACAO_KIND) || null
}

/* Estado da captação já normalizado: item salvo ou padrão da v22.
   Perfil/frase que faltar (backup antigo, edição parcial) completa
   com o padrão sem apagar o que ele já ajustou. */
export function captacaoState(management) {
  const item = captacaoItem(management)
  const profiles =
    Array.isArray(item?.profiles) && item.profiles.length > 0
      ? item.profiles.map(perfil => ({
          ...perfilBase({}),
          ...perfil,
          filtros: { ...filtrosPadrao(), ...(perfil.filtros || {}) },
          quantidade: QUANTIDADES.includes(perfil.quantidade)
            ? perfil.quantidade
            : QUANTIDADE_PADRAO,
        }))
      : perfisPadrao()
  return {
    profiles,
    kitPhrases: { ...frasesPadrao(), ...(item?.kitPhrases || {}) },
    naoAbordar: Array.isArray(item?.naoAbordar) ? item.naoAbordar : [],
  }
}

export function upsertCaptacao(management, patch) {
  const atual = captacaoState(management)
  const next = { ...atual, ...patch }
  const item = {
    id: captacaoItem(management)?.id || crypto.randomUUID(),
    kind: CAPTACAO_KIND,
    profiles: next.profiles,
    kitPhrases: next.kitPhrases,
    naoAbordar: next.naoAbordar,
    createdAt: captacaoItem(management)?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
  const rest = (management || []).filter(entry => entry.kind !== CAPTACAO_KIND)
  return [...rest, item]
}

export function novoPerfil() {
  return perfilBase({ nome: '', regioes: ['Valparaíso de Goiás'] })
}

/* ---------- pedido de busca (texto pra colar no chat) ---------- */

export function segmentoLabel(perfil) {
  return perfil.segmento === 'Outro' && perfil.segmentoCustom?.trim()
    ? perfil.segmentoCustom.trim()
    : perfil.segmento
}

export function regioesLabel(perfil) {
  const lista = [...(perfil.regioes || [])]
  if (perfil.regiaoCustom?.trim()) lista.push(perfil.regiaoCustom.trim())
  return lista.length ? lista.join(', ') : 'a definir'
}

export function pedidoBuscaTexto(perfil, naoAbordar = []) {
  const filtrosLigados = FILTROS.filter(filtro => perfil.filtros?.[filtro.id])
  const linhas = [
    `Zezinho, busca de prospecção — perfil "${perfil.nome || segmentoLabel(perfil)}"`,
    '',
    `Segmento: ${segmentoLabel(perfil)}`,
    `Região: ${regioesLabel(perfil)}`,
    `Porte: ${PORTES.find(porte => porte.id === perfil.porte)?.label || perfil.porte}`,
    `Quantidade: até ${perfil.quantidade || QUANTIDADE_PADRAO} nomes (teto, não meta — só quem passar nos filtros)`,
    '',
    'Filtros (verifica perfil a perfil, bio e link da bio):',
    ...filtrosLigados.map(filtro => `- ${filtro.label}`),
    '',
    'Elogio só verificado no feed e falável do meu jeito, sem jargão de bio.',
    'Contato só de fonte pública do próprio prospect. Nada de lista comprada.',
  ]
  if (naoAbordar.length) {
    linhas.push('', `Não abordar (já disseram não): ${naoAbordar.join(', ')}`)
  }
  linhas.push(
    '',
    'Me devolve o arquivo de importação da fila (JSON) pra eu subir no Studio,',
    'com elogio verificado, brecha, roteiro de áudio no tom da Vivi e textinho de cada um.',
    'Quem for descartado, me diz o motivo em resumo.',
  )
  return linhas.join('\n')
}

/* ---------- importação da fila ---------- */

function texto(valor) {
  return typeof valor === 'string' ? valor.trim() : valor == null ? '' : String(valor).trim()
}

function normalizarInstagram(valor) {
  const limpo = texto(valor).replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/.*$/, '')
  if (!limpo) return ''
  return limpo.startsWith('@') ? limpo : `@${limpo}`
}

function normalizarItemImportado(bruto) {
  if (!bruto || typeof bruto !== 'object') return null
  const nome = texto(bruto.nome || bruto.name)
  if (!nome) return null
  return {
    nome,
    instagram: normalizarInstagram(bruto.instagram || bruto.arroba),
    whatsapp: texto(bruto.whatsapp || bruto.telefone),
    email: texto(bruto.email),
    nicho: texto(bruto.nicho || bruto.segmento),
    cidade: texto(bruto.cidade),
    siteAtual: texto(bruto.siteAtual || bruto.site),
    nota: texto(bruto.nota).toUpperCase() === 'A' ? 'A' : texto(bruto.nota) ? 'B' : '',
    elogioVerificado: texto(bruto.elogioVerificado || bruto.elogio),
    brecha: texto(bruto.brecha),
    roteiroAudio: texto(bruto.roteiroAudio || bruto.roteiro),
    textinhoPosAudio: texto(bruto.textinhoPosAudio || bruto.textinho),
    observacao: texto(bruto.observacao || bruto.obs),
    perfilBusca: texto(bruto.perfilBusca || bruto.perfil),
    dataBusca: texto(bruto.dataBusca),
    servico: texto(bruto.servico || bruto.service),
  }
}

/* Aceita: JSON (lista, ou { leads: [...] } / { fila: [...] }) colado ou
   de arquivo; ou lista simples, uma linha por prospect:
   Nome | @instagram | cidade   (campos separados por | ou ;) */
export function parseFilaImportacao(conteudo) {
  const bruto = texto(conteudo)
  if (!bruto) return { itens: [], erro: 'Nada pra importar — cola a lista ou escolhe o arquivo da fila.' }
  if (bruto.startsWith('{') || bruto.startsWith('[')) {
    try {
      const parsed = JSON.parse(bruto)
      const lista = Array.isArray(parsed) ? parsed : parsed.leads || parsed.fila || parsed.itens
      if (!Array.isArray(lista)) {
        return { itens: [], erro: 'O JSON não tem uma lista de leads (esperado: lista, ou { "leads": [...] }).' }
      }
      const itens = lista.map(normalizarItemImportado).filter(Boolean)
      if (!itens.length) return { itens: [], erro: 'Nenhum lead válido no arquivo — cada um precisa pelo menos do nome.' }
      return { itens, erro: '' }
    } catch {
      return { itens: [], erro: 'Não consegui ler esse JSON. Confere se colou o arquivo inteiro.' }
    }
  }
  const itens = bruto
    .split(/\r?\n/)
    .map(linha => linha.trim())
    .filter(Boolean)
    .map(linha => {
      const partes = linha.split(/[|;]/).map(parte => parte.trim())
      const arroba = partes.find(parte => parte.startsWith('@')) || ''
      const resto = partes.filter(parte => parte && parte !== arroba)
      return normalizarItemImportado({
        nome: resto[0] || '',
        instagram: arroba,
        cidade: resto[1] || '',
        observacao: resto.slice(2).join(' · '),
      })
    })
    .filter(Boolean)
  if (!itens.length) return { itens: [], erro: 'Não achei nenhum nome na lista colada.' }
  return { itens, erro: '' }
}

function chaveInstagram(valor) {
  return texto(valor).toLowerCase().replace(/^@/, '')
}

function chaveWhatsapp(valor) {
  const digitos = texto(valor).replace(/\D/g, '')
  return digitos.length >= 10 ? digitos.replace(/^55/, '') : ''
}

/* Marca duplicado contra o CRM atual e contra a própria fila.
   Duplicado nasce desmarcado na prévia; ele decide caso a caso. */
export function marcarDuplicados(itens, leads, naoAbordar = []) {
  const noCrm = new Map()
  for (const lead of leads || []) {
    const insta = chaveInstagram(lead.instagram)
    const whats = chaveWhatsapp(lead.whatsapp)
    if (insta) noCrm.set(`i:${insta}`, lead)
    if (whats) noCrm.set(`w:${whats}`, lead)
  }
  const bloqueados = new Set((naoAbordar || []).map(chaveInstagram).filter(Boolean))
  const vistosNaFila = new Set()
  return itens.map(item => {
    const insta = chaveInstagram(item.instagram)
    const whats = chaveWhatsapp(item.whatsapp)
    let motivo = ''
    if (insta && bloqueados.has(insta)) {
      motivo = 'Está na lista de não abordar (já disse não)'
    } else if ((insta && noCrm.has(`i:${insta}`)) || (whats && noCrm.has(`w:${whats}`))) {
      const existente = noCrm.get(`i:${insta}`) || noCrm.get(`w:${whats}`)
      motivo = `Já está no CRM em ${existente.stage || 'Novo'}`
    } else if ((insta && vistosNaFila.has(`i:${insta}`)) || (whats && vistosNaFila.has(`w:${whats}`))) {
      motivo = 'Repetido dentro da própria fila'
    }
    if (insta) vistosNaFila.add(`i:${insta}`)
    if (whats) vistosNaFila.add(`w:${whats}`)
    return { ...item, duplicado: Boolean(motivo), duplicadoMotivo: motivo }
  })
}

/* Lead nasce certo: Novo, valor R$ 0 (funil honesto — valor só com
   proposta), origem Prospecção ativa, sem follow-up ainda: a régua
   dia 2/5 conta do áudio enviado, não do registro. */
export function leadDaImportacao(item) {
  const observacao =
    item.observacao ||
    [
      item.nicho,
      item.cidade,
      item.siteAtual && item.siteAtual.toLowerCase() !== 'nenhum'
        ? `Site atual: ${item.siteAtual}`
        : 'Sem site próprio',
      'Áudio ainda não enviado.',
    ]
      .filter(Boolean)
      .join(' · ')
  return {
    id: crypto.randomUUID(),
    name: item.nome,
    whatsapp: item.whatsapp || '',
    instagram: item.instagram || '',
    origin: ORIGEM_CAPTACAO,
    service: item.servico || 'Site / página própria',
    value: 0,
    notes: observacao,
    stage: 'Novo',
    createdAt: new Date().toISOString(),
    nextFollowUp: '',
    lastContactAt: null,
    contactCount: 0,
    closedAt: null,
    convertedClientId: null,
    captacao: {
      nota: item.nota || '',
      nicho: item.nicho || '',
      cidade: item.cidade || '',
      email: item.email || '',
      siteAtual: item.siteAtual || '',
      elogioVerificado: item.elogioVerificado || '',
      brecha: item.brecha || '',
      roteiroAudio: item.roteiroAudio || '',
      textinhoPosAudio: item.textinhoPosAudio || '',
      perfilBusca: item.perfilBusca || '',
      dataBusca: item.dataBusca || todayKey(),
      audioEnviadoEm: '',
      respondeuEm: '',
      tipoResposta: '',
      proximaAcao: '',
    },
  }
}

export function ehLeadCaptacao(lead) {
  return Boolean(lead?.captacao)
}

/* ---------- fila de hoje / respostas aguardando ---------- */

export function resumoCaptacao(leads) {
  const captacao = (leads || []).filter(ehLeadCaptacao)
  const praAbordar = captacao.filter(
    lead => lead.stage === 'Novo' && !lead.captacao.audioEnviadoEm,
  ).length
  const aguardandoResposta = captacao.filter(
    lead => lead.stage === 'Novo' && lead.captacao.audioEnviadoEm && !lead.captacao.respondeuEm,
  ).length
  const conversandoSemAcao = captacao.filter(
    lead => lead.stage === 'Conversando' && !lead.captacao.proximaAcao,
  ).length
  return { praAbordar, aguardandoResposta, conversandoSemAcao, total: captacao.length }
}

/* ---------- botões do card: áudio enviado / respondeu ---------- */

/* Um toque: registra a data e agenda a régua dia 2 (follow-up) —
   o dia 5 entra ao registrar contato de novo, como já é no CRM. */
export function marcarAudioEnviado(lead) {
  return {
    ...lead,
    contactCount: Math.max(lead.contactCount || 0, 1),
    lastContactAt: new Date().toISOString(),
    nextFollowUp: addDaysKey(2),
    captacao: {
      ...(lead.captacao || {}),
      audioEnviadoEm: todayKey(),
    },
  }
}

/* Um toque: sobe pra Conversando, cancela follow-up (não cobra quem
   já respondeu) e registra tipo + próxima ação. "Não quer" vai pra
   Perdido, sem follow-up e sem insistência. */
export function marcarRespondeu(lead, tipoResposta, proximaAcao = '') {
  const naoQuer = tipoResposta === 'naoQuer'
  return {
    ...lead,
    stage: naoQuer ? 'Perdido' : 'Conversando',
    nextFollowUp: '',
    lastContactAt: new Date().toISOString(),
    captacao: {
      ...(lead.captacao || {}),
      respondeuEm: todayKey(),
      tipoResposta,
      proximaAcao: naoQuer ? '' : proximaAcao,
    },
  }
}

export function fraseDoKit(kitPhrases, tipoResposta, lead) {
  const molde = kitPhrases?.[tipoResposta] || frasesPadrao()[tipoResposta] || ''
  const primeiroNome = texto(lead?.name).split(/\s+/)[0] || ''
  return molde.replaceAll('{nome}', primeiroNome)
}

/* Histórico da busca no perfil: data + quantos entraram. Avisa quando
   o perfil está secando em vez de reciclar nome já abordado. */
export function registrarBuscaNoPerfil(perfil, quantosEntraram) {
  const historico = [
    ...(perfil.historicoBuscas || []),
    { data: todayKey(), novos: quantosEntraram },
  ].slice(-8)
  return {
    ...perfil,
    ultimaBusca: todayKey(),
    ultimaBuscaNovos: quantosEntraram,
    historicoBuscas: historico,
  }
}

export function perfilSecando(perfil) {
  const historico = perfil?.historicoBuscas || []
  if (historico.length < 2) return false
  const ultimas = historico.slice(-2)
  return ultimas.every(busca => (busca.novos ?? 0) <= 1)
}
