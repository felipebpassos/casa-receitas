// Prompt e formato da resposta da IA.

/** Mesmas unidades de src/lib/shopping.ts (UNITS). Mantenha as duas listas iguais. */
export const UNITS = [
  'g',
  'kg',
  'ml',
  'l',
  'unidade',
  'colher (sopa)',
  'colher (chá)',
  'xícara',
  'pacote',
  'lata',
  'caixa',
  'dente',
  'maço',
  'pitada',
  'a gosto',
];

export type Kind = 'RECIPE' | 'PREP';
/** O que o app pede: um tipo definido ou "AUTO" (a IA decide se é receita ou preparo e devolve em `kind`). */
export type RequestKind = Kind | 'AUTO';
export type Mode = 'social' | 'idea' | 'suggest';

/**
 * Como a IA decide o tipo, quando o app pede "AUTO". Molhos, pastas, caldos, massas base e temperos
 * são sempre Preparo. Arroz branco também, por ser base de outros pratos (ex.: arroz à piemontese);
 * os demais acompanhamentos (purê, farofa...) são Receita.
 */
const KIND_RULE = [
  'TIPO (campo kind): decida pelo que foi pedido.',
  '- PREP: um preparo base, feito para usar dentro de outras receitas. É SEMPRE PREP, mesmo que também dê para comer sozinho:',
  '  molhos (inclusive pesto e molho branco), pastas (inclusive homus), caldos, massas base (ex.: massa de pizza, massa de torta) e temperos caseiros.',
  '  Arroz branco também é PREP: vira base de outros pratos (ex.: arroz à piemontese).',
  '- RECIPE: um prato para comer (ex.: lasanha, risoto, frango assado, bolo, salada), inclusive acompanhamentos como purê, farofa e legumes assados.',
  '- Fora desses casos, na dúvida, use RECIPE.',
];

/** Descrição do campo kind no esquema da resposta (receita e ideias). */
const KIND_FIELD = 'RECIPE: prato para comer, inclusive acompanhamentos. PREP: preparo base usado dentro de outras receitas (sempre: molhos, pastas, caldos, massas base, temperos, arroz branco).';

/** Limite de tempo total: até 30 min ou até 1 h. "Sem pressa" (sem limite): null. */
export type Time = 'quick' | 'hour';
/** Dificuldade, independente do tempo. O app manda sempre; null só vem de apps antigos ("Padrão"). */
export type Difficulty = 'beginner' | 'easy' | 'medium' | 'advanced' | 'chef';
/** Orçamento dos ingredientes em 5 níveis. O app manda sempre; null só vem de apps antigos (sem a escala). */
export type Budget = 'very_low' | 'low' | 'normal' | 'high' | 'very_high';
export type Diet = 'vegetarian' | 'vegan' | 'gluten_free' | 'lactose_free';
/** Preferências práticas (não repetem tempo, dificuldade nem orçamento). */
export type Extra = 'no_oven' | 'air_fryer' | 'no_fry' | 'high_fiber' | 'high_protein' | 'low_carb';
export const TIMES: Time[] = ['quick', 'hour'];
export const DIFFICULTIES: Difficulty[] = ['beginner', 'easy', 'medium', 'advanced', 'chef'];
export const BUDGETS: Budget[] = ['very_low', 'low', 'normal', 'high', 'very_high'];
export const DIETS: Diet[] = ['vegetarian', 'vegan', 'gluten_free', 'lactose_free'];
export const EXTRAS: Extra[] = ['no_oven', 'air_fryer', 'no_fry', 'high_fiber', 'high_protein', 'low_carb'];

/** Respostas das perguntas guiadas do "Com IA". */
export type IdeaOptions = {
  /**
   * Caminho do wizard. "dish" (Tenho em mente): o prato já está definido e os ingredientes
   * escolhidos entram nele. "suggest" (Quero ideias): tudo se baseia no que a pessoa tem.
   */
  goal: 'dish' | 'suggest';
  dish: string;
  pantry: string[];
  pantryOnly: boolean;
  /**
   * "Usar o que tenho": `pantry` e `preps` são a despensa da pessoa (o que tem), não o que ela escolheu usar.
   * No "dish", a IA aproveita o que combinar com o prato, sem obrigação de usar tudo.
   */
  home: boolean;
  /** Nomes de preparos já salvos pela pessoa (só em receitas). */
  preps: string[];
  /** Detalhes do prato ("dish") ou o que a pessoa procura ("suggest"), em texto livre. */
  notes: string;
  time: Time | null;
  difficulty: Difficulty | null;
  budget: Budget | null;
  diets: Diet[];
  extras: Extra[];
  /** Estado onde a pessoa está (UF), pela localização do celular. Null: sem permissão (e apps antigos). */
  uf: string | null;
};

