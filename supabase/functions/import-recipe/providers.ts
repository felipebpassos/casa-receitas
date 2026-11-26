// Provedores de IA. A ordem vem do env AI_PROVIDERS ("provedor:modelo", separados por vírgula).
// Em limite (429), erro do servidor ou resposta inválida, tenta o próximo da lista.
// Cada modelo gratuito tem sua própria cota, então listar mais de um aumenta a capacidade.

const TIMEOUT_MS = 45000;

/** Padrão: modelos com plano gratuito. Confira os IDs atuais no AI Studio / console do Groq. */
const DEFAULT_PROVIDERS = 'gemini:gemini-3.8-flash,gemini:gemini-3.5-flash-lite,groq:openai/gpt-oss-120b';

type Request = { system: string; user: string; schema: Record<string, unknown> };
type Call = (model: string, req: Request) => Promise<unknown>;

/** Falha que justifica tentar o próximo provedor. */
export class ProviderError extends Error {
  constructor(
    message: string,
    readonly rateLimited = false,
  ) {
    super(message);
  }
}

async function post(url: string, headers: Record<string, string>, body: unknown): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    throw new ProviderError(`falha de rede: ${(e as Error).message}`);
  }
  if (!res.ok) {
    const detail = (await res.text().catch(() => '')).slice(0, 300);
    throw new ProviderError(`HTTP ${res.status}: ${detail}`, res.status === 429);
  }
  return res.json();
}

function parseJson(text: unknown): unknown {
  if (typeof text !== 'string' || !text.trim()) throw new ProviderError('resposta vazia');
  try {
    // Alguns modelos embrulham em ```json ... ```.
    return JSON.parse(text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
  } catch {
    throw new ProviderError('JSON inválido');
  }
}

const gemini: Call = async (model, req) => {
  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) throw new ProviderError('GEMINI_API_KEY ausente');
  const data = (await post(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    { 'x-goog-api-key': key },
    {
      systemInstruction: { parts: [{ text: req.system }] },
      contents: [{ role: 'user', parts: [{ text: req.user }] }],
      generationConfig: { responseMimeType: 'application/json', responseJsonSchema: req.schema, temperature: 0.2 },
    },
  )) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('');
  return parseJson(text);
};

const groq: Call = async (model, req) => {
  const key = Deno.env.get('GROQ_API_KEY');
  if (!key) throw new ProviderError('GROQ_API_KEY ausente');
  const data = (await post(
    'https://api.groq.com/openai/v1/chat/completions',
    { authorization: `Bearer ${key}` },
    {
      model,
      temperature: 0.2,
      messages: [
        { role: 'system', content: req.system },
        { role: 'user', content: req.user },
      ],
      response_format: { type: 'json_schema', json_schema: { name: 'recipe', strict: true, schema: req.schema } },
    },
  )) as { choices?: { message?: { content?: string } }[] };
  return parseJson(data.choices?.[0]?.message?.content);
};

const CALLS: Record<string, Call> = { gemini, groq };

/**
 * Chama os provedores em ordem até um devolver algo que `accept` aceite.
 * Lança ProviderError(rateLimited=true) se todos falharam por limite.
 */
export async function generate<T>(req: Request, accept: (raw: unknown) => T | null): Promise<{ value: T; provider: string }> {
  const list = (Deno.env.get('AI_PROVIDERS') || DEFAULT_PROVIDERS)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  let allRateLimited = list.length > 0;
  const failures: string[] = [];
  for (const entry of list) {
    const [name, ...rest] = entry.split(':');
    const model = rest.join(':');
    const call = CALLS[name];
    if (!call || !model) {
      failures.push(`${entry}: provedor desconhecido`);
      allRateLimited = false;
      continue;
    }
    try {
      const value = accept(await call(model, req));
      if (value) return { value, provider: entry };
      failures.push(`${entry}: formato inesperado`);
      allRateLimited = false;
    } catch (e) {
      const err = e instanceof ProviderError ? e : new ProviderError(String(e));
      if (!err.rateLimited) allRateLimited = false;
      failures.push(`${entry}: ${err.message}`);
    }
  }
  console.error('import-recipe: todos os provedores falharam', failures);
  throw new ProviderError(failures.join(' | '), allRateLimited);
}
