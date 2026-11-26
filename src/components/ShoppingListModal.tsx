import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useFormValidation } from '@/hooks/useFormValidation';
import { useShoppingList } from '@/hooks/useShoppingList';
import { weekdayName, weekLabel } from '@/lib/dates';
import { formatQuantity, shoppingListText, UNITS, type IngredientUse, type ListExtra, type ShoppingItem } from '@/lib/shopping';
import { extraSchema, parseQuantity } from '@/lib/validation';
import { BottomSheetModal } from './BottomSheetModal';
import { ModalScreen } from './ModalScreen';
import { KindIcon } from './RecipeKind';
import { colors, fonts, spacing } from './theme';
import { Button, Checkbox, ChipSelect, FieldError, IconButton, Input, styles } from './ui';

type Props = {
  visible: boolean;
  onClose: () => void;
  weekStart: string;
  /** Ingredientes do plano da semana, cada um uma vez. */
  items: ShoppingItem[];
};

/**
 * Lista de compras da semana em tela cheia: só os ingredientes (sem quantidade), para riscar o que
 * já tem (ou já pegou). Tocar num ingrediente mostra onde ele é usado. Também tem itens avulsos.
 */
export function ShoppingListModal({ visible, onClose, weekStart, items }: Props) {
  const { list, setChecked, addExtra, toggleExtra, removeExtra, reset } = useShoppingList(weekStart);
  const checked = useMemo(() => new Set(list.checked), [list.checked]);
  const isChecked = (i: ShoppingItem) => checked.has(i.ingredientId);
  const toggle = (i: ShoppingItem) => setChecked([i.ingredientId], !isChecked(i));

  // Detalhe "onde é usado". O id continua guardado ao fechar, para a animação de saída ter conteúdo.
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const detail = items.find((i) => i.ingredientId === detailId) ?? null;

  const total = items.length + list.extras.length;
  const done = items.filter(isChecked).length + list.extras.filter((e) => e.checked).length;

  const title = `Lista de compras — semana de ${weekLabel(weekStart)}`;
  const shareText = shoppingListText(title, items, list);
  const share = () => Share.share({ message: shareText }).catch(() => undefined);

  return (
    <ModalScreen
      visible={visible}
      title="Lista de compras"
      subtitle={`Semana de ${weekLabel(weekStart)}`}
      onClose={onClose}
      actions={
        <>
          {total > 0 && <Text style={[styles.muted, done === total && { color: colors.success, fontWeight: '700' }]}>{`${done}/${total}`}</Text>}
          <IconButton name="share-outline" label="Compartilhar lista" color={shareText ? colors.primary : colors.border} onPress={shareText ? share : () => undefined} />
        </>
      }
    >
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <Text style={styles.muted}>Risque o que você já tem em casa ou já pegou no mercado. Toque num ingrediente para ver em quais receitas ele é usado.</Text>
        {items.length > 0 && (
          <View style={[styles.card, { padding: 0 }]}>
            {items.map((item, idx) => (
              <View key={item.ingredientId}>
                {idx > 0 && <View style={styles.separator} />}
                <ItemRow
                  item={item}
                  checked={isChecked(item)}
                  onToggle={() => toggle(item)}
                  onOpen={() => {
                    setDetailId(item.ingredientId);
                    setDetailOpen(true);
                  }}
                />
              </View>
            ))}
          </View>
        )}

        <Text style={[styles.label, { marginTop: spacing.sm }]}>Outros itens</Text>
        {list.extras.length > 0 && (
          <View style={[styles.card, { padding: 0 }]}>
            {list.extras.map((e, idx) => (
              <View key={e.id}>
                {idx > 0 && <View style={styles.separator} />}
                <ExtraRow extra={e} onToggle={() => toggleExtra(e.id)} onRemove={() => removeExtra(e.id)} />
              </View>
            ))}
          </View>
        )}
        <ExtraForm onAdd={addExtra} />

        {(done > 0 || list.extras.length > 0) && <ResetButton onReset={reset} />}
      </ScrollView>

      <UsesSheet
        item={detail}
        open={detailOpen}
        checked={!!detail && isChecked(detail)}
        onToggle={() => detail && toggle(detail)}
        onClose={() => setDetailOpen(false)}
      />
    </ModalScreen>
  );
}

