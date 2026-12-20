import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { addDays, periodRelativeLabel, periodStart, rangeLabel, weekStartOf } from '@/lib/dates';
import { colors, radius, spacing } from './theme';
import { IconButton, styles } from './ui';
import { WeekCalendar } from './WeekCalendar';

/**
 * Período de 7 dias a partir de `start`. Começa hoje (hoje primeiro e os próximos embaixo);
 * as setas andam 7 dias e o título abre o calendário do mês para pular para outra semana
 * (a semana de hoje volta a começar hoje). `markedDates`: dias com receitas planejadas (pontinho no calendário).
 */
export function WeekNavigator({
  start,
  onChange,
  markedDates,
}: {
  start: string;
  onChange: (start: string) => void;
  markedDates?: ReadonlySet<string>;
}) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const label = periodRelativeLabel(start);
  const range = rangeLabel(start, addDays(start, 6));
  const go = (next: string) => onChange(periodStart(next));
  return (
    <View style={[styles.row, { justifyContent: 'space-between', paddingVertical: spacing.sm }]}>
      <IconButton name="chevron-back" label="7 dias antes" color={colors.primary} size={26} onPress={() => go(addDays(start, -7))} />
      <View style={{ alignItems: 'center', gap: 4 }}>
        {/* Pílula com ícone e setinha para baixo: deixa claro que abre o calendário. */}
        <Pressable
          onPress={() => setCalendarOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`${label}, de ${range}. Escolher no calendário`}
          hitSlop={8}
          style={({ pressed }) => [local.pill, pressed && { backgroundColor: colors.primaryLight }]}
        >
          <Ionicons name="calendar-outline" size={16} color={colors.primary} />
          <Text style={styles.subtitle}>{label}</Text>
          <Ionicons name="chevron-down" size={16} color={colors.primary} />
        </Pressable>
        <Text style={styles.muted}>{range}</Text>
      </View>
      <IconButton name="chevron-forward" label="7 dias depois" color={colors.primary} size={26} onPress={() => go(addDays(start, 7))} />

      <WeekCalendar
        visible={calendarOpen}
        weekStart={weekStartOf(start)}
        markedDates={markedDates}
        onSelect={(week) => {
          setCalendarOpen(false);
          go(week);
        }}
        onClose={() => setCalendarOpen(false)}
      />
    </View>
  );
}

const local = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
});
