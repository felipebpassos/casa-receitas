import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from './theme';
import { styles } from './ui';

/**
 * Aviso com "Desfazer" no rodapé de uma tela em modal. Os toasts do app ficam por baixo dos modais
 * no celular, então essas telas mostram o seu próprio. Use com `useUndo`.
 */
export function UndoBar({ title, message, onUndo, onClose }: { title: string; message?: string; onUndo: () => void; onClose: () => void }) {
  return (
    <View style={s.wrap} pointerEvents="box-none">
      <View style={s.bar} accessibilityLiveRegion="polite">
        <Pressable onPress={onClose} style={{ flex: 1, gap: 2 }} accessibilityHint="Toque para fechar">
          <Text style={s.title} numberOfLines={2}>
            {title}
          </Text>
          {message ? <Text style={styles.muted}>{message}</Text> : null}
        </Pressable>
        <Pressable onPress={onUndo} hitSlop={8} accessibilityRole="button" style={({ pressed }) => [s.action, pressed && { opacity: 0.6 }]}>
          <Text style={s.actionText}>Desfazer</Text>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: spacing.md, right: spacing.md, bottom: spacing.md, alignItems: 'center' },
  bar: {
    width: '100%',
    maxWidth: 480,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderLeftWidth: 4,
    borderLeftColor: colors.olive,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    shadowColor: '#3D342E',
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  title: { fontSize: 15, fontWeight: '700', color: colors.text },
  action: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  actionText: { fontSize: 14, fontWeight: '700', color: colors.primary },
});
