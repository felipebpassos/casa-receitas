// Chamadas à IA (Edge Function import-recipe) e à cota mensal.
import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import { withAdjustments } from './aiInput';
import { serviceError, UserFacingError } from './errors';
import type { AiRecipe } from './recipeImport';
import { PLATFORM_LABEL, platformOf } from './source';
import { isSupabaseConfigured, supabase } from './supabase';
import type { RecipeKind } from './types';

export type AiQuota = { used: number; quota: number };

/** Limite de tempo total: até 30 min ou até 1 h. "Sem pressa" (sem limite): null. */
export type AiTime = 'quick' | 'hour';
/** Dificuldade em 5 níveis, independente do tempo (padrão: média, o meio da escala). */
export type AiDifficulty = 'beginner' | 'easy' | 'medium' | 'advanced' | 'chef';
/** Orçamento dos ingredientes em 5 níveis (padrão: normal, o meio da escala). */
export type AiBudget = 'very_low' | 'low' | 'normal' | 'high' | 'very_high';
export type AiDiet = 'vegetarian' | 'vegan' | 'gluten_free' | 'lactose_free';
/** Preferências práticas (não repetem tempo, dificuldade nem orçamento). */
export type AiExtra = 'no_oven' | 'air_fryer' | 'no_fry' | 'high_fiber' | 'high_protein' | 'low_carb';

/** Respostas das perguntas guiadas do "Com IA". */
export type IdeaOptions = {
  /**
   * Caminho do wizard. "dish" (Tenho em mente): os ingredientes escolhidos entram no prato.
   * "suggest" (Quero ideias): as ideias se baseiam no que a pessoa tem.
   */
  goal: 'dish' | 'suggest';
  dish: string;
  /** Ingredientes do catálogo escolhidos. */
  pantry: string[];
  /** Nomes dos preparos da pessoa escolhidos (só em receitas). */
  preps: string[];
  /**
   * "Usar o que tenho em casa": `pantry` e `preps` são a despensa (o que tem), não o que a pessoa escolheu usar.
   * Na receita específica, a IA aproveita o que combinar com o prato.
   */
  home?: boolean;
  /** Detalhes ("Tenho em mente") ou o que a pessoa procura ("Quero ideias"), em texto livre. */
  notes: string;
  time: AiTime | null;
  difficulty: AiDifficulty;
  budget: AiBudget;
  diets: AiDiet[];
  extras: AiExtra[];
  /** Estado onde a pessoa está (UF, pela localização): versão regional dos pratos e, se valer a pena, ingredientes de lá. */
  uf?: string | null;
};

/** Ideia sugerida. `kind`: o que a IA escolheu (servidores antigos não mandam). */
export type RecipeIdea = { name: string; description: string; minutes: number; kind?: RecipeKind };

/** Tipo pedido à IA: definido, ou "AUTO" (a IA decide se é receita ou preparo e devolve no resultado). */
export type AiKind = RecipeKind | 'AUTO';

export type AiImportInput = { mode: 'social' | 'idea'; kind: AiKind; url?: string; text?: string; idea?: IdeaOptions };

/** Tipo final do que a IA gerou: o que ela devolveu ou, sem isso, o pedido (no "AUTO", receita). */
export function resolvedKind(returned: RecipeKind | undefined, requested: AiKind): RecipeKind {
  if (returned === 'PREP' || returned === 'RECIPE') return returned;
  return requested === 'PREP' ? 'PREP' : 'RECIPE';
}

/** O post não trouxe texto suficiente: a pessoa precisa colar a legenda. */
export class NeedsTextError extends UserFacingError {
  constructor(platform: string | null, prep = false) {
    const label = platform ? PLATFORM_LABEL[platformOf(platform)] : null;
    super(
      label === 'Instagram'
        ? 'O Instagram envia só o link. Copie a legenda do post e cole no campo abaixo.'
        : `Não conseguimos ler ${prep ? 'o preparo' : 'a receita'}${label && label !== 'site' ? ` do ${label}` : ''}. Copie a legenda ou a descrição e cole no campo abaixo.`,
      'Cole a legenda do post',
    );
    this.name = 'NeedsTextError';
  }
}

