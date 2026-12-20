import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useData } from '@/context/DataProvider';
import { useShoppingList } from '@/context/ShoppingListProvider';
import { addDays, formatShort, rangeLabel, today, weekStartOf, weekdayName } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { Dialog, dialogActionStyle, waitsForDismiss } from './Dialog';
import { MonthCalendar } from './MonthCalendar';
import { colors, radius, spacing } from './theme';
import { Button, styles } from './ui';

/** De hoje até domingo, o último dia desta semana. */
const defaultRange = () => {
  const t = today();
  return { start: t, end: addDays(weekStartOf(t), 6) };
};

type Which = 'start' | 'end';

/** "dom, 20/12" (com o ano quando não é o deste ano: "sex, 01/01/2027"). */
function dayLabel(iso: string): string {
  const year = iso.slice(0, 4);
  const short = `${weekdayName(iso).slice(0, 3).toLowerCase()}, ${formatShort(iso)}`;
  return year === today().slice(0, 4) ? short : `${short}/${year}`;
}

/**
 * Diálogo para gerar a lista de compras: o período (De / Até), já preenchido de hoje até o fim desta
 * semana. Tocar numa data mostra o calendário no lugar dos campos (no mesmo diálogo, sem abrir outro
 * modal); tocar num dia escolhe e volta. Vale qualquer dia, inclusive passado. Os ingredientes das
 * receitas planejadas no período entram na lista. Gerar descarta a lista em andamento (se houver);
 * `onGenerated` roda depois que o diálogo sai da tela, a hora de abrir a lista (no iPhone, ela não
 * abriria com o diálogo ainda saindo).
 */
export function NewShoppingListDialog({ visible, onClose, onGenerated }: { visible: boolean; onClose: () => void; onGenerated: () => void }) {
  const { mealPlans } = useData();
  const shopping = useShoppingList();
  const [range, setRange] = useState(defaultRange);
  /** Data sendo escolhida no calendário (null: mostra os campos). */
  const [editing, setEditing] = useState<Which | null>(null);
  // A cada abertura, volta para as datas padrão (hoje pode ter mudado).
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setRange(defaultRange());
      setEditing(null);
    }
  }

  const marked = useMemo(() => new Set(mealPlans.map((p) => p.date)), [mealPlans]);
  const recipeCount = mealPlans.filter((p) => p.date >= range.start && p.date <= range.end).length;

  /** O período nunca fica invertido: o outro lado acompanha a data escolhida. */
  const pick = (which: Which, date: string) => {
    haptic.tap();
    setRange((r) =>
      which === 'start' ? { start: date, end: date > r.end ? date : r.end } : { start: date < r.start ? date : r.start, end: date },
    );
    setEditing(null);
  };

  const generated = useRef(false);
  const hidden = () => {
    if (!generated.current) return;
    generated.current = false;
    onGenerated();
  };
  const generate = () => {
    if (!recipeCount) return;
    haptic.tap();
    shopping.start(range.start, range.end);
    generated.current = true;
    onClose();
    if (!waitsForDismiss) hidden();
  };

  const dateButton = (which: Which, label: string, a11yLabel: string) => (
    <View style={{ flex: 1, gap: spacing.xs }}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        onPress={() => setEditing(which)}
        accessibilityRole="button"
        accessibilityLabel={`${a11yLabel}: ${weekdayName(range[which])}, ${formatShort(range[which])}. Trocar`}
        style={({ pressed }) => [s.date, pressed && { backgroundColor: colors.primaryLight }]}
      >
        <Ionicons name="calendar-outline" size={18} color={colors.primary} />
        <Text style={s.dateText} numberOfLines={1}>
          {dayLabel(range[which])}
        </Text>
      </Pressable>
    </View>
  );

  return (
    <Dialog
      visible={visible}
      icon="cart-outline"
      title="Escolha o período"
      message={editing ? undefined : 'A lista junta os ingredientes das receitas que você planejou para esses dias.'}
      closeButton
      cancelLabel="Fechar"
      onCancel={onClose}
      onDismiss={hidden}
      actions={
        editing ? (
          <Button title="Voltar" icon="arrow-back" variant="neutral" onPress={() => setEditing(null)} style={dialogActionStyle} />
        ) : (
          <Button title="Gerar lista" icon="cart-outline" onPress={generate} disabled={recipeCount === 0} style={dialogActionStyle} />
        )
      }
    >
      {editing ? (
        <View style={{ gap: spacing.sm }}>
          <Text style={[styles.label, { textAlign: 'center' }]}>{editing === 'start' ? 'De qual dia?' : 'Até qual dia?'}</Text>
          <MonthCalendar value={range[editing]} range={range} markedDates={marked} onSelect={(d) => pick(editing, d)} />
        </View>
      ) : (
        <>
          <View style={[styles.row, { alignItems: 'flex-start', gap: spacing.md }]}>
            {dateButton('start', 'De', 'Data inicial')}
            {dateButton('end', 'Até', 'Data final')}
          </View>
          <Text
            style={[styles.muted, { textAlign: 'center', marginTop: spacing.md }, recipeCount === 0 && { color: colors.warning, fontWeight: '600' }]}
            accessibilityLiveRegion="polite"
          >
            {recipeCount === 0
              ? 'Nenhuma receita planejada nesses dias.'
              : `${recipeCount === 1 ? '1 receita planejada' : `${recipeCount} receitas planejadas`} ${
                  range.start === range.end ? `em ${formatShort(range.start)}` : `de ${rangeLabel(range.start, range.end)}`
                }`}
          </Text>
        </>
      )}
    </Dialog>
  );
}

const s = StyleSheet.create({
  date: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  dateText: { flex: 1, fontSize: 15, color: colors.text },
});
