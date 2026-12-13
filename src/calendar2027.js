/* ------------------------------------------------------------------ */
/* Importar calendário 2027 da MB (v12)                               */
/*                                                                    */
/* Fonte dos dados (NADA inventado aqui):                             */
/* - Janeiro + 02/02: posts-janeiro-2027.json (seed da v9, títulos,   */
/*   CTAs e notas do kit de lançamento; Reel sem horário definido).   */
/* - Fevereiro a dezembro: pauta MESES dos scripts                    */
/*   build_ano_2027.py / build_ano_dia_a_dia.py (idêntica nos dois),  */
/*   datada pela MESMA regra do calendário dia a dia: carrossel ter/  */
/*   qui 19h na ordem da pauta a partir de 04/02, pulando 09/02       */
/*   (terça de Carnaval, só stories leves), bônus da lista FILLERS    */
/*   nas ter/qui restantes de dezembro e Reel toda sexta com o tema   */
/*   da pauta do mês (na 5ª sexta repete o 1º tema, como no PDF).     */
/* Correções conferidas nessa regra: 02/02 só FEED, 04/02 CARNAVAL,   */
/* 09/02 sem carrossel, 25/03 PÁSCOA, 05/08 PAIS.                     */
/*                                                                    */
/* Cada post importado carrega importKey determinística               */
/* (cal2027:<data>:<slug do título>) dentro do próprio post: viaja    */
/* no jsonb do Supabase e no backup, sem SQL novo. Reimportar pula    */
/* quem já tem a mesma importKey; desfazer apaga só quem tem.         */
/* ------------------------------------------------------------------ */

