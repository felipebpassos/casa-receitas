// Busca o texto de um post (descrição do YouTube, legenda do TikTok).
// Instagram não tem um jeito oficial: o texto vem do usuário.

export type Platform = 'youtube' | 'instagram' | 'tiktok' | 'facebook' | 'pinterest' | 'site';

export type SourceText = { platform: Platform; url: string; title: string | null; text: string | null };

const TIMEOUT_MS = 8000;

export function platformOf(url: URL): Platform {
  const h = url.hostname.toLowerCase();
  if (/(^|\.)(youtube\.com|youtu\.be)$/.test(h)) return 'youtube';
  if (/(^|\.)instagram\.com$/.test(h)) return 'instagram';
  if (/(^|\.)tiktok\.com$/.test(h)) return 'tiktok';
  if (/(^|\.)(facebook\.com|fb\.watch)$/.test(h)) return 'facebook';
  if (/(^|\.)(pinterest\.[a-z.]+|pin\.it)$/.test(h)) return 'pinterest';
  return 'site';
}

export function parseUrl(raw: string | undefined | null): URL | null {
  let text = (raw ?? '').trim();
  if (!text) return null;
  if (!/^https?:\/\//i.test(text)) text = `https://${text}`;
  try {
    const url = new URL(text);
    return url.hostname.includes('.') ? url : null;
  } catch {
    return null;
  }
}

async function getJson(url: string): Promise<unknown | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { accept: 'application/json' } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/** Id do vídeo em youtube.com/watch?v=, youtu.be/, /shorts/, /live/, /embed/. */
export function youtubeId(url: URL): string | null {
  if (url.hostname.endsWith('youtu.be')) return url.pathname.split('/')[1] || null;
  const v = url.searchParams.get('v');
  if (v) return v;
  const m = url.pathname.match(/^\/(shorts|live|embed)\/([^/?#]+)/);
  return m?.[2] ?? null;
}

async function fromYoutube(url: URL): Promise<{ title: string | null; text: string | null }> {
  const id = youtubeId(url);
  const key = Deno.env.get('YOUTUBE_API_KEY');
  if (id && key) {
    const data = (await getJson(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${encodeURIComponent(id)}&key=${encodeURIComponent(key)}`,
    )) as { items?: { snippet?: { title?: string; description?: string } }[] } | null;
    const snippet = data?.items?.[0]?.snippet;
    if (snippet) return { title: snippet.title ?? null, text: snippet.description ?? null };
  }
  // Sem chave (ou falhou): só o título, pelo oEmbed público.
  const o = (await getJson(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url.toString())}`)) as { title?: string } | null;
  return { title: o?.title ?? null, text: null };
}

async function fromTiktok(url: URL): Promise<{ title: string | null; text: string | null }> {
  const oembed = async (u: string) =>
    (await getJson(`https://www.tiktok.com/oembed?url=${encodeURIComponent(u)}`)) as { title?: string } | null;
  let o = await oembed(url.toString());
  if (!o?.title) {
    // Links curtos (vm.tiktok.com/...) redirecionam para o vídeo.
    try {
      const res = await fetch(url.toString(), { redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT_MS) });
      await res.body?.cancel();
      if (res.url && res.url !== url.toString()) o = await oembed(res.url);
    } catch {
      // segue sem texto
    }
  }
  // No TikTok o "title" do oEmbed é a legenda do vídeo.
  return { title: null, text: o?.title ?? null };
}

export async function fetchSourceText(url: URL): Promise<SourceText> {
  const platform = platformOf(url);
  const found =
    platform === 'youtube' ? await fromYoutube(url) : platform === 'tiktok' ? await fromTiktok(url) : { title: null, text: null };
  return { platform, url: url.toString(), ...found };
}
