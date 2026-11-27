import { Redirect } from 'expo-router';

/**
 * Aba "Mais": o toque abre o menu lateral (ver (tabs)/_layout) e nunca chega aqui.
 * Só quem abrir /mais direto pela URL (web) passa por esta rota, que leva para o início.
 */
export default function MoreScreen() {
  return <Redirect href="/" />;
}
