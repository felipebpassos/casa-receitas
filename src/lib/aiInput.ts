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
