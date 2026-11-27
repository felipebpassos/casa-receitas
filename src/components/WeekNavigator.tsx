import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { addDays, weekLabel, weekRelativeLabel } from '@/lib/dates';
import { colors, radius, spacing } from './theme';
import { IconButton, styles } from './ui';
import { WeekCalendar } from './WeekCalendar';

/**
 * Setas para a semana anterior/seguinte; o título abre o calendário do mês para pular
 * direto para outra semana. `markedDates`: dias com receitas planejadas (pontinho no calendário).
 */
export function WeekNavigator({
  weekStart,
  onChange,
  markedDates,
}: {
  weekStart: string;
  onChange: (weekStart: string) => void;
  markedDates?: ReadonlySet<string>;
}) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  return (
    <View style={[styles.row, { justifyContent: 'space-between', paddingVertical: spacing.sm }]}>
      <IconButton name="chevron-back" label="Semana anterior" color={colors.primary} size={26} onPress={() => onChange(addDays(weekStart, -7))} />
      <View style={{ alignItems: 'center', gap: 4 }}>
        {/* Pílula com ícone e setinha para baixo: deixa claro que abre o calendário. */}
        <Pressable
          onPress={() => setCalendarOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`${weekRelativeLabel(weekStart)}, semana de ${weekLabel(weekStart)}. Escolher no calendário`}
          hitSlop={8}
          style={({ pressed }) => [local.pill, pressed && { backgroundColor: colors.primaryLight }]}
        >
          <Ionicons name="calendar-outline" size={16} color={colors.primary} />
          <Text style={styles.subtitle}>{weekRelativeLabel(weekStart)}</Text>
          <Ionicons name="chevron-down" size={16} color={colors.primary} />
        </Pressable>
        <Text style={styles.muted}>Semana de {weekLabel(weekStart)}</Text>
      </View>
      <IconButton name="chevron-forward" label="Próxima semana" color={colors.primary} size={26} onPress={() => onChange(addDays(weekStart, 7))} />

      <WeekCalendar
        visible={calendarOpen}
        weekStart={weekStart}
        markedDates={markedDates}
        onSelect={(week) => {
          setCalendarOpen(false);
          onChange(week);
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