/** Ingrediente da lista: o quadrado risca; o resto da linha abre onde ele é usado. */
function ItemRow({ item, checked, onToggle, onOpen }: { item: ShoppingItem; checked: boolean; onToggle: () => void; onOpen: () => void }) {
  return (
    <View style={[styles.row, { gap: 0 }]}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={`Riscar ${item.name}`}
        style={({ pressed }) => [local.check, pressed && { backgroundColor: colors.primaryLight }]}
      >
        <Checkbox checked={checked} />
      </Pressable>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${item.name}. Ver onde é usado`}
        style={({ pressed }) => [styles.row, local.name, pressed && { backgroundColor: colors.primaryLight }]}
      >
        <Text style={[styles.body, { flex: 1 }, checked && { textDecorationLine: 'line-through', color: colors.muted }]}>{item.name}</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.muted} />
      </Pressable>
    </View>
  );
}

/** "qua, sex" */
const dayList = (dates: string[]) => dates.map((d) => weekdayName(d).slice(0, 3).toLowerCase()).join(', ');

/** "Preparo usado em Lasanha · sex" */
function usageCaption(u: IngredientUse): string {
  const parts: string[] = [];
  if (u.partOf.length) parts.push(`${u.planned ? 'Também usado em' : 'Preparo usado em'} ${u.partOf.join(', ')}`);
  if (u.dates.length) parts.push(dayList(u.dates));
  return parts.join(' · ');
}

/** Onde o ingrediente é usado na semana: receitas e preparos, e em que dias. Sem quantidade. */
function UsesSheet({
  item,
  open,
  checked,
  onToggle,
  onClose,
}: {
  item: ShoppingItem | null;
  open: boolean;
  checked: boolean;
  onToggle: () => void;
  onClose: () => void;
}) {
  return (
    <BottomSheetModal
      visible={open && !!item}
      onClose={onClose}
      footer={
        item ? (
          <Button
            title={checked ? 'Desmarcar' : 'Riscar da lista'}
            icon={checked ? 'arrow-undo-outline' : 'checkmark'}
            variant={checked ? 'secondary' : 'primary'}
            onPress={() => {
              onToggle();
              onClose();
            }}
          />
        ) : undefined
      }
    >
      {item && (
        <>
          <View style={local.sheetHeader}>
            <Text style={[local.sheetTitle, checked && { color: colors.muted, textDecorationLine: 'line-through' }]}>{item.name}</Text>
            <Text style={styles.muted}>Aparece em</Text>
          </View>
          <View style={{ gap: spacing.md }}>
            {item.uses.map((u) => {
              const caption = usageCaption(u);
              return (
                <View key={u.recipeId} style={[styles.row, { gap: spacing.md }]}>
                  <KindIcon kind={u.kind ?? (u.planned ? 'RECIPE' : 'PREP')} size={36} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.body, { fontWeight: '600' }]} numberOfLines={2}>
                      {u.name}
                    </Text>
                    {caption ? <Text style={styles.muted}>{caption}</Text> : null}
                  </View>
                </View>
              );
            })}
          </View>
        </>
      )}
    </BottomSheetModal>
  );
}

/** Pede um segundo toque em vez de um diálogo (diálogos não abrem por cima do modal em todas as plataformas). */
function ResetButton({ onReset }: { onReset: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);

  return (
    <Button
      title={armed ? 'Toque de novo para limpar tudo' : 'Recomeçar lista'}
      icon="refresh"
      variant={armed ? 'danger' : 'dangerGhost'}
      onPress={() => {
        if (!armed) return setArmed(true);
        setArmed(false);
        onReset();
      }}
    />
  );
}

function ExtraRow({ extra, onToggle, onRemove }: { extra: ListExtra; onToggle: () => void; onRemove: () => void }) {
  const qty = formatQuantity(extra.quantity, extra.unit);
  return (
    <Pressable onPress={onToggle} accessibilityRole="checkbox" accessibilityState={{ checked: extra.checked }} style={[styles.row, { padding: spacing.md, gap: spacing.md }]}>
      <Checkbox checked={extra.checked} />
      <Text style={[styles.body, { flex: 1 }, extra.checked && { textDecorationLine: 'line-through', color: colors.muted }]}>
        {extra.name}
        {qty ? <Text style={{ fontWeight: '700' }}>{`  ${qty}`}</Text> : null}
      </Text>
      <IconButton name="close" label={`Remover ${extra.name}`} onPress={onRemove} />
    </Pressable>
  );
}

function ExtraForm({ onAdd }: { onAdd: (name: string, quantity: number | null, unit: string | null) => void }) {
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState<string | null>(null);

  const form = useFormValidation(extraSchema, { name, quantity, unit });
  const { errors } = form;

  const submit = () => {
    const result = form.check();
    if (!result.ok) return;
    const q = parseQuantity(result.value.quantity);
    onAdd(result.value.name, q, q != null ? unit : null);
    setName('');
    setQuantity('');
    setUnit(null);
    form.reset();
  };

  return (
    <View style={[styles.card, { gap: spacing.sm }]}>
      <View style={styles.row}>
        <Input
          value={name}
          onChangeText={setName}
          placeholder="Ex.: Detergente"
          style={{ flex: 1 }}
          onSubmitEditing={submit}
          returnKeyType="done"
          invalid={!!errors.name}
          maxLength={80}
        />
        <Input value={quantity} onChangeText={setQuantity} placeholder="Qtd." keyboardType="decimal-pad" style={{ width: 70 }} invalid={!!errors.quantity} />
        <IconButton name="add-circle" label="Adicionar item" color={name.trim() ? colors.primary : colors.border} size={34} onPress={submit} />
      </View>
      <FieldError message={errors.name ?? errors.quantity} />
      {quantity.trim().length > 0 && <ChipSelect options={UNITS} value={unit} onChange={setUnit} />}
    </View>
  );
}

const local = StyleSheet.create({
  check: { alignSelf: 'stretch', justifyContent: 'center', paddingLeft: spacing.md, paddingRight: spacing.sm, paddingVertical: spacing.md },
  name: { flex: 1, paddingVertical: spacing.md, paddingRight: spacing.md },
  sheetHeader: { gap: 2, paddingBottom: spacing.lg },
  sheetTitle: { fontFamily: fonts.serifSemiBold, fontSize: 22, color: colors.text },
});
