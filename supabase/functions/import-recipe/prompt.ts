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
export type Mode = 'social' | 'idea' | 'suggest';

/** Limite de tempo total: até 30 min ou até 1 h. "Sem pressa" (sem limite): null. */
export type Time = 'quick' | 'hour';
/** Dificuldade, independente do tempo. O app manda sempre; null só vem de apps antigos ("Padrão"). */
export type Difficulty = 'easy' | 'medium' | 'hard';
export type Diet = 'vegetarian' | 'vegan' | 'gluten_free' | 'lactose_free';
/** Preferências práticas (não repetem tempo nem dificuldade). */
export type Extra = 'no_oven' | 'air_fryer' | 'budget' | 'no_fry' | 'high_fiber' | 'high_protein' | 'low_carb';
export const TIMES: Time[] = ['quick', 'hour'];
export const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
export const DIETS: Diet[] = ['vegetarian', 'vegan', 'gluten_free', 'lactose_free'];
export const EXTRAS: Extra[] = ['no_oven', 'air_fryer', 'budget', 'no_fry', 'high_fiber', 'high_protein', 'low_carb'];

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
  /** Nomes de preparos já salvos pela pessoa (só em receitas). */
  preps: string[];
  /** Detalhes do prato ("dish") ou o que a pessoa procura ("suggest"), em texto livre. */
  notes: string;
  time: Time | null;
  difficulty: Difficulty | null;
  diets: Diet[];
  extras: Extra[];
};

const DIET_LABEL: Record<Diet, string> = {
  vegetarian: 'vegetariana (sem carnes nem peixes)',
  vegan: 'vegana (nada de origem animal: sem carne, peixe, ovo, leite, manteiga, queijo, mel)',
  gluten_free: 'sem glúten (sem trigo, centeio, cevada; aveia só se for sem glúten)',
  lactose_free: 'sem lactose (sem leite e derivados comuns)',
};

const EXTRA_LABEL: Record<Extra, string> = {
  no_oven: 'sem forno (nada assado no forno)',
  air_fryer: 'na airfryer (use a airfryer como forma principal de cozimento, com tempo e temperatura)',
  budget: 'econômico (ingredientes baratos e fáceis de achar, sem itens caros)',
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
  easy: 'DIFICULDADE: fácil, para quem cozinha pouco: técnicas simples, passos curtos e no máximo 6 passos.',
  medium: 'DIFICULDADE: média, com técnicas do dia a dia de quem já cozinha.',
  hard: [
    'DIFICULDADE: difícil, versão caprichada, com técnicas de cozinha profissional quando fizerem sentido para o prato,',
    'como mirepoix, selar, deglaçar, reduzir, fundo ou caldo caseiro, emulsionar, montar na manteiga e finalização.',
    'Em cada passo que usar uma técnica, diga o nome dela e explique em poucas palavras como fazer (ex.: "Deglaceie: jogue o vinho na panela quente e raspe o fundo para soltar o sabor.").',
    'Inclua ponto, tempo e temperatura sempre que importarem.',
  ].join(' '),
};

/** Sem dificuldade (só apps antigos, no "Padrão"): o equilíbrio do dia a dia. */
const DEFAULT_STYLE_RULE =
  'ESTILO: equilíbrio entre sabor e praticidade, com técnicas do dia a dia e ingredientes comuns numa cozinha brasileira.';

export type AiIngredient = { name: string; inCatalog: boolean; quantity: string; unit: string };
export type AiRecipe = { isRecipe: boolean; name: string; description: string; ingredients: AiIngredient[]; steps: string[] };

