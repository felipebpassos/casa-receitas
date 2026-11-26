// Links do sistema que abrem o app. Conteúdo compartilhado de outro app (YouTube, TikTok,
// Instagram...) chega com o host "expo-sharing" e vai para a importação com IA.
// Qualquer outro link segue como está (ex.: volta do login com Google).

const SHARE_HOST = 'expo-sharing';

export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    if (new URL(path).hostname === SHARE_HOST) return '/recipe/import?mode=social&shared=1';
  } catch {
    // caminho relativo: não é compartilhamento
  }
  return path;
}