/** Estados (UF) → nome e região. Mesma lista do app (src/lib/uf.ts). */
const UF_INFO: Record<string, [name: string, region: string]> = {
  AC: ['Acre', 'Norte'], AP: ['Amapá', 'Norte'], AM: ['Amazonas', 'Norte'], PA: ['Pará', 'Norte'],
  RO: ['Rondônia', 'Norte'], RR: ['Roraima', 'Norte'], TO: ['Tocantins', 'Norte'],
  AL: ['Alagoas', 'Nordeste'], BA: ['Bahia', 'Nordeste'], CE: ['Ceará', 'Nordeste'], MA: ['Maranhão', 'Nordeste'],
  PB: ['Paraíba', 'Nordeste'], PE: ['Pernambuco', 'Nordeste'], PI: ['Piauí', 'Nordeste'],
  RN: ['Rio Grande do Norte', 'Nordeste'], SE: ['Sergipe', 'Nordeste'],
  DF: ['Distrito Federal', 'Centro-Oeste'], GO: ['Goiás', 'Centro-Oeste'], MT: ['Mato Grosso', 'Centro-Oeste'],
  MS: ['Mato Grosso do Sul', 'Centro-Oeste'],
  ES: ['Espírito Santo', 'Sudeste'], MG: ['Minas Gerais', 'Sudeste'], RJ: ['Rio de Janeiro', 'Sudeste'], SP: ['São Paulo', 'Sudeste'],
  PR: ['Paraná', 'Sul'], RS: ['Rio Grande do Sul', 'Sul'], SC: ['Santa Catarina', 'Sul'],
};

/**
 * Onde a pessoa está: a versão regional de pratos que mudam de região para região e, só quando
 * valer a pena, um ingrediente mais fácil de achar lá. Sem forçar: na dúvida, nada muda.
 * Só nos pedidos guiados; receita colada ou de post continua fiel ao texto.
 */
function regionLines(idea: IdeaOptions): string[] {
  const info = idea.uf ? UF_INFO[idea.uf] : undefined;
  if (!info) return [];
  const [name, region] = info;
  return [
    `ONDE A PESSOA ESTÁ: ${name} (região ${region}). Use isso só nos dois casos abaixo; fora deles, ignore.`,
    '- VERSÃO REGIONAL: pratos que mudam de região para região (ex.: moqueca capixaba ou baiana; cuscuz nordestino, de flocão no vapor, ou paulista) saem na versão de onde a pessoa está, com a versão clara no nome (ex.: no Espírito Santo, "Moqueca capixaba"; na Bahia, "Moqueca baiana").',
    '  Se a pessoa disser qual versão quer (ex.: "moqueca baiana", "cuscuz paulista"), faça a que ela pediu, esteja onde estiver.',
    '- INGREDIENTE MAIS FÁCIL DE ACHAR: é exceção. Só troque um ingrediente quando ele for realmente difícil de achar nessa região E houver um substituto comum lá que funcione tão bem quanto no prato (ex.: no Nordeste, castanha-de-caju no lugar de pinoli no pesto).',
    '  Na dúvida, mantenha o original. Nunca troque o que define o prato nem o que se acha em qualquer mercado do Brasil.',
    '  Ao trocar, cite o original no modo de preparo como alternativa (ex.: "ou pinoli, se encontrar").',
  ];
}

const DIET_LABEL: Record<Diet, string> = {
  vegetarian: 'vegetariana (sem carnes nem peixes)',
  vegan: 'vegana (nada de origem animal: sem carne, peixe, ovo, leite, manteiga, queijo, mel)',
  gluten_free: 'sem glúten (sem trigo, centeio, cevada; aveia só se for sem glúten)',
  lactose_free: 'sem lactose (sem leite e derivados comuns)',
};

const EXTRA_LABEL: Record<Extra, string> = {
  no_oven: 'sem forno (nada assado no forno)',
  air_fryer: 'na airfryer (use a airfryer como forma principal de cozimento, com tempo e temperatura)',
  no_fry: 'sem fritura (nada frito por imersão nem empanado frito; prefira assar, grelhar, refogar ou cozinhar)',
  high_fiber: 'rico em fibras (inclua bem verduras, legumes, leguminosas, grãos integrais ou sementes)',
  high_protein: 'rico em proteínas (uma boa porção de proteína por refeição: carnes, ovos, laticínios, leguminosas ou tofu, conforme as restrições)',
  low_carb: 'low carb (pouco carboidrato: sem arroz, massas, pães, batata, açúcar e farinhas; use legumes no lugar quando fizer sentido)',
};

