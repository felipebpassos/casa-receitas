import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

/** Já viu (ou pulou) o onboarding neste celular. Vale para qualquer conta. */
const SEEN_KEY = 'receitas-de-casa:onboarding:v1';

/**
 * Onboarding de quem acabou de instalar: aparece uma vez, só quando `eligible`
 * (ex.: caderno vazio, para quem já usa o app não ver depois de atualizar).
 * `done` guarda que já viu: não aparece de novo. `settled`: já se sabe se aparece (leu o celular).
 */
export function useOnboarding(eligible: boolean) {
  // null: ainda lendo do celular.
  const [seen, setSeen] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(SEEN_KEY)
      .then((v) => !cancelled && setSeen(v === '1'))
      // Sem conseguir ler, não insiste: melhor não mostrar do que mostrar toda vez.
      .catch(() => !cancelled && setSeen(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const done = useCallback(() => {
    setSeen(true);
    AsyncStorage.setItem(SEEN_KEY, '1').catch(() => undefined);
  }, []);

  return { visible: eligible && seen === false, settled: seen !== null, done };
}
