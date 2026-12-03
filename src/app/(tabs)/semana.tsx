import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState, type ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { itemCount, PantryModal } from '@/components/PantryModal';
import { RecipePicker } from '@/components/RecipePicker';
import { ShoppingListModal } from '@/components/ShoppingListModal';
import { colors, radius, spacing } from '@/components/theme';
import { Chip, IconButton, styles } from '@/components/ui';
import { WeekNavigator } from '@/components/WeekNavigator';
import { useData } from '@/context/DataProvider';
import { usePantry } from '@/context/PantryProvider';
import { useShoppingList } from '@/hooks/useShoppingList';
import { addDays, formatShort, today, weekDays, weekStartOf, weekdayName } from '@/lib/dates';
import { readyPrepsUsed, shoppingItems } from '@/lib/shopping';

export default function WeekScreen() {
  const data = useData();
  const [weekStart, setWeekStart] = useState(() => weekStartOf(today()));
  const [pickingFor, setPickingFor] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [pantryOpen, setPantryOpen] = useState(false);
  const pantry = usePantry();
  const shopping = useShoppingList(weekStart);

  const weekEnd = addDays(weekStart, 6);
  const plans = useMemo(() => data.mealPlans.filter((p) => p.date >= weekStart && p.date <= weekEnd), [data.mealPlans, weekStart, weekEnd]);
  const planned = useMemo(() => plans.map((p) => ({ recipeId: p.recipeId, date: p.date })), [plans]);
  const items = useMemo(() => shoppingItems(planned, data.needsContext, pantry.preps), [planned, data.needsContext, pantry.preps]);
  const readyPreps = useMemo(() => readyPrepsUsed(planned, data.needsContext, pantry.preps), [planned, data.needsContext, pantry.preps]);

  // Resumo da lista: riscado = tem em casa (ingrediente na despensa, preparo pronto ou avulso marcado).
  const listTotal = items.length + readyPreps.length;
  const total = listTotal + shopping.extras.length;
  const missing = items.filter((i) => !pantry.ingredients.has(i.ingredientId)).length + shopping.extras.filter((e) => !e.checked).length;
  const listCaption = listTotal === 0 ? 'Adicione receitas aos dias para gerar a lista' : `${itemCount(total)} · ${missing ? `${missing === 1 ? 'falta' : 'faltam'} ${missing}` : 'nada falta'}`;
  // Só o que ainda existe (preparo apagado ou ingrediente fora do catálogo não conta).
  const pantryCount =
    data.catalog.filter((i) => pantry.ingredients.has(i.id)).length + data.recipes.filter((r) => r.kind === 'PREP' && pantry.preps.has(r.id)).length;
  // Dias com receitas planejadas (de qualquer semana): pontinho no calendário.
  const plannedDates = useMemo(() => new Set(data.mealPlans.map((p) => p.date)), [data.mealPlans]);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 96 }} keyboardShouldPersistTaps="handled">
        <WeekNavigator weekStart={weekStart} onChange={setWeekStart} markedDates={plannedDates} />

        {/* Plano da semana */}
        <View style={[styles.card, { padding: 0 }]}>
          {weekDays(weekStart).map((date, idx) => {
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

        {/* Cozinha: lista de compras da semana e despensa (o que tem em casa). */}
        <View style={[styles.card, { padding: 0, marginTop: spacing.sm }]}>
          <KitchenRow
            icon="cart-outline"
            title="Lista de compras"
            caption={listCaption}
            disabled={listTotal === 0}
            onPress={() => setListOpen(true)}
          />
          <View style={styles.separator} />
          <KitchenRow
            icon="basket-outline"
            title="Despensa"
            caption={pantryCount ? `${itemCount(pantryCount)} em casa` : 'Marque o que você tem em casa'}
            onPress={() => setPantryOpen(true)}
          />
        </View>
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

      <ShoppingListModal
        visible={listOpen}
        onClose={() => setListOpen(false)}
        weekStart={weekStart}
        items={items}
        readyPreps={readyPreps}
        shopping={shopping}
      />
      <PantryModal visible={pantryOpen} onClose={() => setPantryOpen(false)} />
    </View>
  );
}

function KitchenRow({
  icon,
  title,
  caption,
  disabled,
  onPress,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  caption: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={`${title}. ${caption}`}
      style={({ pressed }) => [styles.row, { gap: spacing.md, padding: spacing.md }, pressed && { backgroundColor: colors.primaryLight }]}
    >
      <View style={[local.icon, disabled && { backgroundColor: colors.surface }]}>
        <Ionicons name={icon} size={20} color={disabled ? colors.muted : colors.primary} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.body, { fontWeight: '700' }, disabled && { color: colors.muted }]}>{title}</Text>
        <Text style={styles.muted}>{caption}</Text>
      </View>
      {!disabled && <Ionicons name="chevron-forward" size={18} color={colors.muted} />}
    </Pressable>
  );
}

const local = StyleSheet.create({
  icon: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
});