const DATA = {
  "meses": [
    {
      "nome": "FEVEREIRO",
      "tema": "Autoridade",
      "posts": [
        [
          "Carnaval: conteúdo que vende sem virar meme",
          "CARNAVAL"
        ],
        [
          "Tutorial: identidade visual com IA em 1 tarde",
          "IDENTIDADE"
        ],
        [
          "Se eu fosse o designer de uma clínica de estética",
          "ESTÉTICA"
        ],
        [
          "5 prompts para criar logo sem parecer genérico",
          "LOGO"
        ],
        [
          "3 erros que fazem sua marca parecer barata",
          "MARCA"
        ],
        [
          "Tutorial: carrossel que vende em 30 minutos",
          "CARROSSEL"
        ],
        [
          "Como uso IA para analisar concorrente",
          "ANÁLISE"
        ],
        [
          "Seu preço está errado (e não é para baixo)",
          "PREÇO"
        ]
      ],
      "reels": [
        "Bastidor: identidade nascendo na tela",
        "“Marca barata” — 3 sinais em 30s",
        "Antes/depois de logo em 15s",
        "Minha opinião: logo com IA, sim ou não?"
      ]
    },
    {
      "nome": "MARÇO",
      "tema": "Nichos que pagam",
      "posts": [
        [
          "Tutorial: landing page com IA em 1 dia",
          "LANDING"
        ],
        [
          "Se eu fosse o designer de um salão de beleza",
          "SALÃO"
        ],
        [
          "7 comandos para sua IA virar assistente de marca",
          "COMANDOS"
        ],
        [
          "Design para mulheres que vendem: o que muda",
          "ELAS"
        ],
        [
          "Tutorial: foto de produto com IA sem estúdio",
          "FOTO"
        ],
        [
          "Páscoa: oferta bonita vende mais",
          "PÁSCOA"
        ],
        [
          "Como cobrar por identidade visual sem medo",
          "COBRAR"
        ],
        [
          "5 prompts de legenda que vendem todo dia",
          "LEGENDA"
        ]
      ],
      "reels": [
        "Landing page em 1 dia: timelapse",
        "Quanto cobrar? Minha conta real",
        "Foto de produto com IA: teste ao vivo",
        "3 nichos que mais pagam por design"
      ]
    },
    {
      "nome": "ABRIL",
      "tema": "Vendas",
      "posts": [
        [
          "Tutorial: site que vende com IA + design",
          "SITE"
        ],
        [
          "Se eu fosse o designer de uma loja de roupas",
          "LOJA"
        ],
        [
          "Como monto proposta comercial com IA",
          "PROPOSTA"
        ],
        [
          "3 sinais de que seu site espanta cliente",
          "SINAL"
        ],
        [
          "Tutorial: anúncio criativo com IA em 15 min",
          "ANÚNCIO"
        ],
        [
          "Se eu fosse o designer de um restaurante",
          "RESTAURANTE"
        ],
        [
          "5 prompts para prospectar no WhatsApp",
          "WHATSAPP"
        ],
        [
          "Identidade visual não é logo: é sistema",
          "SISTEMA"
        ]
      ],
      "reels": [
        "Seu site espanta cliente? Teste rápido",
        "Proposta que fecha: bastidor",
        "Anúncio em 15 min: tela gravada",
        "Logo x identidade em 30 segundos"
      ]
    },
    {
      "nome": "MAIO",
      "tema": "Varejo e emoção",
      "posts": [
        [
          "Tutorial: campanha Dia das Mães com IA",
          "MÃES"
        ],
        [
          "Se eu fosse o designer de uma floricultura",
          "FLORES"
        ],
        [
          "Como crio embalagem que vende na prateleira",
          "EMBALAGEM"
        ],
        [
          "Sua marca emociona ou só informa?",
          "EMOÇÃO"
        ],
        [
          "Tutorial: Reels com IA sem aparecer",
          "REELS"
        ],
        [
          "3 tipos de cliente que você deve recusar",
          "RECUSAR"
        ],
        [
          "5 prompts para o calendário do mês",
          "CALENDÁRIO"
        ],
        [
          "Se eu fosse o designer de uma papelaria",
          "PAPELARIA"
        ]
      ],
      "reels": [
        "Campanha de Mães: processo",
        "Cliente que eu recuso e por quê",
        "Reels sem aparecer: como faço",
        "Embalagem que vende: exemplos"
      ]
    },
    {
      "nome": "JUNHO",
      "tema": "Meio do ano",
      "posts": [
        [
          "Tutorial: rebranding com IA sem perder cliente",
          "REBRAND"
        ],
        [
          "Festa junina sem cafonice: design sazonal",
          "JUNINA"
        ],
        [
          "Como audito um perfil em 20 min com IA",
          "AUDITORIA"
        ],
        [
          "Metade do ano: sua marca evoluiu ou repetiu?",
          "METADE"
        ],
        [
          "Tutorial: apresentação comercial que fecha",
          "FECHA"
        ],
        [
          "Se eu fosse o designer de uma academia",
          "ACADEMIA"
        ],
        [
          "5 prompts para responder cliente difícil",
          "RESPOSTA"
        ],
        [
          "Tendências do 2º semestre: o que vem aí",
          "SEMESTRE"
        ]
      ],
      "reels": [
        "Auditoria de perfil ao vivo (voluntário)",
        "Rebranding: antes/depois",
        "Cliente difícil: resposta modelo",
        "Meio do ano: meu balanço honesto"
      ]
    },
    {
      "nome": "JULHO",
      "tema": "Bastidor e leveza",
      "posts": [
        [
          "Tutorial: bastidor editado com IA em 10 min",
          "BASTIDOR"
        ],
        [
          "O que aprendi em 6 meses postando",
          "6MESES"
        ],
        [
          "Como organizo meu estúdio com IA",
          "ESTÚDIO"
        ],
        [
          "Se eu fosse o designer de uma pousada",
          "POUSADA"
        ],
        [
          "5 prompts para ideias quando travar",
          "TRAVOU"
        ],
        [
          "Férias do cliente, não da marca",
          "FÉRIAS"
        ],
        [
          "Tutorial: stories que vendem sem cansar",
          "STORIES"
        ],
        [
          "Meu processo completo, do briefing à entrega",
          "PROCESSO"
        ]
      ],
      "reels": [
        "Um dia no estúdio em 30s",
        "6 meses de conteúdo: números",
        "Travou? Meu ritual de ideias",
        "Processo completo em 1 minuto"
      ]
    },
    {
      "nome": "AGOSTO",
      "tema": "B2B e contratos",
      "posts": [
        [
          "Tutorial: proposta B2B com IA que fecha",
          "B2B"
        ],
        [
          "Se eu fosse o designer de uma contabilidade",
          "CONTÁBIL"
        ],
        [
          "Como uso IA para precificar projeto",
          "VALOR"
        ],
        [
          "Dia dos Pais: campanha sem clichê",
          "PAIS"
        ],
        [
          "Tutorial: portfólio que vende sozinho",
          "PORTFÓLIO"
        ],
        [
          "3 erros de marca B2B que custam contrato",
          "CONTRATO"
        ],
        [
          "5 prompts para reunião de briefing",
          "BRIEFING"
        ],
        [
          "Se eu fosse o designer de uma imobiliária",
          "IMÓVEL"
        ]
      ],
      "reels": [
        "Precificação: minha planilha real",
        "Portfólio que vende: tour rápido",
        "Erro B2B que custa contrato",
        "Briefing perfeito em 5 perguntas"
      ]
    },
    {
      "nome": "SETEMBRO",
      "tema": "Rebranding",
      "posts": [
        [
          "Tutorial: nova identidade em 7 dias",
          "7DIAS"
        ],
        [
          "Primavera: cor que vende sem gritar",
          "COR"
        ],
        [
          "Como testo capa antes de postar com IA",
          "TESTE"
        ],
        [
          "Sua marca está pronta para o fim do ano?",
          "PREPARO"
        ],
        [
          "Tutorial: e-book isca com IA em 1 tarde",
          "EBOOK"
        ],
        [
          "Se eu fosse o designer de uma escola",
          "ESCOLA"
        ],
        [
          "5 prompts para depoimento virar post",
          "PROVA"
        ],
        [
          "Rebranding: quando trocar e quando não",
          "TROCA"
        ]
      ],
      "reels": [
        "Identidade em 7 dias: dia 1",
        "Teste de capa: qual você clicaria?",
        "Depoimento virando post",
        "Trocar a marca? Minha regra"
      ]
    },
    {
      "nome": "OUTUBRO",
      "tema": "Oferta e ousadia",
      "posts": [
        [
          "Tutorial: campanha Dia das Crianças com IA",
          "CRIANÇAS"
        ],
        [
          "Se eu fosse o designer de uma loja infantil",
          "INFANTIL"
        ],
        [
          "Como preparo a Black Friday com 30 dias",
          "BF"
        ],
        [
          "Halloween visual: ousadia com identidade",
          "OUSADIA"
        ],
        [
          "Tutorial: página de oferta que converte",
          "OFERTA"
        ],
        [
          "3 gatilhos visuais que vendem sem mentir",
          "GATILHO"
        ],
        [
          "5 prompts para copy de oferta",
          "COPY"
        ],
        [
          "Se eu fosse o designer de uma pet shop",
          "PET"
        ]
      ],
      "reels": [
        "Black Friday: meu plano de 30 dias",
        "Página de oferta: anatomia",
        "Gatilho visual na prática",
        "Pet shop: identidade fofa sem ser infantil"
      ]
    },
    {
      "nome": "NOVEMBRO",
      "tema": "Black Friday",
      "posts": [
        [
          "Tutorial: criativo de Black Friday com IA",
          "BLACK"
        ],
        [
          "Desconto sem destruir a marca",
          "DESCONTO"
        ],
        [
          "Como monto funil de oferta em 1 semana",
          "FUNIL"
        ],
        [
          "Se eu fosse o designer de um e-commerce",
          "ONLINE"
        ],
        [
          "Tutorial: remarketing visual que recupera venda",
          "VOLTA"
        ],
        [
          "Urgência honesta: design que acelera decisão",
          "URGÊNCIA"
        ],
        [
          "5 prompts para pós-venda que fideliza",
          "FIDELIZA"
        ],
        [
          "O que aprendi vendendo na Black Friday",
          "APRENDI"
        ]
      ],
      "reels": [
        "Criativo de BF em 15 min",
        "Desconto sem matar a marca",
        "Funil em 1 semana: mapa",
        "Balanço da Black Friday"
      ]
    },
    {
      "nome": "DEZEMBRO",
      "tema": "Retrospectiva e 2028",
      "posts": [
        [
          "Tutorial: retrospectiva visual do ano com IA",
          "RETRO"
        ],
        [
          "Tendências de design para 2028",
          "2028"
        ],
        [
          "Como planejo 2028 com IA em 1 tarde",
          "PLANO"
        ],
        [
          "Se eu fosse o designer de uma marca em 2028",
          "AMANHÃ"
        ],
        [
          "5 prompts para metas que saem do papel",
          "METAS"
        ],
        [
          "Natal sem genérico: campanha com assinatura",
          "NATAL"
        ],
        [
          "Tutorial: mídia kit para fechar 2028",
          "KIT"
        ],
        [
          "2027 em números: o que o conteúdo fez por mim",
          "NÚMEROS"
        ]
      ],
      "reels": [
        "Retrospectiva do ano em 30s",
        "Tendências 2028: minha aposta",
        "Planejando 2028 ao vivo",
        "Obrigado: bastidor do ano"
      ]
    }
  ],
  "fillers": [
    [
      "Bônus: bastidor de projeto real (antes/depois)",
      "BASTIDOR"
    ],
    [
      "Bônus: opinião forte sobre design + IA",
      "OPINIÃO"
    ],
    [
      "Bônus: prova social — resultado de cliente",
      "PROVA"
    ],
    [
      "Bônus: erro comum do nicho + conserto",
      "ERRO"
    ],
    [
      "Bônus: bastidor do estúdio com IA",
      "ESTÚDIO"
    ],
    [
      "Bônus: pergunta da caixinha virando post",
      "DÚVIDA"
    ],
    [
      "Bônus: antes/depois de identidade",
      "ANTES"
    ],
    [
      "Bônus: o que aprendi essa semana",
      "APRENDI"
    ]
  ],
  "jan": [
    {
      "date": "2027-01-04",
      "time": "19:00",
      "format": "carrossel",
      "title": "IA fez 80%. O design é o resto.",
      "cta_keyword": "SINAIS",
      "notes": "Manifesto de abertura. Slides v5-nivel em workspace/your_files/carrossel-sinais-ia/; legenda e comentário fixado no kit de lançamento; material do direct: checklist 6 Sinais (PDF). Slides e legenda já salvos no celular."
    },
    {
      "date": "2027-01-07",
      "time": "19:00",
      "format": "carrossel",
      "title": "IA trabalhando 24h no estúdio",
      "cta_keyword": "ZEZINHO",
      "notes": "História real. Material do direct: prompts das 24h (PDF)."
    },
    {
      "date": "2027-01-08",
      "time": null,
      "format": "reel",
      "title": "3 sinais de post no piloto automático",
      "cta_keyword": null,
      "notes": "Reel curto (30s), câmera direto. Horário não definido no plano."
    },
    {
      "date": "2027-01-12",
      "time": "19:00",
      "format": "carrossel",
      "title": "5 prompts de IA para nunca mais ficar sem ideia de post",
      "cta_keyword": "IDEIA",
      "notes": "Slides v2-nivel em workspace/your_files/carrossel-ia-prompts/; legenda no kit de lançamento; material do direct: guia 5 Prompts (PDF)."
    },
    {
      "date": "2027-01-14",
      "time": "19:00",
      "format": "carrossel",
      "title": "Tutorial: capa profissional com IA em 20 min",
      "cta_keyword": "TUTORIAL",
      "notes": "Tutorial de processo. Material do direct: guia do tutorial (PDF)."
    },
    {
      "date": "2027-01-15",
      "time": null,
      "format": "reel",
      "title": "Bastidor de tela: gerando o elemento 3D da capa",
      "cta_keyword": null,
      "notes": "Reel curto (30s). Horário não definido no plano."
    },
    {
      "date": "2027-01-19",
      "time": "19:00",
      "format": "carrossel",
      "title": "Se eu fosse o designer de uma advocacia",
      "cta_keyword": "ADVOCACIA",
      "notes": "Nicho com poder de compra. Material do direct: plano Advocacia 30 dias (PDF)."
    },
    {
      "date": "2027-01-21",
      "time": "19:00",
      "format": "carrossel",
      "title": "Tendências de design 2027",
      "cta_keyword": "FUTURO",
      "notes": "Curadoria + opinião. Material do direct: mapa Tendências 2027 (PDF)."
    },
    {
      "date": "2027-01-22",
      "time": null,
      "format": "reel",
      "title": "Textura e grão: antes/depois em 15 segundos",
      "cta_keyword": null,
      "notes": "Reel curto (30s). Horário não definido no plano."
    },
    {
      "date": "2027-01-26",
      "time": "19:00",
      "format": "carrossel",
      "title": "Como eu crio minhas capas com IA",
      "cta_keyword": "CAPA",
      "notes": "Bastidor de processo. Material do direct: processo de capas (PDF)."
    },
    {
      "date": "2027-01-28",
      "time": "19:00",
      "format": "carrossel",
      "title": "Prospectar clientes com IA sem parecer robô",
      "cta_keyword": "CLIENTE",
      "notes": "Gera conversa qualificada. Material do direct: script de prospecção (PDF)."
    },
    {
      "date": "2027-01-29",
      "time": null,
      "format": "reel",
      "title": "O que a IA fez por mim essa semana",
      "cta_keyword": null,
      "notes": "Reel recap (30s). Horário não definido no plano."
    },
    {
      "date": "2027-02-02",
      "time": "19:00",
      "format": "carrossel",
      "title": "Seu feed faz sentido junto?",
      "cta_keyword": "FEED",
      "notes": "Fecha o mês vendendo alinhamento. Material do direct: guia Feed Alinhado (PDF)."
    }
  ]
}

