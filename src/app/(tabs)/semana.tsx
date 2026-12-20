import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { confirm } from '@/components/ConfirmDialog';
import { ContinueListButton } from '@/components/ContinueListButton';
import { NewShoppingListDialog } from '@/components/NewShoppingList';
import { RecipePicker } from '@/components/RecipePicker';
import { ShoppingListModal } from '@/components/ShoppingListModal';
import { colors, spacing } from '@/components/theme';
import { Button, Chip, IconButton, styles } from '@/components/ui';
import { WeekNavigator } from '@/components/WeekNavigator';
import { useData } from '@/context/DataProvider';
import { useShoppingList } from '@/context/ShoppingListProvider';
import { addDays, formatShort, periodStart, rangeLabel, today, weekDays, weekdayName } from '@/lib/dates';

export default function WeekScreen() {
  const data = useData();
  // 7 dias a partir de hoje: hoje primeiro e os próximos embaixo.
  const [start, setStart] = useState(() => today());
  // A aba fica montada: voltando a ela (ex.: no dia seguinte), o período que passa por hoje volta a começar hoje.
  useFocusEffect(useCallback(() => setStart((s) => periodStart(s)), []));
  const [pickingFor, setPickingFor] = useState<string | null>(null);
  const [choosingDays, setChoosingDays] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const shopping = useShoppingList();

  const end = addDays(start, 6);
  const plans = useMemo(() => data.mealPlans.filter((p) => p.date >= start && p.date <= end), [data.mealPlans, start, end]);
  // Dias com receitas planejadas (de qualquer semana): pontinho no calendário.
  const plannedDates = useMemo(() => new Set(data.mealPlans.map((p) => p.date)), [data.mealPlans]);
  const hasPlans = data.mealPlans.length > 0;

  /** Gerar lista: com uma em andamento, pergunta antes (a atual será descartada); depois escolhe os dias. */
  const generateList = () => {
    const current = shopping.list;
    if (!current) return setChoosingDays(true);
    confirm({
      title: 'Gerar uma nova lista?',
      message: `Você tem uma lista de compras em andamento (${rangeLabel(current.start, current.end)}). Ao gerar uma nova, ela será descartada.`,
      confirmText: 'Gerar nova',
      destructive: true,
      icon: 'cart-outline',
      // Só depois que o diálogo sai: no iPhone, o próximo não abriria enquanto ele ainda está na tela.
      afterConfirm: () => setChoosingDays(true),
    });
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 96 }} keyboardShouldPersistTaps="handled">
        <WeekNavigator start={start} onChange={setStart} markedDates={plannedDates} />

        {/* Plano dos 7 dias */}
        <View style={[styles.card, { padding: 0 }]}>
          {weekDays(start).map((date, idx) => {
            const dayPlans = plans.filter((p) => p.date === date);
            const isToday = date === today();
            return (
              <View key={date}>
                {idx > 0 && <View style={styles.separator} />}
                <View style={[styles.row, { padding: spacing.md, alignItems: 'flex-start' }]}>
                  <View style={{ width: 64 }}>
                    <Text style={[styles.body, { fontWeight: '700' }, isToday && { color: colors.primary }]}>{weekdayName(date).slice(0, 3)}</Text>
                    <Text style={styles.muted}>{formatShort(date)}</Text>
                  </View>
                  <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, alignItems: 'center', minHeight: 32 }}>
                    {dayPlans.length === 0 && <Text style={styles.muted}>Livre</Text>}
                    {dayPlans.map((p) => {
                      const recipe = data.getRecipe(p.recipeId);
                      return (
                        <Chip
                          key={p.id}
                          label={recipe?.name ?? 'Receita removida'}
                          onPress={recipe ? () => router.push({ pathname: '/recipe/[id]', params: { id: p.recipeId } }) : undefined}
                          onRemove={() => data.removeMealPlan(p.id)}
                        />
                      );
                    })}
                  </View>
                  <IconButton name="add-circle" label={`Adicionar receita em ${weekdayName(date)}`} color={colors.primary} size={28} onPress={() => setPickingFor(date)} />
                </View>
              </View>
            );
          })}
        </View>

        <Button title="Nova lista de compras" icon="cart-outline" onPress={generateList} disabled={!hasPlans} />
        {!hasPlans && <Text style={[styles.muted, { textAlign: 'center' }]}>Adicione receitas aos dias para gerar a lista de compras.</Text>}
        {/* Lista não concluída: é por aqui que ela abre de novo. */}
        <ContinueListButton onPress={() => setListOpen(true)} />
      </ScrollView>

      <RecipePicker
        visible={!!pickingFor}
        title={pickingFor ? `${weekdayName(pickingFor)}, ${formatShort(pickingFor)}` : ''}
        onClose={() => setPickingFor(null)}
        onSelect={(recipe) => {
          const date = pickingFor!;
          setPickingFor(null);
          data.addMealPlan(date, recipe.id);
        }}
      />

      <NewShoppingListDialog visible={choosingDays} onClose={() => setChoosingDays(false)} onGenerated={() => setListOpen(true)} />

      <ShoppingListModal visible={listOpen} onClose={() => setListOpen(false)} />
    </View>
  );
}
