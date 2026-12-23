/* ------------------------------------------------------------------ */
/* Reels da temporada "Te achou amador" (v32, 23/12/2026) — lógica    */
/* pura, sem React. Temporada Brian Espi (acesso, ritual, outlier) +   */
/* Tour MB da Mônica Poplawski (detalhe nomeado, partes, apelido,      */
/* "(FECHOU)"). Fonte da verdade: falas-reels-temporada-mb.md.         */
/*                                                                     */
/* Onde mora o estado (SEM tabela nova, SEM SQL novo):                 */
/*   management[] ganha um item { kind: 'reels-temporada', porReel,    */
/*   maiorDaSemana } — mesmo padrão de captacao/central. Sincroniza e  */
/*   entra no backup junto com a coleção management, mesmo RLS.        */
/*   porReel[id] = { status, checklist: {item: bool}, placar: {...} }  */
/* ------------------------------------------------------------------ */

export const REELS_KIND = 'reels-temporada'

export const STATUS_REEL = [
  { id: 'roteiro', label: 'Roteiro aprovado' },
  { id: 'gravado', label: 'Gravado' },
  { id: 'postado', label: 'Postado' },
]

export const CHECKLIST_POSTAR = [
  'Material da palavra-chave pronto e entregável no Direct no mesmo dia',
  'Permissão confirmada pra qualquer nome, rosto, @ ou número de terceiro',
  'Superlativo com prova na tela, ou ângulo trocado',
  'Hook lê nos 2 primeiros segundos, sem som',
  'Legenda protagonista conferida, português conferido, CTA único',
  'Capa no sistema: Matheus grande, 2–4 palavras, sem repetir o hook',
  'Frase de entrega no Direct pronta + pergunta do nicho',
  'Reel de caso: apelido aprovado, Parte 2 planejada, detalhe nomeado por frase',
  'Placar da semana anotado depois de postar (maior da semana e por quê, incluindo compartilhamento de quem não é dono)',
]

export const REGRAS_TEMPORADA = [
  {
    titulo: 'Ritual',
    texto:
      'Hook primeiro, depois: "Sou o Matheus, da MB." Nunca "fala, meu parceiro" — soou forçado pra audiência. Fechamento sempre: pergunta de escolha + palavra-chave + "Obrigado pela força, até sexta. Grande abraço." Bordão: sem cara de amador.',
  },
  {
    titulo: 'Tour MB (Mônica)',
    texto:
      'Reel de caso é tour pela prévia: andar pela tela detalhe a detalhe, nomeando cada decisão ("olha esse detalhe aqui: ..."). Espontâneo na fala, estudado antes de gravar.',
  },
  {
    titulo: 'Partes e apelido',
    texto:
      'Caso forte vira série: Parte 1 no Reel de sexta, Parte 2/3 nos cortes curtos da semana seguinte. Caso ganha apelido com permissão do dono; sem permissão, apelido genérico sem nome, rosto nem @. Cliente fechou = pauta nova "(FECHOU)".',
  },
  {
    titulo: 'CTA de vendedor',
    texto:
      'Nos Reels de caso: "faço questão de te mostrar uma prévia tua, pessoalmente" — convite, não só palavra-chave. Palavra-chave só com material pronto atrás.',
  },
  {
    titulo: 'Acesso e prova (Brian)',
    texto:
      'Acesso manda: negócio real, prévia real ou bastidor real. Superlativo só com prova na tela. Sem permissão, nunca expor prospect, cliente ou conversa privada. Outlier manda no placar: maior da semana, não a média.',
  },
  {
    titulo: 'Gravação',
    texto:
      'iPhone na vertical, rosto grande, olho na câmera, luz de frente. Uma frase = um corte; legenda protagonista com a palavra atual em lima. Gravar cada frase 2x e mandar o bruto pro zezinho editar no ritmo da fala. Capivara só na capa e no frame final.',
  },
]

