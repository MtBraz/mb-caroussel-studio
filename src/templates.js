/* Biblioteca de templates (v13).
   Template do usuário: id, name, description, category, caption,
   clientId (cliente de origem, só sugestão ao aplicar), sourceProjectId,
   slides [mesmo formato do editor], createdAt, updatedAt.
   Templates do sistema vivem aqui no código (system: true): não vão para
   o banco, não podem ser renomeados/excluídos — só usados ou duplicados
   para "Meus templates". */

export const TEMPLATES_KEY = 'mb-carousel-templates'

export function readTemplates() {
  try {
    const parsed = JSON.parse(localStorage.getItem(TEMPLATES_KEY))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function slide(id, type, kicker, title, body, extra = {}) {
  return {
    id,
    type,
    kicker,
    title,
    body,
    layout: 'padrao',
    compareLeftLabel: 'ANTES',
    compareRightLabel: 'DEPOIS',
    compareLeftItems: '',
    compareRightItems: '',
    checklistItems: '',
    cardLabel: 'COPIA E COLA',
    cardText: '',
    cardChips: '',
    stepNumber: '',
    image: '',
    imageMode: 'none',
    imageDarken: 55,
    imageFocalY: 50,
    ...extra,
  }
}

export const SYSTEM_TEMPLATES = [
  {
    id: 'sistema-capa-conteudo-cta',
    system: true,
    name: 'Capa + conteúdo + CTA',
    description: 'A estrutura clássica: gancho, dois pontos com prova e chamada com palavra-chave.',
    category: 'Estrutura',
    caption: '',
    slides: [
      slide('sys-base-1', 'Capa', 'BRANDING + IA', 'Título que para o *scroll*', 'Uma promessa ou tensão clara em uma linha. Edite este texto.'),
      slide('sys-base-2', 'Conteúdo', '01 — O PONTO', 'Um ponto por slide', 'Desenvolva a ideia com prova real: um número que você mediu, um caso seu ou um passo utilizável.'),
      slide('sys-base-3', 'Conteúdo', '02 — A PROVA', 'Mostre, não só *afirme*', 'Um exemplo concreto vale mais que três adjetivos. Cole o antes/depois ou o número aqui.'),
      slide('sys-base-4', 'CTA', 'SALVA PRA DEPOIS', 'Comenta a *palavra-chave*', 'Diga exatamente o que a pessoa recebe no direct ao comentar.'),
    ],
  },
  {
    id: 'sistema-comparacao',
    system: true,
    name: 'Comparação ✕ / ✓',
    description: 'Erro × conserto lado a lado. Provocativo com prova: cada afirmação é demonstrada no slide.',
    category: 'Comparação',
    caption: '',
    slides: [
      slide('sys-comp-1', 'Capa', 'ERRO × CONSERTO', 'Sua marca parece *barata?*', 'O problema não é o teu preço. São três detalhes que derrubam a percepção.'),
      slide('sys-comp-2', 'Conteúdo', '01 — HIERARQUIA', 'Antes e *depois*', '', {
        layout: 'comparacao',
        compareLeftLabel: 'ANTES',
        compareRightLabel: 'DEPOIS',
        compareLeftItems: '✕ Tudo do mesmo tamanho\n✕ Três cards iguais\n✕ Zero tensão visual',
        compareRightItems: '✓ Um título dominante\n✓ Hierarquia clara\n✓ Um ponto por slide',
      }),
      slide('sys-comp-3', 'Conteúdo', '02 — SISTEMA', 'Bonito virou o *mínimo*', '', {
        layout: 'comparacao',
        compareLeftLabel: 'GENÉRICO',
        compareRightLabel: 'ASSINADO',
        compareLeftItems: '✕ Gradiente roxo e azul\n✕ Frase de molde\n✕ Imagem de plástico',
        compareRightItems: '✓ Cor da marca no destaque\n✓ Voz própria\n✓ Assinatura reconhecível',
      }),
      slide('sys-comp-4', 'CTA', 'SALVA PRA DEPOIS', 'Comenta *MARCA*', 'Te mando o checklist de 10 minutos pra auditar a sua marca no direct.'),
    ],
  },
  {
    id: 'sistema-checklist',
    system: true,
    name: 'Checklist salvável',
    description: 'Formato que a pessoa salva: teste rápido + itens marcáveis + CTA.',
    category: 'Checklist',
    caption: '',
    slides: [
      slide('sys-check-1', 'Capa', 'TESTE DE 1 MINUTO', 'Checklist *rápido*', 'Passa o olho e marca o que já está feito. O que faltar é o próximo passo.'),
      slide('sys-check-2', 'Conteúdo', 'ANTES DE POSTAR', 'Confere *antes* de publicar', '', {
        layout: 'checklist',
        checklistItems: '[ ] Gancho nos 3 primeiros segundos\n[x] Prova real no meio\n[ ] Um ponto por slide\n[ ] CTA com palavra-chave',
      }),
      slide('sys-check-3', 'Conteúdo', 'DEPOIS DE POSTAR', 'E depois que *publicou*?', '', {
        layout: 'checklist',
        checklistItems: '[ ] Responder os primeiros comentários\n[ ] Fixar o comentário com a palavra-chave\n[ ] Stories apontando pro post\n[ ] Follow-up de quem comentou',
      }),
      slide('sys-check-4', 'CTA', 'SALVA PRA DEPOIS', 'Comenta *CHECKLIST*', 'Te mando a versão completa em PDF no direct.'),
    ],
  },
  {
    id: 'sistema-passo-a-passo',
    system: true,
    name: 'Passo a passo numerado',
    description: 'Tutorial em passos com número gigante: um passo por slide, sem enrolação.',
    category: 'Tutorial',
    caption: '',
    slides: [
      slide('sys-passo-1', 'Capa', 'PASSO A PASSO', 'Do zero ao *pronto*', 'Três passos, na ordem. Salva pra fazer junto.'),
      slide('sys-passo-2', 'Conteúdo', 'PASSO A PASSO', 'Comece pelo *gancho*', 'Escreva a promessa ou a tensão antes de pensar no design.', { layout: 'passo', stepNumber: '01' }),
      slide('sys-passo-3', 'Conteúdo', 'PASSO A PASSO', 'Um ponto por *slide*', 'Cada slide desenvolve uma ideia com prova real — nada de despejar tudo de uma vez.', { layout: 'passo', stepNumber: '02' }),
      slide('sys-passo-4', 'Conteúdo', 'PASSO A PASSO', 'Feche com *CTA*', 'Palavra-chave clara e o que a pessoa recebe no direct ao comentar.', { layout: 'passo', stepNumber: '03' }),
      slide('sys-passo-5', 'CTA', 'SALVA PRA DEPOIS', 'Comenta *PASSO*', 'Te mando o roteiro completo no direct.'),
    ],
  },
  {
    id: 'sistema-card-copia-cola',
    system: true,
    name: 'Card copia e cola',
    description: 'Prompt/comando pronto no frame de seleção, com chips de tempo, saída e uso.',
    category: 'Prompt',
    caption: '',
    slides: [
      slide('sys-card-1', 'Capa', 'PROMPT PRONTO', 'Sem ideia? *Nunca mais.*', 'Um comando pronto pra copiar, colar na IA e adaptar ao seu nicho.'),
      slide('sys-card-2', 'Conteúdo', '01 — IDEIAS', '10 ideias em *1 minuto*', '', {
        layout: 'card',
        cardLabel: 'COPIA E COLA',
        cardText: 'Aja como estrategista de conteúdo e crie 10 ideias de posts para [nicho], cada uma com gancho, formato e CTA.',
        cardChips: 'TEMPO: 1 minuto\nSAÍDA: 10 ideias\nUSO: pauta da semana',
      }),
      slide('sys-card-3', 'Conteúdo', '02 — GANCHO', 'Gancho que para o *scroll*', '', {
        layout: 'card',
        cardLabel: 'COPIA E COLA',
        cardText: 'Reescreva este título de 5 formas mais provocativas, sem clickbait vazio: [título].',
        cardChips: 'TEMPO: 2 minutos\nSAÍDA: 5 ganchos\nUSO: capa do carrossel',
      }),
      slide('sys-card-4', 'CTA', 'SALVA PRA DEPOIS', 'Comenta *IDEIA*', 'Te mando a lista completa de prompts no direct.'),
    ],
  },
]

const LAYOUT_LABELS = {
  padrao: 'Padrão',
  comparacao: 'Comparação ✕/✓',
  checklist: 'Checklist',
  card: 'Card copia e cola',
  passo: 'Passo numerado',
}

export function templateLayoutLabels(template) {
  const seen = []
  for (const item of template?.slides || []) {
    const label = LAYOUT_LABELS[item.layout] || LAYOUT_LABELS.padrao
    if (!seen.includes(label)) seen.push(label)
  }
  return seen
}

/* Cópia profunda dos slides com ids novos: aplicar template nunca
   compartilha slide com o template nem com outro projeto. */
export function cloneSlides(slides) {
  return (slides || []).map(item => ({
    ...JSON.parse(JSON.stringify(item)),
    id: crypto.randomUUID(),
  }))
}

export function templateFromProject(project, name) {
  const now = new Date().toISOString()
  return {
    id: crypto.randomUUID(),
    name: (name || project?.title || 'Template sem nome').trim(),
    description: '',
    category: 'Meus templates',
    caption: project?.caption || '',
    clientId: project?.clientId || '',
    sourceProjectId: project?.id || '',
    slides: cloneSlides(project?.slides),
    createdAt: now,
    updatedAt: now,
  }
}

export function duplicateSystemTemplate(template) {
  const now = new Date().toISOString()
  return {
    id: crypto.randomUUID(),
    name: `${template.name} (minha cópia)`,
    description: template.description || '',
    category: 'Meus templates',
    caption: template.caption || '',
    clientId: '',
    sourceProjectId: '',
    slides: cloneSlides(template.slides),
    createdAt: now,
    updatedAt: now,
  }
}

export function projectFromTemplate(template, clientId, title) {
  const now = new Date().toISOString()
  return {
    id: crypto.randomUUID(),
    title: (title || template?.name || 'Novo carrossel').trim(),
    clientId: clientId || '',
    status: 'Rascunho',
    caption: template?.caption || '',
    slides: cloneSlides(template?.slides),
    createdAt: now,
    updatedAt: now,
  }
}
