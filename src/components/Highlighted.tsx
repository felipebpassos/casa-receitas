import { Text } from 'react-native';
import { normalizeSearch } from '@/lib/shopping';

/**
 * Nome com o trecho buscado em negrito, para usar dentro de um `<Text>` (resultados de busca).
 * Acha a posição sem acentos, maiúsculas e hífens; sem busca ou sem achar, mostra o texto puro.
 */
export function Highlighted({ text, query }: { text: string; query: string }) {
  const n = normalizeSearch(text);
  const q = normalizeSearch(query);
  const at = q ? n.indexOf(q) : -1;
  // A posição só vale se normalizar não mudou o tamanho (ex.: espaços repetidos).
  if (at < 0 || n.length !== text.length) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <Text style={{ fontWeight: '700' }}>{text.slice(at, at + q.length)}</Text>
      {text.slice(at + q.length)}
    </>
  );
}