const TIME_RULE: Record<Time, string> = {
  quick: 'TEMPO: pronto em até 30 minutos no total (preparo + cozimento).',
  hour: 'TEMPO: pronto em até 1 hora no total (preparo + cozimento).',
};

const DIFFICULTY_RULE: Record<Difficulty, string> = {
  beginner: [
    'DIFICULDADE: iniciante, para quem nunca cozinhou: poucos ingredientes, só técnicas básicas (picar, misturar, cozinhar em água, refogar, assar) e no máximo 4 passos curtos.',
    'Diga como reconhecer o ponto de cada coisa (ex.: "até a cebola ficar transparente").',
  ].join(' '),
  easy: 'DIFICULDADE: fácil, para quem cozinha pouco: técnicas simples, passos curtos e no máximo 6 passos.',
  medium: 'DIFICULDADE: média, com técnicas do dia a dia de quem já cozinha.',
  advanced: [
    'DIFICULDADE: difícil, para quem já cozinha bem: técnicas mais elaboradas quando fizerem sentido para o prato, sem acrescentar etapas só para complicar',
    '(selar, deglaçar, reduzir, emulsionar, massas e molhos caseiros). Inclua ponto, tempo e temperatura sempre que importarem.',
  ].join(' '),
  chef: [
    'DIFICULDADE: chef, versão caprichada, com técnicas de cozinha profissional quando fizerem sentido para o prato,',
    'como mirepoix, selar, deglaçar, reduzir, fundo ou caldo caseiro, emulsionar, montar na manteiga e finalização.',
    'Em cada passo que usar uma técnica, diga o nome dela e explique em poucas palavras como fazer (ex.: "Deglaceie: jogue o vinho na panela quente e raspe o fundo para soltar o sabor.").',
    'Inclua ponto, tempo e temperatura sempre que importarem.',
  ].join(' '),
};

const BUDGET_RULE: Record<Budget, string> = {
  very_low:
    'ORÇAMENTO: bem econômico: o mais barato possível, com ingredientes básicos de despensa (arroz, feijão, ovos, batata, legumes da estação, frango ou carne moída), que rendam bem; nada de itens caros.',
  low: 'ORÇAMENTO: econômico: ingredientes baratos e fáceis de achar em qualquer mercado, sem itens caros; aproveite cortes e proteínas mais em conta.',
  normal: 'ORÇAMENTO: normal: ingredientes comuns de supermercado; um item mais caro só se o prato pedir.',
  high: 'ORÇAMENTO: especial: base de ingredientes comuns, com um ou dois ingredientes especiais que façam diferença no prato (um corte melhor, um queijo ou azeite bom, ervas frescas).',
  very_high:
    'ORÇAMENTO: sem limite: pode usar ingredientes nobres quando valorizarem o prato (cortes especiais, frutos do mar, queijos e azeites finos, cogumelos e ervas frescas).',
};

/** Sem dificuldade (só apps antigos, no "Padrão"): o equilíbrio do dia a dia. */
const DEFAULT_STYLE_RULE =
  'ESTILO: equilíbrio entre sabor e praticidade, com técnicas do dia a dia e ingredientes comuns numa cozinha brasileira.';

export type AiIngredient = { name: string; inCatalog: boolean; quantity: string; unit: string };
export type AiRecipe = { isRecipe: boolean; kind: Kind; name: string; description: string; ingredients: AiIngredient[]; steps: string[] };

/** JSON Schema da resposta (todas as chaves obrigatórias, sem extras: aceito no modo estrito). */
export const RECIPE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['isRecipe', 'kind', 'name', 'description', 'ingredients', 'steps'],
  properties: {
    isRecipe: { type: 'boolean', description: 'false se o texto não descreve uma receita.' },
    kind: { type: 'string', enum: ['RECIPE', 'PREP'], description: KIND_FIELD },
    name: { type: 'string', description: 'Nome curto da receita.' },
    description: { type: 'string', description: 'Uma frase curta descrevendo a receita (ou vazio).' },
    ingredients: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'inCatalog', 'quantity', 'unit'],
        properties: {
          name: { type: 'string', description: 'Nome exato do catálogo; se não existir, o nome original.' },
          inCatalog: { type: 'boolean' },
          quantity: { type: 'string', description: 'Número com vírgula decimal (ex.: "1,5"); vazio se não houver.' },
          unit: { type: 'string', description: 'Uma das unidades permitidas; vazio se não houver.' },
        },
      },
    },
    steps: {
      type: 'array',
      items: { type: 'string' },
      description: 'Passos do modo de preparo, na ordem. Cada um começa com o nome da etapa e dois-pontos (ex.: "Refogado: Aqueça o azeite...").',
    },
  },
} as const;

