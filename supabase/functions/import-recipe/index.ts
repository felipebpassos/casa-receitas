// Edge Function: gera uma receita estruturada com IA.
//   mode "social": a partir de um post (YouTube/TikTok buscam o texto sozinhos; Instagram usa o texto enviado).
//   mode "idea":   a partir de um texto livre ou das respostas guiadas (prato, tempo, dificuldade, orçamento, restrições, preferências).
//   Com texto colado ou link, as respostas guiadas vêm junto, mas o texto prevalece (fiel ao original, corrigindo só o necessário).
//   mode "suggest": 5 ideias de pratos ou preparos ("Quero ideias": ingredientes, preparos e texto, tudo opcional; limite diário próprio, não gasta a cota do mês).
//   kind "AUTO": a IA decide se é receita ou preparo e devolve em `kind` (na receita e em cada ideia).
// Exige login e respeita a cota mensal (public.ai_quota_status / ai_quota_consume).
// Secrets: GEMINI_API_KEY, GROQ_API_KEY, YOUTUBE_API_KEY (opcional), AI_PROVIDERS (opcional).

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import {
  foldEggParts,
  htmlToSteps,
  parseIdea,
  RECIPE_SCHEMA,
  sanitizeIdeas,
  sanitizeRecipe,
  SUGGEST_SCHEMA,
  suggestPrompt,
  suggestSystemPrompt,
  systemPrompt,
  userPrompt,
  type Kind,
  type Mode,
  type RequestKind,
  type StyleExample,
} from './prompt.ts';
import { generate, ProviderError } from './providers.ts';
import { fetchSourceText, parseUrl, platformOf, type Platform } from './sources.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const MAX_TEXT = 8000;
/** Menos que isso não dá para tirar uma receita. */
const MIN_SOCIAL_TEXT = 40;

type ErrorCode = 'unauthorized' | 'bad_request' | 'quota_exceeded' | 'needs_text' | 'not_recipe' | 'busy' | 'suggest_limit' | 'server';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });
}

function fail(status: number, error: ErrorCode, extra: Record<string, unknown> = {}) {
  return json({ error, ...extra }, status);
}

// Catálogo global em memória do worker (renova a cada 10 min).
let catalogCache: { names: string[]; at: number } | null = null;
async function catalogNames(db: SupabaseClient): Promise<string[]> {
  if (catalogCache && Date.now() - catalogCache.at < 10 * 60 * 1000) return catalogCache.names;
  // A tabela inteira é o catálogo global (não há mais ingredientes por usuário).
  const { data, error } = await db.from('ingredients').select('name').order('name');
  if (error) throw error;
  const names = (data ?? []).map((r: { name: string }) => r.name);
  catalogCache = { names, at: Date.now() };
  return names;
}

// Receitas curadas pela equipe (públicas e destacadas no Explorar): modelo de escrita do modo de preparo.
let styleCache: { examples: StyleExample[]; at: number } | null = null;
async function styleExamples(db: SupabaseClient): Promise<StyleExample[]> {
  if (styleCache && Date.now() - styleCache.at < 10 * 60 * 1000) return styleCache.examples;
  const { data, error } = await db
    .from('recipes')
    .select('name, kind, preparation')
    .eq('visibility', 'PUBLIC')
    .eq('listed', true)
    .not('preparation', 'is', null)
    .order('updated_at', { ascending: false })
    .limit(20);
  // Sem exemplos a geração continua (só com as regras de estilo).
  if (error) {
    console.error('import-recipe: style examples', error.message);
    return styleCache?.examples ?? [];
  }
  const examples = (data ?? [])
    .map((r: { name: string; kind: string | null; preparation: string }) => ({
      name: r.name,
      kind: (r.kind === 'PREP' ? 'PREP' : 'RECIPE') as Kind,
      steps: htmlToSteps(r.preparation),
    }))
    .filter((e) => e.steps.length >= 2);
  styleCache = { examples, at: Date.now() };
  return examples;
}

