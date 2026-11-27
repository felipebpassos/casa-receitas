import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { addDays, addMonths, monthLabel, monthWeeks, startOfMonth, today, weekDays, weekLabel, weekStartOf } from '@/lib/dates';
import { BottomSheetModal } from './BottomSheetModal';
import { colors, fonts, radius, spacing } from './theme';
import { Button, IconButton, styles } from './ui';

const WEEKDAY_SHORT = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];

/**
 * Calendário do mês para escolher uma semana: tocar em qualquer linha escolhe a semana inteira.
 * Dias com receitas planejadas (`markedDates`) ganham um pontinho.
 */
export function WeekCalendar({
  visible,
  weekStart,
  markedDates,
  onSelect,
  onClose,
}: {
  visible: boolean;
  /** Semana escolhida agora (segunda-feira). */
  weekStart: string;
  markedDates?: ReadonlySet<string>;
  onSelect: (weekStart: string) => void;
  onClose: () => void;
}) {
  const current = weekStartOf(today());
  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      footer={
        weekStart !== current ? (
          <Button title="Ir para semana atual" icon="today-outline" variant="ghost" onPress={() => onSelect(current)} />
        ) : undefined
      }
    >
      <MonthGrid weekStart={weekStart} markedDates={markedDates} onSelect={onSelect} />
    </BottomSheetModal>
  );
}

function MonthGrid({ weekStart, markedDates, onSelect }: { weekStart: string; markedDates?: ReadonlySet<string>; onSelect: (weekStart: string) => void }) {
  // O painel desmonta ao fechar: a cada abertura começa no mês da semana escolhida
  // (o da quinta-feira, quando a semana passa por dois meses).
  const [month, setMonth] = useState(() => startOfMonth(addDays(weekStart, 3)));
  const todayIso = today();
  return (
    <View style={{ gap: spacing.xs }}>
      {/* « ano anterior · ‹ mês anterior · mês · próximo mês › · próximo ano » */}
      <View style={[styles.row, s.header]}>
        <YearButton direction={-1} onPress={() => setMonth((m) => addMonths(m, -12))} />
        <IconButton name="chevron-back" label="Mês anterior" color={colors.primary} onPress={() => setMonth((m) => addMonths(m, -1))} />
        <Text style={s.month}>{monthLabel(month)}</Text>
        <IconButton name="chevron-forward" label="Próximo mês" color={colors.primary} onPress={() => setMonth((m) => addMonths(m, 1))} />
        <YearButton direction={1} onPress={() => setMonth((m) => addMonths(m, 12))} />
      </View>

      <View style={s.row}>
        {WEEKDAY_SHORT.map((d) => (
          <Text key={d} style={s.weekday}>
            {d}
          </Text>
        ))}
      </View>

      {monthWeeks(month).map((week) => {
        const selected = week === weekStart;
        const days = weekDays(week);
        const planned = days.some((d) => markedDates?.has(d));
        return (
          <Pressable
            key={week}
            onPress={() => onSelect(week)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`Semana de ${weekLabel(week)}${planned ? ', com receitas planejadas' : ''}`}
            style={({ pressed }) => [s.row, s.week, selected && s.weekSelected, pressed && !selected && { backgroundColor: colors.surface }]}
          >
            {days.map((d) => {
              const inMonth = d.slice(0, 7) === month.slice(0, 7);
              return (
                <View key={d} style={s.day}>
                  <View style={[s.number, d === todayIso && s.today]}>
                    <Text style={[s.dayText, !inMonth && s.outside, selected && s.dayTextSelected]}>{Number(d.slice(8))}</Text>
                  </View>
                  <View style={[s.dot, markedDates?.has(d) && { backgroundColor: colors.primary }]} />
                </View>
              );
            })}
          </Pressable>
        );
      })}
    </View>
  );
}

/** « e »: pula um ano (mesmo tamanho e área de toque das setas de mês). */
function YearButton({ direction, onPress }: { direction: 1 | -1; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={direction < 0 ? 'Ano anterior' : 'Próximo ano'}
      style={({ pressed }) => [s.yearButton, pressed && { opacity: 0.5 }]}
    >
      <MaterialCommunityIcons name={direction < 0 ? 'chevron-double-left' : 'chevron-double-right'} size={24} color={colors.primary} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  // Respiro em volta da linha do mês (abaixo da alça do painel e antes dos dias da semana).
  header: { paddingTop: spacing.md, paddingBottom: spacing.lg },
  month: { flex: 1, textAlign: 'center', fontFamily: fonts.serifSemiBold, fontSize: 18, color: colors.text },
  yearButton: { paddingHorizontal: spacing.xs },
  row: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '600', color: colors.muted, textTransform: 'uppercase' },
  week: { borderRadius: radius.md, paddingVertical: 4 },
  weekSelected: { backgroundColor: colors.primaryLight },
  day: { flex: 1, alignItems: 'center', gap: 2 },
  number: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  today: { borderColor: colors.primary },
  dayText: { fontSize: 15, color: colors.text },
  dayTextSelected: { color: colors.primary, fontWeight: '700' },
  outside: { color: colors.muted, opacity: 0.5 },
  dot: { width: 5, height: 5, borderRadius: 3 },
});