/** Receita curada usada como modelo de escrita do modo de preparo. */
export type StyleExample = { name: string; kind: Kind; steps: string[] };

const MAX_STYLE_EXAMPLES = 4;

/** Modo de preparo salvo (HTML do editor) → passos em texto ("Etapa: texto"). */
export function htmlToSteps(html: string): string[] {
  const decode = (t: string) =>
    t.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  const items = [...html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => m[1]);
  const parts = items.length ? items : html.split(/<\/p>/i);
  return parts
    .map((p) => decode(p.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

/**
 * Exemplos do mesmo tipo primeiro; completa com os do outro tipo (o estilo é o mesmo).
 * Os com mais etapas vêm antes: mostram melhor a estrutura (e evitam exemplos quase iguais e curtos).
 */
function pickExamples(examples: StyleExample[], kind: RequestKind): StyleExample[] {
  const richer = (a: StyleExample, b: StyleExample) => b.steps.length - a.steps.length;
  if (kind === 'AUTO') return [...examples].sort(richer).slice(0, MAX_STYLE_EXAMPLES);
  const same = examples.filter((e) => e.kind === kind).sort(richer);
  const other = examples.filter((e) => e.kind !== kind).sort(richer);
  return [...same, ...other].slice(0, MAX_STYLE_EXAMPLES);
}

/** Bloco com o estilo das receitas curadas do app (linguagem, estrutura e formatação dos passos). */
function styleBlock(examples: StyleExample[], kind: RequestKind): string[] {
  const picked = pickExamples(examples, kind);
  const lines = [
    'Regras para o modo de preparo:',
    '- Um passo por item, sem numeração no texto.',
    '- Comece CADA passo com o nome curto da etapa seguido de dois-pontos (ex.: "Preparação:", "Refogado:", "Cozimento:", "Finalização:"), e depois o texto.',
    '- Em cada passo, 1 a 3 frases no imperativo, claras e objetivas, citando os ingredientes pelo nome e com tempo, fogo e ponto quando importarem.',
    '- Agrupe ações da mesma etapa num só passo; normalmente de 3 a 6 passos.',
  ];
  if (!picked.length) return lines;
  lines.push(
    '',
    'EXEMPLOS DE MODO DE PREPARO DO APP: siga a mesma linguagem, estrutura e formatação.',
    'Use-os só como modelo de escrita: não copie ingredientes, quantidades nem passos que não façam sentido para a receita pedida.',
  );
  for (const e of picked) {
    lines.push('', `# ${e.name}`, ...e.steps.map((s) => `- ${s}`));
  }
  return lines;
}

/** Instruções fixas (começo do prompt; muda só com o tipo e os exemplos curados). */
export function systemPrompt(catalogNames: string[], kind: RequestKind, examples: StyleExample[] = []): string {
  return [
    ...(kind === 'AUTO' ? [...KIND_RULE, ''] : []),
    'Você transforma textos sobre comida em receitas estruturadas para um app brasileiro de receitas caseiras.',
    'Responda sempre em português do Brasil e somente com o JSON pedido.',
    '',
    'Regras para os ingredientes:',
    '- Use EXATAMENTE um nome do CATÁLOGO abaixo sempre que o ingrediente existir nele (mesma grafia), com inCatalog=true.',
    '- Escolha o item mais genérico do catálogo que corresponda (ex.: "ovos caipiras" → "Ovos"; "farinha" → "Farinha de trigo").',
    '- Se não houver nada equivalente no catálogo, use o nome original e inCatalog=false.',
    '- Gema e clara NÃO são ingredientes separados: liste como "Ovos" (unit "unidade"), com o total de ovos a comprar.',
    '  Ovos inteiros e gemas (ou claras) somam: 2 ovos inteiros + 2 gemas = 4 ovos. Gema e clara do mesmo ovo contam uma vez: 3 gemas + 3 claras = 3 ovos.',
    '  No modo de preparo, deixe claro quando é só a gema ou só a clara (ex.: "Em uma tigela, misture 2 ovos e 2 gemas."; "Separe as gemas das claras de 3 ovos.").',
    `- Use só estas unidades: ${UNITS.join(', ')}.`,
    '- Converta frações para decimal com vírgula ("1/2" → "0,5"). "A gosto": quantity vazio e unit "a gosto".',
    '- Não repita o mesmo ingrediente; some as quantidades quando fizer sentido.',
    '',
    ...styleBlock(examples, kind),
    '',
    'Se o texto não for uma receita, devolva isRecipe=false e os demais campos vazios.',
    '',
    `CATÁLOGO: ${catalogNames.join('; ')}`,
  ].join('\n');
}

const whatOf = (kind: RequestKind) =>
  kind === 'PREP'
    ? 'um preparo base (ex.: molho, massa, arroz) usado dentro de outras receitas'
    : kind === 'AUTO'
      ? 'uma receita completa ou um preparo base (o que fizer mais sentido para o pedido)'
      : 'uma receita completa';

/** Pedido livre, ingredientes, preparos, tempo, dificuldade, restrições e preferências, em blocos (comum às ideias e à receita guiada). */
function contextBlocks(idea: IdeaOptions, kind: RequestKind): string[] {
  const lines: string[] = [];
  // "Tenho em mente": o prato já está definido; o que a pessoa escolheu entra nele.
  const dish = idea.goal === 'dish';
  if (idea.notes) lines.push(`${dish ? 'DETALHES PEDIDOS' : 'O QUE A PESSOA PROCURA'}: ${idea.notes}`);
  // "Usar o que tenho" com o prato definido: a despensa só orienta, o prato pedido vem primeiro.
  if (dish && idea.home) {
    if (idea.pantry.length) {
      lines.push(`O QUE A PESSOA TEM EM CASA: ${idea.pantry.join('; ')}`);
      lines.push(
        `- Dê preferência ao que ela já tem: quando houver mais de uma opção de ingrediente (ex.: um tipo de queijo, de carne ou de legume), escolha a que ela tem. Não descaracterize ${kind === 'PREP' ? 'o preparo pedido' : 'o prato pedido'} e não é preciso usar todos.`,
      );
    }
    if (kind !== 'PREP' && idea.preps.length) {
      lines.push(`PREPAROS PRONTOS DA PESSOA${kind === 'AUTO' ? ' (só em receita completa: preparo não leva outro preparo)' : ''}: ${idea.preps.join('; ')}`);
      lines.push(
        '- Se algum destes preparos servir no prato, use-o pronto: liste-o como ingrediente com o nome EXATO acima, inCatalog=false, quantity e unit vazios, e não liste os ingredientes dele separadamente. No modo de preparo, diga para usar o preparo pronto. Não force um preparo que não combine.',
      );
    }
    lines.push(...optionLines(idea, false), ...regionLines(idea));
    return lines;
  }
  if (idea.pantry.length && dish) {
    lines.push(`INGREDIENTES QUE A PESSOA QUER USAR: ${idea.pantry.join('; ')}`);
    lines.push(`- Inclua todos esses ingredientes, junto com o que mais ${kind === 'PREP' ? 'o preparo' : 'o prato'} precisar.`);
  } else if (idea.pantry.length) {
    lines.push(`INGREDIENTES DISPONÍVEIS: ${idea.pantry.join('; ')}`);
    lines.push(
      idea.pantryOnly
        ? '- Use SOMENTE os ingredientes disponíveis, mais sal, pimenta-do-reino, óleo, azeite e água. Não é preciso usar todos.'
        : '- Baseie-se nos ingredientes disponíveis. Pode acrescentar no máximo 3 ingredientes comuns que faltem.',
    );
  }
  // Preparo não leva outro preparo dentro.
  if (kind !== 'PREP' && idea.preps.length) {
    lines.push(`PREPAROS PRONTOS DA PESSOA${kind === 'AUTO' ? ' (só em receita completa: preparo não leva outro preparo)' : ''}: ${idea.preps.join('; ')}`);
    lines.push(
      `- ${dish ? 'Use estes preparos já prontos' : 'Dê preferência a usar estes preparos já prontos'}. Ao usar um, liste-o como ingrediente com o nome EXATO acima, inCatalog=false, quantity e unit vazios, e não liste os ingredientes dele separadamente. No modo de preparo, diga para usar o preparo pronto.`,
    );
  }
  lines.push(...optionLines(idea, false), ...regionLines(idea));
  return lines;
}

/**
 * Tempo, dificuldade, orçamento, restrições e preferências.
 * `secondary`: com receita colada ou link, as opções só ajustam o que o texto deixa em aberto.
 */
function optionLines(idea: IdeaOptions, secondary: boolean): string[] {
  const lines: string[] = [];
  if (idea.time) lines.push(TIME_RULE[idea.time]);
  if (idea.difficulty) lines.push(DIFFICULTY_RULE[idea.difficulty]);
  else if (!secondary) lines.push(DEFAULT_STYLE_RULE);
  if (idea.budget) lines.push(BUDGET_RULE[idea.budget]);
  if (!secondary && (idea.time || idea.difficulty)) {
    lines.push(
      '- Se o prato pedido não couber nesse tempo ou nessa dificuldade, faça a versão mais próxima possível (atalhos, versão simplificada ou mais caprichada) e diga isso na descrição.',
    );
  }
  if (idea.diets.length) {
    lines.push(
      secondary
        ? `RESTRIÇÕES: ${idea.diets.map((d) => DIET_LABEL[d]).join('; ')}.`
        : `RESTRIÇÕES (obrigatórias, nunca viole): ${idea.diets.map((d) => DIET_LABEL[d]).join('; ')}.`,
    );
  }
  if (idea.extras.length) {
    lines.push(`PREFERÊNCIAS${secondary ? '' : ' (siga todas)'}: ${idea.extras.map((e) => EXTRA_LABEL[e]).join('; ')}.`);
  }
  return lines;
}

/** Opções do app junto de uma receita colada ou de um link: valem menos que o texto. */
function secondaryOptions(idea: IdeaOptions | null | undefined): string[] {
  const lines = idea ? optionLines(idea, true) : [];
  if (!lines.length) return [];
  return [
    '',
    'OPÇÕES ESCOLHIDAS NO APP (secundárias): aplique só onde o texto não disser o contrário e sem descaracterizar uma receita que já está correta. Se houver conflito, o texto prevalece.',
    ...lines,
  ];
}

/** Texto colado ou de um post: fiel ao original, corrigindo só o necessário. */
const FAITHFUL_RULES = [
  'O TEXTO É A BASE E PREVALECE sobre as opções escolhidas no app.',
  '- Se a receita estiver correta, mantenha-a o mais parecida possível com o original: mesmos ingredientes, quantidades e sequência, só reescrita no formato do app.',
  '- Corrija ou melhore só o que for necessário: quantidade claramente errada, ingrediente usado nos passos mas fora da lista (ou o contrário), passo confuso ou incompleto, erro de digitação.',
];

export function userPrompt(input: { mode: Mode; kind: RequestKind; title: string | null; text: string; url: string | null; idea?: IdeaOptions | null }): string {
  const what = whatOf(input.kind);
  if (input.mode === 'idea' && input.idea?.dish) {
    return [
      `Crie ${what} realista e bem testada, seguindo as respostas abaixo.`,
      '',
      `${input.kind === 'PREP' ? 'PREPARO' : input.kind === 'AUTO' ? 'PEDIDO' : 'PRATO'}: ${input.idea.dish}`,
      '- O que a pessoa escreveu acima vale mais que as opções abaixo: se houver conflito (ex.: pediu algo bem elaborado e marcou uma dificuldade baixa), siga o que ela escreveu.',
      ...contextBlocks(input.idea, input.kind),
    ].join('\n');
  }
  if (input.mode === 'idea') {
    return [
      `Crie ${what} a partir do texto abaixo.`,
      ...FAITHFUL_RULES,
      '- Se for um pedido em vez de uma receita, atenda a tudo o que foi pedido e monte uma receita realista.',
      ...secondaryOptions(input.idea),
      '',
      'TEXTO:',
      input.text,
    ].join('\n');
  }
  return [
    `Extraia ${what} do conteúdo de um post de rede social abaixo.`,
    ...FAITHFUL_RULES,
    '- Não invente passos que não estejam no conteúdo: se ele tiver ingredientes mas não tiver passos, devolva steps vazio.',
    ...secondaryOptions(input.idea),
    '',
    ...(input.url ? [`LINK: ${input.url}`] : []),
    ...(input.title ? [`TÍTULO: ${input.title}`] : []),
    'CONTEÚDO:',
    input.text,
  ].join('\n');
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Confere e limpa a resposta da IA. Retorna null se não tiver o formato esperado. */
export function sanitizeRecipe(raw: unknown): AiRecipe | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.isRecipe !== 'boolean' || !Array.isArray(r.ingredients) || !Array.isArray(r.steps)) return null;
  const ingredients = r.ingredients
    .filter((i): i is Record<string, unknown> => !!i && typeof i === 'object')
    .map((i) => ({ name: str(i.name, 80), inCatalog: i.inCatalog === true, quantity: str(i.quantity, 12), unit: str(i.unit, 20) }))
    .filter((i) => i.name)
    .slice(0, 60);
  // A versão "Elaborado" explica as técnicas nos passos: passos mais longos e em maior número.
  const steps = r.steps.map((s) => str(s, 900)).filter(Boolean).slice(0, 60);
  return { isRecipe: r.isRecipe, kind: toKind(r.kind), name: str(r.name, 120), description: str(r.description, 500), ingredients, steps };
}

/** Tipo devolvido pela IA (na dúvida, receita). */
const toKind = (v: unknown): Kind => (v === 'PREP' ? 'PREP' : 'RECIPE');

const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
const YOLK_RE = /^gemas?( de ovos?)?( caipiras?)?$/;
const WHITE_RE = /^claras?( de ovos?)?( caipiras?)?$/;
const WHOLE_RE = /^ovos?( inteiros?)?( caipiras?)?$/;

/**
 * Rede de segurança da regra dos ovos: se a IA listar "Gema" ou "Clara" como ingrediente,
 * junta tudo num só "Ovos" do catálogo (os passos continuam dizendo gema ou clara).
 * Total = ovos inteiros + o maior entre gemas e claras (gema e clara podem vir do mesmo ovo).
 * Só mexe quando todas as partes estão em unidades (ou sem quantidade).
 */
export function foldEggParts(recipe: AiRecipe, catalogNames: string[]): AiRecipe {
  const egg = catalogNames.find((n) => plain(n) === 'ovos') ?? catalogNames.find((n) => plain(n) === 'ovo');
  if (!egg) return recipe;
  const part = (name: string) => {
    const p = plain(name);
    return YOLK_RE.test(p) ? 'yolk' : WHITE_RE.test(p) ? 'white' : WHOLE_RE.test(p) ? 'whole' : null;
  };
  const eggs = recipe.ingredients.map((i) => part(i.name));
  if (!eggs.some((p) => p === 'yolk' || p === 'white')) return recipe;
  const counts = { whole: 0, yolk: 0, white: 0 };
  for (const [k, i] of recipe.ingredients.entries()) {
    const p = eggs[k];
    if (!p) continue;
    if (i.unit && plain(i.unit) !== 'unidade') return recipe;
    const n = i.quantity ? Number(i.quantity.replace(',', '.')) : 0;
    if (!Number.isFinite(n)) return recipe;
    counts[p] += n;
  }
  const total = Math.ceil(counts.whole + Math.max(counts.yolk, counts.white));
  const first = eggs.findIndex(Boolean);
  const ingredients = recipe.ingredients.flatMap((i, k) => {
    if (!eggs[k]) return [i];
    if (k !== first) return [];
    return [{ name: egg, inCatalog: true, quantity: total ? String(total) : '', unit: 'unidade' }];
  });
  return { ...recipe, ingredients };
}

// --- Ideias de pratos (caminho "Quero ideias") ---

export type RecipeIdea = { name: string; description: string; minutes: number; kind: Kind };

/** Quantas ideias cada pedido traz. */
export const IDEAS_COUNT = 5;

export const SUGGEST_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['ideas'],
  properties: {
    ideas: {
      type: 'array',
      description: `Exatamente ${IDEAS_COUNT} sugestões diferentes entre si.`,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'kind', 'description', 'minutes'],
        properties: {
          name: { type: 'string', description: 'Nome curto da sugestão.' },
          kind: { type: 'string', enum: ['RECIPE', 'PREP'], description: KIND_FIELD },
          description: { type: 'string', description: 'Uma frase curta e apetitosa.' },
          minutes: { type: 'integer', description: 'Tempo total aproximado, em minutos.' },
        },
      },
    },
  },
} as const;