async function quota(db: SupabaseClient, fn: 'ai_quota_status' | 'ai_quota_consume') {
  const { data, error } = await db.rpc(fn);
  if (error) throw error;
  const row = (Array.isArray(data) ? data[0] : data) as { used: number; quota: number } | undefined;
  return { used: row?.used ?? 0, quota: row?.quota ?? 0 };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return fail(405, 'bad_request');

  const authorization = req.headers.get('Authorization') ?? '';
  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? '';
  // Cliente com o token da pessoa: RLS e auth.uid() valem como se fosse o app.
  const db = createClient(url, anonKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } });

  const token = authorization.replace(/^Bearer\s+/i, '');
  const { data: auth } = token ? await db.auth.getUser(token) : { data: { user: null } };
  if (!auth?.user) return fail(401, 'unauthorized');

  let body: { mode?: Mode; kind?: RequestKind; url?: string; text?: string; idea?: unknown; exclude?: unknown };
  try {
    body = await req.json();
  } catch {
    return fail(400, 'bad_request');
  }
  const mode: Mode = body.mode === 'idea' || body.mode === 'suggest' ? body.mode : 'social';
  // "AUTO": a IA decide se é receita ou preparo. Apps antigos mandam sempre o tipo (sem ele, receita).
  const kind: RequestKind = body.kind === 'PREP' || body.kind === 'AUTO' ? body.kind : 'RECIPE';
  /** Tipo final: o pedido, ou o que a IA escolheu quando o pedido é "AUTO". */
  const finalKind = (chosen: Kind): Kind => (kind === 'AUTO' ? chosen : kind);
  const userText = (body.text ?? '').trim().slice(0, MAX_TEXT);
  const idea = parseIdea(body.idea);

  try {
    const usage = await quota(db, 'ai_quota_status');
    if (usage.used >= usage.quota) return fail(403, 'quota_exceeded', usage);

    // Ideias de pratos: chamada pequena, com limite diário e sem gastar a cota do mês.
    if (mode === 'suggest') {
      // Tudo opcional: ingredientes, preparos e texto só guiam as ideias.
      if (!idea) return fail(400, 'bad_request');
      const { error: limitError } = await db.rpc('ai_suggest_consume');
      if (limitError) {
        if (limitError.message?.includes('ai_suggest_exceeded')) return fail(429, 'suggest_limit');
        throw limitError;
      }
      // As já mostradas, da mais antiga à mais nova: ficam as mais recentes (as últimas rodadas).
      const exclude = Array.isArray(body.exclude)
        ? body.exclude.filter((e): e is string => typeof e === 'string').map((e) => e.trim().slice(0, 80)).filter(Boolean).slice(-20)
        : [];
      const { value: ideas, provider } = await generate(
        { system: suggestSystemPrompt(kind), user: suggestPrompt({ kind, idea, exclude }), schema: SUGGEST_SCHEMA },
        sanitizeIdeas,
      );
      console.log(`import-recipe: ok mode=suggest kind=${kind} provider=${provider}`);
      return json({ ideas: ideas.map((i) => ({ ...i, kind: finalKind(i.kind) })), usage });
    }

    // Monta o texto que vai para a IA.
    let sourceUrl: string | null = null;
    let platform: Platform | null = null;
    let title: string | null = null;
    let text = userText;
    if (mode === 'social') {
      const parsed = parseUrl(body.url);
      if (!parsed && !userText) return fail(400, 'bad_request');
      if (parsed) {
        const found = await fetchSourceText(parsed);
        sourceUrl = found.url;
        platform = found.platform;
        title = found.title;
        text = [found.text?.trim(), userText].filter(Boolean).join('\n\n').slice(0, MAX_TEXT);
      }
      if (text.length < MIN_SOCIAL_TEXT) return fail(422, 'needs_text', { platform: platform ?? (parsed ? platformOf(parsed) : null) });
    } else if (!idea?.dish && text.length < 3) {
      // Modo idea: vale o texto livre ou o prato das respostas guiadas.
      return fail(400, 'bad_request');
    }

    // Com o prato (pedido curto), as opções guiam a receita; com texto colado ou link, só ajustam (o texto prevalece).
    const [names, examples] = await Promise.all([catalogNames(db), styleExamples(db)]);
    const { value: generated, provider } = await generate(
      { system: systemPrompt(names, kind, examples), user: userPrompt({ mode, kind, title, text, url: sourceUrl, idea }), schema: RECIPE_SCHEMA },
      sanitizeRecipe,
    );
    // Gema e clara viram "Ovos" na lista (o modo de preparo continua dizendo qual parte usar).
    const recipe = foldEggParts(generated, names);

    if (!recipe.isRecipe || !recipe.name || recipe.ingredients.length === 0) return fail(422, 'not_recipe');

    // Só consome a cota depois que deu certo.
    let after = { used: usage.used + 1, quota: usage.quota };
    try {
      after = await quota(db, 'ai_quota_consume');
    } catch (e) {
      // Corrida rara (duas chamadas juntas no limite): entrega mesmo assim.
      console.warn('import-recipe: consumo da cota falhou', e);
    }

    console.log(`import-recipe: ok mode=${mode} kind=${kind}->${finalKind(recipe.kind)} platform=${platform ?? '-'} provider=${provider}`);
    return json({ recipe: { ...recipe, kind: finalKind(recipe.kind), sourceUrl, platform }, usage: after });
  } catch (e) {
    if (e instanceof ProviderError) return fail(e.rateLimited ? 503 : 502, 'busy');
    console.error('import-recipe: erro', e);
    return fail(500, 'server');
  }
});
