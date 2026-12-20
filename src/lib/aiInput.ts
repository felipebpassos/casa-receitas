// Texto do "O que deseja preparar?" (Criar com IA): pedido curto, receita colada ou link.
// Puro (sem React Native), testado com node --test.

/** Até aqui (sem link e com poucas linhas) é um pedido: a IA cria com nível, restrições e ingredientes. */
export const SHORT_REQUEST_MAX = 200;

const URL_RE = /(?:https?:\/\/|www\.)[^\s<>"']+/i;

export type DishInput =
  /** Pedido curto ("lasanha de berinjela bem cremosa"): a IA cria a receita. */
  | { mode: 'request'; text: string }
  /** Link (YouTube, TikTok, Instagram, site...), com o texto colado junto, se houver. */
  | { mode: 'link'; url: string; text: string }
  /** Receita colada (ou pedido longo): a IA organiza o texto como está. */
  | { mode: 'paste'; text: string };

/** Tamanho do "Quer ajustar algo?" (ideias e receita gerada). */
export const MAX_ADJUSTMENT = 150;

const ADJUSTMENT_LABEL = 'AJUSTES PEDIDOS (todos valem; se um contradizer outro, vale o último):';

/** Ajuste digitado → uma linha só, no tamanho máximo. */
export function cleanAdjustment(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, MAX_ADJUSTMENT);
}

/**
 * Soma os ajustes pedidos (na ordem em que foram pedidos) ao texto do pedido, para a IA gerar de novo.
 * Não passa de `max` (o limite do servidor): se faltar espaço, corta primeiro o texto e,
 * se ainda não couber, deixa de fora os ajustes mais antigos. O último pedido sempre vai.
 * Sem ajustes, devolve o texto como está.
 */
export function withAdjustments(base: string, adjustments: string[], max: number): string {
  const text = base.trim();
  const list = adjustments.map(cleanAdjustment).filter(Boolean);
  if (!list.length) return text;
  const tailOf = (items: string[]) => `${ADJUSTMENT_LABEL} ${items.join('; ')}`;
  const kept = [list[list.length - 1]];
  for (let i = list.length - 2; i >= 0 && tailOf([list[i], ...kept]).length <= max; i--) kept.unshift(list[i]);
  const tail = tailOf(kept);
  const room = max - tail.length - 2;
  const head = room > 0 ? text.slice(0, room).trim() : '';
  return head ? `${head}\n\n${tail}` : tail;
}

export function classifyDishInput(raw: string): DishInput {
  const text = raw.trim();
  const found = text.match(URL_RE);
  if (found && found.index != null) {
    // Pontuação colada no fim do link ("veja: https://...)." ) não faz parte dele.
    const url = found[0].replace(/[).,;:!?]+$/, '');
    const rest = `${text.slice(0, found.index)} ${text.slice(found.index + url.length)}`
      .replace(/[ \t]+/g, ' ')
      .replace(/ *\n */g, '\n')
      .trim();
    return { mode: 'link', url, text: rest };
  }
  const lines = text.split('\n').filter((l) => l.trim()).length;
  if (text.length > SHORT_REQUEST_MAX || lines >= 3) return { mode: 'paste', text };
  return { mode: 'request', text };
}