export function suggestSystemPrompt(kind: RequestKind): string {
  const what = {
    PREP: `Sugira exatamente ${IDEAS_COUNT} preparos base realistas e diferentes entre si (ex.: molhos, massas, caldos ou temperos), feitos para usar dentro de outras receitas, que façam sentido com as respostas. Nunca sugira pratos completos. Use kind=PREP.`,
    RECIPE: `Sugira exatamente ${IDEAS_COUNT} pratos realistas, diferentes entre si (ex.: pratos principais, uma opção leve, algo diferente do comum), que façam sentido com as respostas. Use kind=RECIPE.`,
    AUTO: [
      `Sugira exatamente ${IDEAS_COUNT} ideias realistas, diferentes entre si, que façam sentido com as respostas.`,
      'Normalmente são pratos completos (kind=RECIPE: pratos principais, uma opção leve, algo diferente do comum).',
      'Sugira preparos base (molho, pasta, caldo, massa base, tempero, feitos para usar dentro de outras receitas) só quando a pessoa pedir algo assim.',
    ].join(' '),
  }[kind];
  return [
    'Você sugere ideias para um app brasileiro de receitas caseiras.',
    'Responda sempre em português do Brasil e somente com o JSON pedido.',
    what,
    // Na escolha livre, o tipo de cada ideia segue a mesma regra da receita.
    ...(kind === 'AUTO' ? ['', ...KIND_RULE] : []),
  ].join('\n');
}

