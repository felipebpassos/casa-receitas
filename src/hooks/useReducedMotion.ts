import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';

// "Reduzir movimento" do sistema: lido ao abrir o app e atualizado quando a pessoa muda.
// Com ele ligado, as animações decorativas (entradas, piscadas, pulsos) ficam paradas.
let reduced = false;
const listeners = new Set<() => void>();
const update = (value: boolean) => {
  reduced = value;
  listeners.forEach((listener) => listener());
};
AccessibilityInfo.isReduceMotionEnabled().then(update, () => undefined);
AccessibilityInfo.addEventListener('reduceMotionChanged', update);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Valor atual, para decidir na hora de começar uma animação. */
export const prefersReducedMotion = () => reduced;

/** O mesmo, como estado: liga e desliga animações contínuas quando a preferência muda. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, prefersReducedMotion, prefersReducedMotion);
}
