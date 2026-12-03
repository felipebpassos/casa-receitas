import { LayoutAnimation, Platform } from 'react-native';
import { prefersReducedMotion } from '@/hooks/useReducedMotion';

/** Itens que entram, saem ou mudam de lugar na próxima renderização deslizam em vez de pular. */
export function animateNextLayout() {
  if (Platform.OS !== 'web' && !prefersReducedMotion()) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
}
