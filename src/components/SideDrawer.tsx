import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Modal, PanResponder, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { prefersReducedMotion } from '@/hooks/useReducedMotion';
import { colors } from './theme';

const useNativeDriver = Platform.OS !== 'web';

const open = (anim: Animated.Value) =>
  prefersReducedMotion()
    ? Animated.timing(anim, { toValue: 1, duration: 120, useNativeDriver })
    : Animated.spring(anim, { toValue: 1, useNativeDriver, friction: 11, tension: 80 });

/**
 * Painel modal que entra pela direita, com o fundo escurecido (menu "Mais").
 * Fecha tocando fora, com o voltar do Android ou arrastando para a direita; em todos os casos
 * chama `onClose`, e a animação de saída roda quando `visible` vira false.
 * `onHidden` roda quando a saída termina (ex.: abrir outro modal sem disputar a tela).
 */
export function SideDrawer({
  visible,
  onClose,
  onHidden,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  onHidden?: () => void;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const width = Math.min(320, Math.round(windowWidth * 0.82));
  const [anim] = useState(() => new Animated.Value(0));
  // Continua montado durante a animação de saída.
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  const onHiddenRef = useRef(onHidden);
  useEffect(() => {
    onHiddenRef.current = onHidden;
  });

  useEffect(() => {
    if (!mounted) return;
    if (visible) open(anim).start();
    else
      Animated.timing(anim, {
        toValue: 0,
        duration: prefersReducedMotion() ? 120 : 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver,
      }).start(({ finished }) => {
        if (!finished) return;
        setMounted(false);
        onHiddenRef.current?.();
      });
  }, [visible, mounted, anim]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => g.dx > 6 && Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderGrant: () => anim.stopAnimation(),
        onPanResponderMove: (_, g) => anim.setValue(1 - Math.max(0, g.dx) / width),
        onPanResponderRelease: (_, g) => {
          if (g.dx > Math.min(100, width * 0.3) || g.vx > 1.2) onClose();
          else open(anim).start();
        },
        onPanResponderTerminate: () => open(anim).start(),
      }),
    [anim, width, onClose],
  );

  if (!mounted) return null;

  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [width, 0], extrapolateRight: 'clamp' });

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={s.root}>
        <Animated.View style={[StyleSheet.absoluteFill, s.backdrop, { opacity: anim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Fechar menu" />
        </Animated.View>
        <Animated.View
          {...pan.panHandlers}
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
          style={[s.panel, { width, paddingTop: insets.top, paddingBottom: insets.bottom, transform: [{ translateX }] }]}
        >
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end' },
  backdrop: { backgroundColor: 'rgba(61,52,46,0.5)' },
  panel: {
    height: '100%',
    backgroundColor: colors.background,
    borderTopLeftRadius: 28,
    borderBottomLeftRadius: 28,
    overflow: 'hidden',
    shadowColor: '#3D342E',
    shadowOpacity: 0.25,
    shadowRadius: 24,
    shadowOffset: { width: -6, height: 0 },
    elevation: 24,
  },
});
