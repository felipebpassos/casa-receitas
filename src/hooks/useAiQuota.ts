import { useEffect, useState } from 'react';
import { getAiQuota, quotaText, type AiQuota } from '@/lib/aiImport';

/** Cota de IA do mês (null enquanto carrega, para visitante ou com `enabled` falso). */
export function useAiQuota(enabled: boolean) {
  const [quota, setQuota] = useState<AiQuota | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    getAiQuota()
      .then((q) => !cancelled && setQuota(q))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [enabled]);
  const remaining = quota ? Math.max(0, quota.quota - quota.used) : null;
  // Segunda linha dos botões que gastam a cota ("Restam 12 usos este mês"), sem ponto final.
  const note = quota ? quotaText(quota).replace(/\.$/, '') : null;
  return { setQuota, outOfQuota: remaining === 0, note };
}
