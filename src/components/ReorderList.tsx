import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState, type ReactNode } from 'react';
import { Animated, Easing, LayoutAnimation, PanResponder, Platform, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { haptic } from '@/lib/haptics';
import { colors, radius, spacing } from './theme';
import { IconButton, styles as ui } from './ui';

const useNativeDriver = Platform.OS !== 'web';
const ROW_HEIGHT = 52;
const GAP = spacing.sm;
/** Distância entre o topo de uma linha e o da próxima. */
const PITCH = ROW_HEIGHT + GAP;

/** Na web, a alça não rola a página no toque e mostra a "mãozinha" de arrastar. */
const webHandle = Platform.OS === 'web' ? ({ touchAction: 'none', cursor: 'grab', userSelect: 'none' } as unknown as ViewStyle) : null;

export type ReorderItem = {
  key: string;
  title: string;
  /** Texto curto à direita (ex.: "200 g"). */
  detail?: string;
  /** Ícone antes do título (ex.: o de preparo). */
  leading?: ReactNode;
};

/**
 * Lista para mudar a ordem: arraste pela alça (≡) ou use as setas (também para leitores de tela).
 * As linhas têm altura fixa, então o destino sai direto do deslocamento do dedo.
 * Durante o arrasto só mudam valores animados (sem re-render), para o gesto não se perder;
 * `onDragChange` avisa a tela para travar a rolagem enquanto arrasta.
 * `onMove` e `onDragChange` precisam ser estáveis (useCallback / setState).
 */
export function ReorderList({
  items,
  onMove,
  onDragChange,
}: {
  items: ReorderItem[];
  onMove: (from: number, to: number) => void;
  onDragChange?: (dragging: boolean) => void;
}) {
  const keys = items.map((i) => i.key).join('|');
  const count = items.length;
  // Deslocamento de cada linha. Recriados quando a ordem muda: tudo volta ao lugar natural.
  const shifts = useMemo(() => keys.split('|').map(() => new Animated.Value(0)), [keys]);
  // Linha erguida (por cima das outras, com sombra).
  const [active, setActive] = useState<number | null>(null);

  const responders = useMemo(
    () =>
      shifts.map((shift, from) => {
        const drag = { to: from };
        // As linhas entre a origem e o destino abrem espaço; as outras ficam no lugar.
        const makeRoom = (to: number) =>
          shifts.forEach((value, j) => {
            if (j === from) return;
            const target = from < to && j > from && j <= to ? -PITCH : to < from && j >= to && j < from ? PITCH : 0;
            Animated.timing(value, { toValue: target, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver }).start();
          });
        const drop = (commit: boolean) => {
          const to = commit ? drag.to : from;
          if (!commit) makeRoom(from);
          // Encaixa no lugar e só então reordena (a lista nova já nasce com tudo no lugar).
          Animated.timing(shift, { toValue: (to - from) * PITCH, duration: 140, easing: Easing.out(Easing.quad), useNativeDriver }).start(() => {
            setActive(null);
            onDragChange?.(false);
            if (to !== from) onMove(from, to);
          });
        };
        return PanResponder.create({
          onStartShouldSetPanResponder: () => true,
          onMoveShouldSetPanResponder: () => true,
          // A rolagem não toma o gesto no meio do arrasto.
          onPanResponderTerminationRequest: () => false,
          onPanResponderGrant: () => {
            drag.to = from;
            setActive(from);
            onDragChange?.(true);
            haptic.step();
          },
          onPanResponderMove: (_, g) => {
            // Não passa do começo nem do fim da lista.
            const dy = Math.max(-from * PITCH, Math.min((count - 1 - from) * PITCH, g.dy));
            shift.setValue(dy);
            const to = from + Math.round(dy / PITCH);
            if (to !== drag.to) {
              drag.to = to;
              haptic.tap();
              makeRoom(to);
            }
          },
          onPanResponderRelease: () => drop(true),
          onPanResponderTerminate: () => drop(false),
        });
      }),
    [shifts, count, onMove, onDragChange],
  );

  /** Setas: uma posição por toque, com animação de layout no celular. */
  const nudge = (from: number, to: number) => {
    if (to < 0 || to >= count) return;
    if (Platform.OS !== 'web') LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    haptic.tap();
    onMove(from, to);
  };

  return (
    <View>
      {items.map((item, i) => {
        const lifted = active === i;
        return (
          <Animated.View
            key={item.key}
            accessible={false}
            style={[
              s.row,
              i < count - 1 && { marginBottom: GAP },
              lifted && s.rowLifted,
              { zIndex: lifted ? 1 : 0, transform: [{ translateY: shifts[i] }] },
            ]}
          >
            <View
              {...responders[i].panHandlers}
              style={[s.handle, webHandle]}
              // Quem usa leitor de tela move pelas setas.
              importantForAccessibility="no-hide-descendants"
              accessibilityElementsHidden
            >
              <Ionicons name="reorder-three" size={24} color={lifted ? colors.primary : colors.muted} />
            </View>
            {item.leading}
            <Text style={[ui.body, { flex: 1 }]} numberOfLines={1}>
              {item.title}
            </Text>
            {!!item.detail && (
              <Text style={s.detail} numberOfLines={1}>
                {item.detail}
              </Text>
            )}
            <View style={s.arrows}>
              {i > 0 ? (
                <IconButton name="chevron-up" size={20} label={`Mover ${item.title} para cima (posição ${i + 1} de ${count})`} onPress={() => nudge(i, i - 1)} />
              ) : (
                <View style={s.arrowSpace} />
              )}
              {i < count - 1 ? (
                <IconButton name="chevron-down" size={20} label={`Mover ${item.title} para baixo (posição ${i + 1} de ${count})`} onPress={() => nudge(i, i + 1)} />
              ) : (
                <View style={s.arrowSpace} />
              )}
            </View>
          </Animated.View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingRight: spacing.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  rowLifted: {
    borderColor: colors.primary,
    shadowColor: '#3D342E',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  // Área de toque da alça: a altura toda da linha.
  handle: { height: '100%', paddingLeft: spacing.md, paddingRight: spacing.xs, justifyContent: 'center' },
  detail: { fontSize: 14, fontWeight: '600', color: colors.muted, maxWidth: 110 },
  arrows: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginLeft: spacing.xs },
  arrowSpace: { width: 20 },
});
