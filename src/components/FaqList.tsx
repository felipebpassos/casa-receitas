import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { animateNextLayout } from '@/lib/layoutAnimation';
import { colors, radius, spacing } from './theme';
import { styles } from './ui';

export type FaqItem = { question: string; answer: string };

/** Dúvidas em acordeão: tocar na pergunta abre a resposta (uma aberta por vez). */
export function FaqList({ items }: { items: FaqItem[] }) {
  const [open, setOpen] = useState<number | null>(null);

  const toggle = (i: number) => {
    animateNextLayout();
    setOpen((current) => (current === i ? null : i));
  };

  return (
    <View style={[styles.card, s.card]}>
      {items.map((item, i) => {
        const expanded = open === i;
        return (
          <View key={item.question}>
            {i > 0 && <View style={styles.separator} />}
            <Pressable
              onPress={() => toggle(i)}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              style={({ pressed }) => [s.question, pressed && { backgroundColor: colors.surface }]}
            >
              <Text style={s.questionText}>{item.question}</Text>
              <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
            </Pressable>
            {expanded && <Text style={s.answer}>{item.answer}</Text>}
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  card: { padding: 0, overflow: 'hidden', borderRadius: radius.lg },
  question: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  questionText: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.text },
  answer: { fontSize: 14, lineHeight: 21, color: colors.muted, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
});