/** Texto curto da cota do mês ("Restam 12 usos este mês"). */
export function quotaText(q: AiQuota): string {
  const left = Math.max(0, q.quota - q.used);
  if (left === 0) return 'Você usou todos os usos de IA deste mês.';
  return left === 1 ? 'Resta 1 uso este mês.' : `Restam ${left} usos este mês.`;
}

export async function getAiQuota(): Promise<AiQuota | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error, status } = await supabase.rpc('ai_quota_status');
  if (error) throw serviceError({ ...error, status });
  const row = (Array.isArray(data) ? data[0] : data) as AiQuota | undefined;
  return row ? { used: row.used, quota: row.quota } : null;
}

/** Limites do servidor para os detalhes do pedido guiado e para o texto colado. */
const MAX_NOTES = 300;
const MAX_TEXT = 8000;

/**
 * O mesmo pedido, com os ajustes pedidos somados (na ordem): a IA gera de novo do zero.
 * Pedido guiado (prato ou ideia escolhida): os ajustes vão nos detalhes. Receita colada ou link: no fim do texto.
 */
export function adjustRequest(input: AiImportInput, adjustments: string[]): AiImportInput {
  if (!adjustments.some((a) => a.trim())) return input;
  if (input.mode === 'idea' && input.idea?.dish) {
    return { ...input, idea: { ...input.idea, notes: withAdjustments(input.idea.notes, adjustments, MAX_NOTES) } };
  }
  return { ...input, text: withAdjustments(input.text ?? '', adjustments, MAX_TEXT) };
}

export async function importRecipe(input: AiImportInput): Promise<{ recipe: AiRecipe; usage: AiQuota }> {
  return invoke<{ recipe: AiRecipe; usage: AiQuota }>(input);
}

/** 5 ideias de pratos para o "Quero ideias" (não gasta a cota do mês). */
export async function suggestRecipes(kind: AiKind, idea: IdeaOptions, exclude: string[] = []): Promise<RecipeIdea[]> {
  const data = await invoke<{ ideas: RecipeIdea[] }>({ mode: 'suggest', kind, idea, exclude });
  return data.ideas ?? [];
}

async function invoke<T>(body: Record<string, unknown>): Promise<T> {
  if (!isSupabaseConfigured) throw new UserFacingError('A IA precisa de conexão com o servidor.', 'Indisponível', 'server');
  const { data, error } = await supabase.functions.invoke('import-recipe', { body });
  if (!error) return data as T;

  if (error instanceof FunctionsFetchError) throw new Error('Network request failed');
  if (error instanceof FunctionsHttpError) {
    const res = (await (error.context as Response).json().catch(() => null)) as { error?: string; platform?: string | null; quota?: number } | null;
    const prep = body.kind === 'PREP';
    switch (res?.error) {
      case 'unauthorized':
        throw new UserFacingError('Entre na sua conta para usar a IA.', 'Faça login', 'session');
      case 'quota_exceeded':
        throw new UserFacingError(
          `Você já usou as ${res.quota ?? 20} gerações com IA deste mês. A cota renova no dia 1º.`,
          'Limite do mês atingido',
          'rateLimit',
        );
      case 'needs_text':
        throw new NeedsTextError(res.platform ?? null, prep);
      case 'not_recipe':
        throw new UserFacingError(
          `Não encontramos ${prep ? 'um preparo' : 'uma receita'} nesse conteúdo. Confira o texto e tente de novo.`,
          prep ? 'Preparo não encontrado' : 'Receita não encontrada',
        );
      case 'busy':
        throw new UserFacingError('A IA está muito ocupada agora. Tente de novo em alguns minutos.', 'IA ocupada', 'rateLimit');
      case 'suggest_limit':
        throw new UserFacingError(`Você já pediu muitas ideias hoje. Tente amanhã ou volte e digite o nome d${prep ? 'o preparo' : 'o prato'}.`, 'Limite de ideias do dia', 'rateLimit');
      case 'bad_request':
        throw new UserFacingError('Confira o link ou o texto e tente de novo.', 'Confira os dados');
    }
    throw serviceError({ message: error.message, status: (error.context as Response).status });
  }
  throw error;
}