export const REELS_TEMPORADA = [
  {
    id: 'reel-01',
    numero: 1,
    data: '2027-01-08',
    dataLabel: 'Sex 08/01',
    titulo: 'IA fez o rascunho. Quem assina sou eu.',
    capa: 'EU ASSINO',
    capaDetalhe: 'Matheus + tela do Studio',
    palavra: 'SINAIS',
    nicho: 'Bastidor MB',
    portao: 'Material SINAIS pronto atrás (checklist já existe) ✔',
    falas: [
      'IA fez o rascunho. Quem assina sou eu.',
      'Sou o Matheus, da MB.',
      'Isso aqui saiu da IA em minutos. Bonito, né? E igual a todo mundo.',
      'Aí eu entro: corto o genérico, boto hierarquia, boto a cara da marca.',
      'IA acelera. Quem decide se parece profissional sou eu.',
      'Teu post tem assinatura ou tem cara de IA? Comenta SINAIS que eu te mando o checklist.',
      'Obrigado pela força, até sexta. Grande abraço.',
    ],
    tela: '1 rosto grande · 3 rascunho cru na tela · 4 ajuste acontecendo · 5 versão final ocupando a tela · 6 palavra SINAIS em lima',
    legenda:
      'IA fez o rascunho. Quem assina sou eu. Bonito virou o mínimo — o que separa é assinatura. Comenta SINAIS que eu te mando o checklist dos sinais que afastam quem ia comprar.',
    stories:
      'Quinta: teaser da tela crua com enquete "isso aqui tu postaria?" · Sexta: bastidor da gravação · Sábado: enquete "assinatura ou cara de IA?"',
  },
  {
    id: 'reel-02',
    numero: 2,
    data: '2027-01-15',
    dataLabel: 'Sex 15/01',
    titulo: 'Se não lê de longe, não para o dedo.',
    capa: 'DE LONGE',
    capaDetalhe: 'Capa MB pequena no meio da tela',
    palavra: 'TUTORIAL',
    nicho: 'Bastidor MB',
    portao: 'Material TUTORIAL pronto (roteiro da capa em 1 página, produzir no lote)',
    falas: [
      'Se não lê de longe, não para o dedo.',
      'Sou o Matheus, da MB.',
      'Olha essa capa de longe. Tu sabe do que é o post? Nem eu.',
      'Capa não é enfeite. É o anúncio do post.',
      'Uma palavra dominante, contraste e respiro. Agora lê.',
      'Tua capa para o dedo ou passa batido? Comenta TUTORIAL que eu te mando o roteiro.',
      'Obrigado pela força, até sexta. Grande abraço.',
    ],
    tela: '3 capa fraca conceitual rotulada, afastando · 5 mesma capa refeita no sistema MB, palavra dominante gigante',
    legenda:
      'Se não lê de longe, não para o dedo. Capa é anúncio, não enfeite. Comenta TUTORIAL que eu te mando o roteiro da capa em 1 página.',
    stories: 'Quinta: duas capas em enquete "qual tu abriria?" · Sábado: resultado',
  },
  {
    id: 'reel-03',
    numero: 3,
    data: '2027-01-22',
    dataLabel: 'Sex 22/01',
    titulo: 'Logo bonito não é marca pronta.',
    capa: 'MARCA PRONTA?',
    capaDetalhe: 'Selo MB + capivara',
    palavra: 'LOGO',
    nicho: 'Branding',
    portao:
      'Material LOGO pronto (checklist logo × marca, produzir no lote); sem material, troca a palavra por SINAIS e ajusta a fala 6',
    falas: [
      'Logo bonito não é marca pronta.',
      'Sou o Matheus, da MB.',
      'Logo é assinatura. Marca é o que a pessoa sente antes de te chamar.',
      'Cor, fonte, foto, jeito de falar: se cada post tem uma cara, não tem marca.',
      'Isso aqui é sistema. A pessoa reconhece antes de ler teu nome.',
      'Tua marca tem dono ou cada post tem uma cara? Comenta LOGO que eu te mando o checklist.',
      'Obrigado pela força, até sexta. Grande abraço.',
    ],
    tela: '4 feed conceitual bagunçado rotulado · 5 sistema MB na tela (preto, lima, Syne, selo) ocupando tudo',
    legenda:
      'Logo bonito não é marca pronta. Marca é reconhecimento antes da leitura. Comenta LOGO que eu te mando o checklist logo × marca.',
    stories: 'Quinta: "teu feed tem dono?" com caixinha · Sexta: bastidor do sistema',
  },
  {
    id: 'reel-04',
    numero: 4,
    data: '2027-01-29',
    dataLabel: 'Sex 29/01',
    titulo: 'É assim que eu analiso um perfil.',
    capa: 'EU OLHO ASSIM',
    capaDetalhe: 'Matheus + perfil conceitual borrado',
    palavra: 'ANALISE',
    nicho: 'Diagnóstico',
    portao: 'Exemplo conceitual rotulado, sem expor cliente/prospect ✔',
    falas: [
      'Eu olho teu perfil como cliente. Não como designer.',
      'Sou o Matheus, da MB.',
      'Primeiro: em 3 segundos eu sei o que tu vende?',
      'Segundo: tua foto e tua bio passam confiança ou parecem amador?',
      'Terceiro: tem prova? Quarto: eu sei como te chamar?',
      'Se travou em algum, comenta ANALISE que eu te mostro os 3 ajustes primeiro.',
      'Obrigado pela força, até sexta. Grande abraço.',
    ],
    tela: '3–5 cada olhar com zoom no ponto certo do perfil conceitual · 6 palavra ANALISE em lima',
    legenda:
      'Eu olho teu perfil como cliente, não como designer. São 4 olhares e 3 ajustes primeiro. Comenta ANALISE e a gente conversa no Direct.',
    stories:
      'Quinta: caixinha "qual dos 4 tu acha que trava no teu perfil?" · Sexta: bastidor · Sábado: enquete dos 4 olhares',
  },
  {
    id: 'reel-05',
    numero: 5,
    data: '2027-02-05',
    dataLabel: 'Sex 05/02',
    titulo: 'Tour da prévia da arquiteta — Parte 1',
    capa: 'PARTE 1',
    capaDetalhe: 'Antes/depois da prévia; rosto dela só com permissão',
    palavra: 'PROJETO',
    nicho: 'Arquitetura',
    portao:
      'Permissão dela pra gravar/mostrar e pro apelido do caso; material PROJETO pronto (5 prompts de conteúdo pra arquiteto)',
    falas: [
      '[Reação dela / antes-depois na tela] Isso é o que muda quando para de parecer amador.',
      'Sou o Matheus, da MB. Hoje é tour: a prévia da [apelido do caso].',
      'A [nome] faz projeto lindo. O perfil dela não mostrava isso.',
      'Olha esse detalhe aqui: a primeira tela já diz o nível dela, sem falar preço.',
      'E esse aqui: projeto com nome, foto grande, nada de feed bagunçado.',
      'Foto de obra bonita não fecha projeto. Confiança fecha.',
      'Teu perfil mostra teu nível ou esconde? Comenta PROJETO que eu te mando 5 ideias de post pra arquiteto — e faço questão de te mostrar uma prévia tua, pessoalmente.',
      'Parte 2 semana que vem. Obrigado pela força, até sexta. Grande abraço.',
    ],
    planoB:
      'Sem permissão: troca a fala 1 por "Montei essa prévia pra uma arquiteta. Olha o antes e o depois.", a 2 por "Sou o Matheus, da MB. Hoje é tour por uma prévia de arquiteta." e a 3 por "Projeto lindo, perfil que não mostrava." Sem nome, sem rosto, sem @, apelido genérico.',
    partes:
      'Parte 2 = corte curto do detalhe que mais segurou comentário; se fechar, Parte 3 vira "(FECHOU)" com o desfecho autorizado.',
    tela: '1 antes/depois · 4–5 zoom em cada detalhe nomeado, um por frase · 6 frase em Syne gigante · 8 "PARTE 2" em lima',
    legenda:
      'Tour pela prévia, Parte 1. Foto de obra bonita não fecha projeto. Confiança fecha. Comenta PROJETO que eu te mando 5 ideias de post pra arquiteto.',
    stories:
      'Quinta: teaser do antes borrado · Sexta: bastidor · Sábado: enquete "teu perfil mostra ou esconde teu nível?"',
  },
  {
    id: 'reel-06',
    numero: 6,
    data: '2027-02-12',
    dataLabel: 'Sex 12/02',
    titulo: 'Tour da prévia do corretor — Parte 1',
    capa: 'DE MILHÃO?',
    capaDetalhe: 'Prévia de corretor na tela',
    palavra: 'IMOVEL',
    nicho: 'Corretor',
    portao:
      'Prévia de corretor nota A pronta; material IMOVEL pronto (checklist do perfil do corretor); nome/rosto/apelido só com permissão; preço do imóvel só com prova na tela',
    falas: [
      'O cara vende imóvel de milhão. Olha o perfil dele.',
      'Sou o Matheus, da MB. Hoje é tour: a prévia do [apelido do caso].',
      'Quem compra imóvel caro compra confiança primeiro.',
      'Olha esse detalhe aqui: o imóvel mais caro dele abrindo a página, com preço.',
      'E esse: foto grande, bairro, metragem. Sem caçar informação.',
      'Teu cliente não te achou caro. Ele te achou amador.',
      'Tu compraria dele pelo perfil antigo? Comenta IMOVEL que eu te mando o checklist — e faço questão de te mostrar uma prévia tua, pessoalmente.',
      'Parte 2 semana que vem. Obrigado pela força, até sexta. Grande abraço.',
    ],
    partes:
      'Parte 2 = tour só do imóvel-herói da prévia; se fechar, "(FECHOU)" com o desfecho autorizado.',
    tela: '1 perfil conceitual/antigo autorizado · 4–5 zoom em cada detalhe nomeado · 6 tese em Syne gigante com grifo lima · 8 "PARTE 2" em lima',
    legenda:
      'Tour pela prévia, Parte 1. Quem compra imóvel caro compra confiança primeiro. Comenta IMOVEL que eu te mando o checklist do perfil do corretor.',
    stories: 'Quinta: enquete "tu compraria desse perfil?" · Sábado: resultado',
  },
  {
    id: 'reel-07',
    numero: 7,
    data: '2027-02-19',
    dataLabel: 'Sex 19/02',
    titulo: 'Quanto custa parecer amador? Fiz a conta.',
    capa: 'FIZ A CONTA',
    capaDetalhe: 'Números grandes na tela',
    palavra: 'PRECO',
    nicho: 'Preço',
    portao:
      'Material PRECO pronto (estrutura de conversa de preço); conta com premissa declarada na tela, sem promessa de resultado',
    falas: [
      'Quanto custa parecer amador? Fiz a conta.',
      'Sou o Matheus, da MB.',
      'Um cliente que some do teu perfil por semana. Só um.',
      'No ano, são 52 conversas que nem começaram.',
      'Parecer profissional custa menos que perder cliente em silêncio.',
      'Tu sabe quanto perde por mês? Comenta PRECO que eu te mando como falar de preço sem travar.',
      'Obrigado pela força, até sexta. Grande abraço.',
    ],
    tela: '3–4 conta aparecendo número a número, premissa escrita na tela · 5 frase gigante',
    legenda:
      'Um cliente que some por semana são 52 conversas que nem começaram no ano. Comenta PRECO que eu te mando como falar de preço sem travar.',
    stories:
      'Quinta: caixinha "quantos somem do teu perfil por mês?" · Sexta: bastidor da conta',
  },
  {
    id: 'reel-08',
    numero: 8,
    data: '2027-02-26',
    dataLabel: 'Sex 26/02',
    titulo: 'Tour do maior acesso do mês — Parte 1',
    capa: 'ENTREI',
    capaDetalhe: 'Matheus + o lugar/prévia do acesso',
    palavra: '[PALAVRA]',
    nicho: 'Maior acesso',
    portao:
      'Permissão do dono pra mostrar nome/rosto/lugar/apelido; palavra-chave do nicho com material pronto; superlativo só com prova',
    falas: [
      '[Detalhe-superlativo na tela: o maior, o mais caro, o único — com prova] Olha isso aqui.',
      'Sou o Matheus, da MB. Hoje é tour: [apelido do caso].',
      'Esse é o [negócio/nicho] que eu queria mostrar faz tempo.',
      'Olha esse detalhe aqui: [decisão da prévia que muda a percepção].',
      'Não foi sorte. Foi abordagem, prévia pronta e respeito pelo tempo do dono.',
      '[Nome], obrigado por abrir a porta. Isso aqui é só o começo.',
      'Passa confiança ou parece amador? Comenta [PALAVRA] que eu te mando [material] — e faço questão de te mostrar uma prévia tua, pessoalmente.',
      'Parte 2 semana que vem. Obrigado pela força, até sexta. Grande abraço.',
    ],
    planoB:
      'Sem acesso ainda: fala 1 vira "Tô tentando entrar na maior garagem do meu nicho."; fala 3 vira "Ainda não entrei. E é exatamente isso que eu vou te mostrar: a caça."; fala 6 vira "Quem abre a porta pra quem chega com trabalho pronto, não com promessa." Sem expor quem não topou.',
    partes:
      'Parte 2 = o detalhe que o público mais comentou; desfecho autorizado vira "(FECHOU)".',
    tela: '1 detalhe-superlativo ocupando tudo · 4 zoom no detalhe nomeado · 5 bastidor da abordagem (sem conversa privada) · 8 "PARTE 2" em lima',
    legenda:
      'Tour, Parte 1. Não foi sorte: abordagem, prévia pronta e respeito pelo tempo do dono. Comenta [PALAVRA] que eu te mando [material].',
    stories: 'Quinta: teaser sem revelar · Sexta: bastidor · Sábado: enquete de escolha',
  },
  {
    id: 'reel-09',
    numero: 9,
    data: '2027-03-05',
    dataLabel: 'Sex 05/03',
    titulo: 'Tour da prévia de harmonização — Parte 1',
    capa: 'PROCEDIMENTO CARO',
    capaDetalhe: 'Prévia na tela',
    palavra: 'AGENDA',
    nicho: 'Harmonização',
    portao:
      'Prévia de harmonização/clínica dono-face; material AGENDA pronto (checklist do perfil que agenda); nome/rosto/apelido só com permissão',
    falas: [
      'Procedimento caro não se vende com perfil barato.',
      'Sou o Matheus, da MB. Hoje é tour: a prévia da [apelido do caso].',
      'A paciente decide se confia antes de perguntar o preço.',
      'Olha esse detalhe aqui: resultado natural abrindo a página, sem exagero.',
      'E esse: como agendar em um toque, sem caçar o botão.',
      'Não é vaidade. É a agenda que enche ou esvazia.',
      'Teu perfil passa esse nível? Comenta AGENDA que eu te mando o checklist — e faço questão de te mostrar uma prévia tua, pessoalmente.',
      'Parte 2 semana que vem. Obrigado pela força, até sexta. Grande abraço.',
    ],
    partes:
      'Parte 2 = o detalhe de confiança que mais gerou comentário; se fechar, "(FECHOU)" com o desfecho autorizado.',
    tela: '4–5 zoom em cada detalhe nomeado, antes/depois autorizado ou conceitual rotulado · 6 frase gigante · 8 "PARTE 2" em lima',
    legenda:
      'Tour pela prévia, Parte 1. Procedimento caro não se vende com perfil barato. Comenta AGENDA que eu te mando o checklist.',
    stories: 'Quinta: enquete "tu agendaria por esse perfil?" · Sábado: resultado',
  },
  {
    id: 'reel-10',
    numero: 10,
    data: '2027-03-12',
    dataLabel: 'Sex 12/03',
    titulo: '90 dias depois: o que mudou na MB.',
    capa: '90 DIAS',
    capaDetalhe: 'Matheus + capivara + melhor antes/depois da temporada',
    palavra: 'ANALISE',
    nicho: 'Fechamento',
    portao: 'Placar real da temporada na mão, sem inventar número; cases só os autorizados',
    falas: [
      '90 dias atrás eu comecei uma temporada. Olha o que mudou.',
      'Sou o Matheus, da MB.',
      'Foram [n] Reels, [n] prévias mostradas e [n] conversas que nasceram daqui.',
      'O maior aprendizado: acesso vale mais que produção bonita.',
      'E a tese continua a mesma: teu cliente não te achou caro. Ele te achou amador.',
      'Quer que eu olhe teu perfil assim? Comenta ANALISE e a gente conversa.',
      'Obrigado pela força. Temporada 2 vem aí. Grande abraço.',
    ],
    tela: '3 placar real número a número · 4 melhor momento da temporada · 5 tese em Syne gigante',
    legenda:
      '90 dias de temporada, placar aberto e a mesma tese: teu cliente não te achou caro, ele te achou amador. Comenta ANALISE e a gente conversa.',
    stories:
      'Quinta: retrospectiva dos Reels · Sexta: bastidor · Sábado: caixinha "o que tu quer ver na Temporada 2?"',
  },
]

