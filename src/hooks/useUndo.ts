import { useEffect, useState } from 'react';

const UNDO_MS = 6000;

/**
 * Aviso de "Desfazer" para a última ação: some sozinho depois de alguns segundos e ao fechar a tela
 * (`visible` false). Cada `offer` recria o aviso e o prazo, mesmo com o mesmo valor.
 */
export function useUndo<T>(visible: boolean) {
  const [state, setState] = useState<{ value: T; seq: number } | null>(null);

  useEffect(() => {
    if (!state) return;
    const t = setTimeout(() => setState(null), UNDO_MS);
    return () => clearTimeout(t);
  }, [state]);
  if (!visible && state) setState(null);

  return {
    /** A ação que ainda dá para desfazer, e `seq` para usar como `key` do aviso. */
    pending: state,
    offer: (value: T) => setState((s) => ({ value, seq: (s?.seq ?? 0) + 1 })),
    dismiss: () => setState(null),
  };
}
