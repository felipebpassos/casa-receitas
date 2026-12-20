import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { addMonths, formatShort, monthLabel, monthWeeks, startOfMonth, today, weekDays, weekdayName } from '@/lib/dates';
import { colors, fonts, spacing } from './theme';
import { IconButton, styles } from './ui';

const WEEKDAY_SHORT = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
const DAY = 34;

/**
 * Calendário do mês para escolher um dia (qualquer dia, inclusive passado). Começa no mês do dia
 * escolhido (`value`). `range`: período já escolhido, pintado de leve (o dia escolhido fica cheio).
 * Dias com receitas planejadas (`markedDates`) ganham um pontinho.
 */
export function MonthCalendar({
  value,
  range,
  markedDates,
  onSelect,
}: {
  value: string;
  range?: { start: string; end: string };
  markedDates?: ReadonlySet<string>;
  onSelect: (date: string) => void;
}) {
  const [month, setMonth] = useState(() => startOfMonth(value));
  const todayIso = today();

  return (
    <View style={{ gap: spacing.xs }}>
      <View style={[styles.row, s.header]}>
        <IconButton name="chevron-back" label="Mês anterior" color={colors.primary} onPress={() => setMonth((m) => addMonths(m, -1))} />
        <Text style={s.month}>{monthLabel(month)}</Text>
        <IconButton name="chevron-forward" label="Próximo mês" color={colors.primary} onPress={() => setMonth((m) => addMonths(m, 1))} />
      </View>

      <View style={s.row}>
        {WEEKDAY_SHORT.map((d) => (
          <Text key={d} style={s.weekday}>
            {d}
          </Text>
        ))}
      </View>

      {monthWeeks(month).map((week) => (
        <View key={week} style={s.row}>
          {weekDays(week).map((d) => {
            const inMonth = d.slice(0, 7) === month.slice(0, 7);
            const selected = d === value;
            const inRange = !!range && d >= range.start && d <= range.end;
            const planned = !!markedDates?.has(d);
            return (
              <Pressable
                key={d}
                onPress={() => onSelect(d)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${weekdayName(d)}, ${formatShort(d)}${planned ? ', com receitas planejadas' : ''}`}
                style={s.day}
              >
                {({ pressed }) => (
                  <>
                    {/* Faixa do período: metade de cada lado, para começar e terminar no meio do círculo. */}
                    <View style={s.band} pointerEvents="none">
                      <View style={[s.half, inRange && d > range!.start && s.bandOn]} />
                      <View style={[s.half, inRange && d < range!.end && s.bandOn]} />
                    </View>
                    <View style={[s.number, d === todayIso && !selected && s.today, selected && s.selected, pressed && !selected && { backgroundColor: colors.surface }]}>
                      <Text style={[s.dayText, !inMonth && !inRange && s.outside, inRange && s.dayTextInRange, selected && s.selectedText]}>
                        {Number(d.slice(8))}
                      </Text>
                    </View>
                    <View style={[s.dot, planned && { backgroundColor: colors.primary }]} />
                  </>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  header: { paddingBottom: spacing.sm },
  month: { flex: 1, textAlign: 'center', fontFamily: fonts.serifSemiBold, fontSize: 17, color: colors.text },
  row: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '600', color: colors.muted, textTransform: 'uppercase' },
  day: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 2 },
  band: { position: 'absolute', top: 2, left: 0, right: 0, height: DAY, flexDirection: 'row' },
  half: { flex: 1 },
  bandOn: { backgroundColor: colors.primaryLight },
  number: {
    width: DAY,
    height: DAY,
    borderRadius: DAY / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  today: { borderColor: colors.primary },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayText: { fontSize: 15, color: colors.text },
  dayTextInRange: { color: colors.primary, fontWeight: '700' },
  selectedText: { color: colors.onPrimary, fontWeight: '700' },
  outside: { color: colors.muted, opacity: 0.5 },
  dot: { width: 5, height: 5, borderRadius: 3 },
});