export const IMPORT_KEY_PREFIX = 'cal2027:'

function slug(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function importKeyFor(date, title) {
  return `${IMPORT_KEY_PREFIX}${date}:${slug(title)}`
}

function toKey(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/* Lista completa do calendário 2027, ordenada por data:
   { date, time, format, title, cta, notes, status, importKey }.
   Status Ideia para tudo, exceto o Sinais de 04/01/2027 (Pronto:
   slides e legenda já produzidos). */
export function calendar2027Entries() {
  const entries = []

  for (const post of DATA.jan) {
    entries.push({
      date: post.date,
      time: post.time || '',
      format: post.format === 'reel' ? 'Reel' : 'Carrossel',
      title: post.title,
      cta: post.cta_keyword || '',
      notes: post.notes || '',
      status: post.date === '2027-01-04' ? 'Pronto' : 'Ideia',
    })
  }

  // Fila de carrosséis fev–dez na ordem da pauta + bônus no fim.
  const queue = []
  for (const month of DATA.meses) {
    for (const [title, cta] of month.posts) queue.push({ title, cta, tema: month.tema })
  }
  // Ter/qui de 2027 depois de 02/02, sem 09/02 (Carnaval: stories leves).
  const tueThu = []
  for (let day = new Date(2027, 1, 3); day.getFullYear() === 2027; day.setDate(day.getDate() + 1)) {
    const weekday = day.getDay()
    if ((weekday === 2 || weekday === 4) && toKey(day) !== '2027-02-09') {
      tueThu.push(new Date(day))
    }
  }
  tueThu.forEach((day, index) => {
    const item =
      index < queue.length
        ? queue[index]
        : (() => {
            const [title, cta] = DATA.fillers[(index - queue.length) % DATA.fillers.length]
            return { title, cta, tema: 'Retrospectiva e 2028' }
          })()
    entries.push({
      date: toKey(day),
      time: '19:00',
      format: 'Carrossel',
      title: item.title,
      cta: item.cta,
      notes: `CTA ${item.cta} → PDF no direct · Tema do mês: ${item.tema}`,
      status: 'Ideia',
    })
  })

  // Reel toda sexta de fev a dez, tema da pauta do mês pela semana.
  DATA.meses.forEach((month, monthIndex) => {
    const monthNumber = monthIndex + 2
    for (let day = 1; day <= 31; day += 1) {
      const date = new Date(2027, monthNumber - 1, day)
      if (date.getMonth() !== monthNumber - 1 || date.getDay() !== 5) continue
      const weekIndex = Math.floor((day - 1) / 7)
      entries.push({
        date: toKey(date),
        time: '',
        format: 'Reel',
        title: month.reels[weekIndex % month.reels.length],
        cta: '',
        notes: `Reel de sexta (30s), sem horário definido no plano · Tema do mês: ${month.tema}`,
        status: 'Ideia',
      })
    }
  })

  return entries
    .map(entry => ({ ...entry, importKey: importKeyFor(entry.date, entry.title) }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title))
}

function normalize(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/^@/, '')
}

/* Cliente MB no cadastro: casa por nome (MB / MB Design...) ou pelo
   Instagram @mb.desenvolvimento. Sem match, importa sem cliente. */
export function findMbClient(clients) {
  return (
    (clients || []).find(client => {
      const name = normalize(client.name)
      const instagram = normalize(client.instagram)
      return (
        name === 'mb' ||
        name.startsWith('mb design') ||
        name.startsWith('mb desenvolvimento') ||
        instagram === 'mb.desenvolvimento'
      )
    }) || null
  )
}

export function countImported2027(posts) {
  return (posts || []).filter(post =>
    String(post.importKey || '').startsWith(IMPORT_KEY_PREFIX),
  ).length
}

/* Prévia da importação contra os posts atuais. */
export function previewCalendar2027(posts, clients) {
  const entries = calendar2027Entries()
  const existingKeys = new Set(
    (posts || []).map(post => post.importKey).filter(Boolean),
  )
  const fresh = entries.filter(entry => !existingKeys.has(entry.importKey))
  return {
    entries,
    total: entries.length,
    carrosseis: entries.filter(entry => entry.format === 'Carrossel').length,
    reels: entries.filter(entry => entry.format === 'Reel').length,
    existing: entries.length - fresh.length,
    fresh: fresh.length,
    freshEntries: fresh,
    importedNow: countImported2027(posts),
    start: entries[0]?.date || '',
    end: entries[entries.length - 1]?.date || '',
    client: findMbClient(clients),
  }
}

/* Posts novos (só os que faltam) prontos para somar à coleção. */
export function buildCalendar2027Posts(posts, clients, now = new Date().toISOString()) {
  const preview = previewCalendar2027(posts, clients)
  const clientId = preview.client?.id || ''
  return preview.freshEntries.map(entry => ({
    id: crypto.randomUUID(),
    title: entry.title,
    clientId,
    date: entry.date,
    time: entry.time,
    format: entry.format,
    status: entry.status,
    cta: entry.cta,
    notes: entry.notes,
    checklist: [],
    cover: null,
    projectId: '',
    importKey: entry.importKey,
    createdAt: now,
    updatedAt: now,
  }))
}

/* Desfazer: remove só o lote importado, preserva o manual. */
export function removeCalendar2027Posts(posts) {
  return (posts || []).filter(
    post => !String(post.importKey || '').startsWith(IMPORT_KEY_PREFIX),
  )
}