/** JSON Schema da resposta (todas as chaves obrigatórias, sem extras: aceito no modo estrito). */
export const RECIPE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['isRecipe', 'name', 'description', 'ingredients', 'steps'],
  properties: {
    isRecipe: { type: 'boolean', description: 'false se o texto não descreve uma receita.' },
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
function pickExamples(examples: StyleExample[], kind: Kind): StyleExample[] {
  const richer = (a: StyleExample, b: StyleExample) => b.steps.length - a.steps.length;
  const same = examples.filter((e) => e.kind === kind).sort(richer);
  const other = examples.filter((e) => e.kind !== kind).sort(richer);
  return [...same, ...other].slice(0, MAX_STYLE_EXAMPLES);
}

/** Bloco com o estilo das receitas curadas do app (linguagem, estrutura e formatação dos passos). */
function styleBlock(examples: StyleExample[], kind: Kind): string[] {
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
export function systemPrompt(catalogNames: string[], kind: Kind, examples: StyleExample[] = []): string {
  return [
    'Você transforma textos sobre comida em receitas estruturadas para um app brasileiro de receitas caseiras.',
    'Responda sempre em português do Brasil e somente com o JSON pedido.',
    '',
    'Regras para os ingredientes:',
    '- Use EXATAMENTE um nome do CATÁLOGO abaixo sempre que o ingrediente existir nele (mesma grafia), com inCatalog=true.',
    '- Escolha o item mais genérico do catálogo que corresponda (ex.: "ovos caipiras" → "Ovo"; "farinha" → "Farinha de trigo").',
    '- Se não houver nada equivalente no catálogo, use o nome original e inCatalog=false.',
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

const whatOf = (kind: Kind) =>
  kind === 'PREP' ? 'um preparo base (ex.: molho, massa, arroz) usado dentro de outras receitas' : 'uma receita completa';

/** Pedido livre, ingredientes, preparos, tempo, dificuldade, restrições e preferências, em blocos (comum às ideias e à receita guiada). */
function contextBlocks(idea: IdeaOptions, kind: Kind): string[] {
  const lines: string[] = [];
  // "Tenho em mente": o prato já está definido; o que a pessoa escolheu entra nele.
  const dish = idea.goal === 'dish';
  if (idea.notes) lines.push(`${dish ? 'DETALHES PEDIDOS' : 'O QUE A PESSOA PROCURA'}: ${idea.notes}`);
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
  if (kind === 'RECIPE' && idea.preps.length) {
    lines.push(`PREPAROS PRONTOS DA PESSOA: ${idea.preps.join('; ')}`);
    lines.push(
      `- ${dish ? 'Use estes preparos já prontos' : 'Dê preferência a usar estes preparos já prontos'}. Ao usar um, liste-o como ingrediente com o nome EXATO acima, inCatalog=false, quantity e unit vazios, e não liste os ingredientes dele separadamente. No modo de preparo, diga para usar o preparo pronto.`,
    );
  }
  if (idea.time) lines.push(TIME_RULE[idea.time]);
  lines.push(idea.difficulty ? DIFFICULTY_RULE[idea.difficulty] : DEFAULT_STYLE_RULE);
  if (idea.time || idea.difficulty) {
    lines.push(
      '- Se o prato pedido não couber nesse tempo ou nessa dificuldade, faça a versão mais próxima possível (atalhos, versão simplificada ou mais caprichada) e diga isso na descrição.',
    );
  }
  if (idea.diets.length) {
    lines.push(`RESTRIÇÕES (obrigatórias, nunca viole): ${idea.diets.map((d) => DIET_LABEL[d]).join('; ')}.`);
  }
  if (idea.extras.length) {
    lines.push(`PREFERÊNCIAS (siga todas): ${idea.extras.map((e) => EXTRA_LABEL[e]).join('; ')}.`);
  }
  return lines;
}

export function userPrompt(input: { mode: Mode; kind: Kind; title: string | null; text: string; url: string | null; idea?: IdeaOptions | null }): string {
  const what = whatOf(input.kind);
  if (input.mode === 'idea' && input.idea) {
    return [`Crie ${what} realista e bem testada, seguindo as respostas abaixo.`, '', `${input.kind === 'PREP' ? 'PREPARO' : 'PRATO'}: ${input.idea.dish}`, ...contextBlocks(input.idea, input.kind)].join('\n');
  }
  if (input.mode === 'idea') {
    return [
      `Crie ${what} a partir do pedido ou texto abaixo.`,
      'Se for um texto de receita, siga fielmente o que estiver escrito. Se for um pedido, atenda a tudo o que foi pedido (ingredientes, tempo, dificuldade, restrições) e monte uma receita realista.',
      '',
      'PEDIDO:',
      input.text,
    ].join('\n');
  }
  return [
    `Extraia ${what} do conteúdo de um post de rede social abaixo.`,
    'Use somente o que estiver no conteúdo: não invente ingredientes, quantidades nem passos.',
    'Reescreva os passos no formato do app (etapa + dois-pontos), sem acrescentar ações que não estejam no conteúdo.',
    'Se o conteúdo tiver ingredientes mas não tiver passos, devolva steps vazio.',
    '',
    input.url ? `LINK: ${input.url}` : '',
    input.title ? `TÍTULO: ${input.title}` : '',
    'CONTEÚDO:',
    input.text,
  ]
    .filter((l) => l !== '')
    .join('\n');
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
  return { isRecipe: r.isRecipe, name: str(r.name, 120), description: str(r.description, 500), ingredients, steps };
}

// --- Ideias de pratos (caminho "Quero ideias") ---

export type RecipeIdea = { name: string; description: string; minutes: number };

export const SUGGEST_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['ideas'],
  properties: {
    ideas: {
      type: 'array',
      description: 'Exatamente 3 sugestões diferentes entre si.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'description', 'minutes'],
        properties: {
          name: { type: 'string', description: 'Nome curto da sugestão.' },
          description: { type: 'string', description: 'Uma frase curta e apetitosa.' },
          minutes: { type: 'integer', description: 'Tempo total aproximado, em minutos.' },
        },
      },
    },
  },
} as const;

export function suggestSystemPrompt(kind: Kind): string {
  return [
    'Você sugere ideias para um app brasileiro de receitas caseiras.',
    'Responda sempre em português do Brasil e somente com o JSON pedido.',
    kind === 'PREP'
      ? 'Sugira exatamente 3 preparos base realistas e diferentes entre si (ex.: um molho, uma massa, um caldo ou um tempero), feitos para usar dentro de outras receitas, que façam sentido com as respostas. Nunca sugira pratos completos.'
      : 'Sugira exatamente 3 pratos realistas, diferentes entre si (ex.: um prato principal, uma opção leve, algo diferente), que façam sentido com as respostas.',
  ].join('\n');
}

export function suggestPrompt(input: { kind: Kind; idea: IdeaOptions; exclude: string[] }): string {
  return [
    `Sugira 3 ideias de ${whatOf(input.kind)} com base nas respostas abaixo.`,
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
    }))
    .filter((i) => i.name)
    .slice(0, 3);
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
  let difficulty = pick(DIFFICULTIES, r.difficulty);
  // Apps antigos mandam só o "nível": Rápido = até 30 min e fácil; Elaborado = difícil; Padrão = sem limite e estilo do dia a dia.
  if (!time && !difficulty) {
    if (r.level === 'quick') {
      time = 'quick';
      difficulty = 'easy';
    } else if (r.level === 'chef') {
      difficulty = 'hard';
    }
  }
  return {
    // Apps antigos não mandam: seguem com o comportamento do "Quero ideias".
    goal: r.goal === 'dish' ? 'dish' : 'suggest',
    dish: str(r.dish, 200),
    pantry,
    pantryOnly: r.pantryOnly === true && pantry.length > 0,
    preps,
    notes: str(r.notes, 300),
    time,
    difficulty,
    diets: pickAll(DIETS, r.diets),
    extras: pickAll(EXTRAS, r.extras),
  };
}