export function suggestPrompt(input: { kind: RequestKind; idea: IdeaOptions; exclude: string[] }): string {
  return [
    `Sugira ${IDEAS_COUNT} ideias de ${whatOf(input.kind)} com base nas respostas abaixo.`,
    input.idea.dish ? `O QUE A PESSOA QUER: ${input.idea.dish}` : '',
    ...contextBlocks(input.idea, input.kind),
    input.exclude.length ? `NÃO repita estas ideias já mostradas: ${input.exclude.join('; ')}.` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function sanitizeIdeas(raw: unknown): RecipeIdea[] | null {
  if (!raw || typeof raw !== 'object' || !Array.isArray((raw as { ideas?: unknown }).ideas)) return null;
  const ideas = ((raw as { ideas: unknown[] }).ideas)
    .filter((i): i is Record<string, unknown> => !!i && typeof i === 'object')
    .map((i) => ({
      name: str(i.name, 80),
      description: str(i.description, 200),
      minutes: Math.min(600, Math.max(5, Math.round(Number(i.minutes) || 30))),
      kind: toKind(i.kind),
    }))
    .filter((i) => i.name)
    .slice(0, IDEAS_COUNT);
  return ideas.length ? ideas : null;
}

/** Limpa as respostas do app: enum, listas fixas e tamanhos. Null se não vier nada útil. */
export function parseIdea(raw: unknown): IdeaOptions | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const pantry = Array.isArray(r.pantry)
    ? [...new Set(r.pantry.map((p) => str(p, 60)).filter(Boolean))].slice(0, 30)
    : [];
  const preps = Array.isArray(r.preps)
    ? [...new Set(r.preps.map((p) => str(p, 120)).filter(Boolean))].slice(0, 10)
    : [];
  const pick = <T extends string>(list: T[], v: unknown): T | null => (list.includes(v as T) ? (v as T) : null);
  const pickAll = <T extends string>(list: T[], v: unknown): T[] => (Array.isArray(v) ? list.filter((x) => v.includes(x)) : []);
  let time = pick(TIMES, r.time);
  // Apps com a escala de 3 níveis mandam "hard", que era o nível de chef.
  let difficulty = r.difficulty === 'hard' ? 'chef' : pick(DIFFICULTIES, r.difficulty);
  // Apps antigos mandam só o "nível": Rápido = até 30 min e fácil; Elaborado = chef; Padrão = sem limite e estilo do dia a dia.
  if (!time && !difficulty) {
    if (r.level === 'quick') {
      time = 'quick';
      difficulty = 'easy';
    } else if (r.level === 'chef') {
      difficulty = 'chef';
    }
  }
  return {
    // Apps antigos não mandam: seguem com o comportamento do "Quero ideias".
    goal: r.goal === 'dish' ? 'dish' : 'suggest',
    dish: str(r.dish, 200),
    pantry,
    pantryOnly: r.pantryOnly === true && pantry.length > 0,
    // Apps antigos não mandam: no "dish", os ingredientes seguem como "quero usar todos".
    home: r.home === true && (pantry.length > 0 || preps.length > 0),
    preps,
    notes: str(r.notes, 300),
    time,
    difficulty,
    // Apps antigos marcam "Econômico" nas preferências (extras: "budget") em vez de mandar a escala.
    budget: pick(BUDGETS, r.budget) ?? (Array.isArray(r.extras) && r.extras.includes('budget') ? 'low' : null),
    diets: pickAll(DIETS, r.diets),
    extras: pickAll(EXTRAS, r.extras),
    uf: typeof r.uf === 'string' && Object.hasOwn(UF_INFO, r.uf) ? r.uf : null,
  };
}