export function reelsState(management) {
  const item = (management || []).find(entry => entry.kind === REELS_KIND)
  return {
    porReel: item && item.porReel && typeof item.porReel === 'object' ? item.porReel : {},
    maiorDaSemana: item && typeof item.maiorDaSemana === 'string' ? item.maiorDaSemana : '',
  }
}

export function upsertReels(management, patch) {
  const atual = reelsState(management)
  const anterior = (management || []).find(entry => entry.kind === REELS_KIND)
  const item = {
    id: anterior?.id || crypto.randomUUID(),
    createdAt: anterior?.createdAt || new Date().toISOString(),
    kind: REELS_KIND,
    porReel: patch.porReel !== undefined ? patch.porReel : atual.porReel,
    maiorDaSemana:
      patch.maiorDaSemana !== undefined ? patch.maiorDaSemana : atual.maiorDaSemana,
    updatedAt: new Date().toISOString(),
  }
  const rest = (management || []).filter(entry => entry.kind !== REELS_KIND)
  return [...rest, item]
}

export function estadoDoReel(porReel, id) {
  const salvo = (porReel || {})[id] || {}
  return {
    status: STATUS_REEL.some(s => s.id === salvo.status) ? salvo.status : 'roteiro',
    checklist:
      salvo.checklist && typeof salvo.checklist === 'object' ? salvo.checklist : {},
    placar: salvo.placar && typeof salvo.placar === 'object' ? salvo.placar : {},
  }
}
