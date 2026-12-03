import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState } from 'react';
import { LayoutAnimation, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { usePantry } from '@/context/PantryProvider';
import { useFormValidation } from '@/hooks/useFormValidation';
import { prefersReducedMotion } from '@/hooks/useReducedMotion';
import type { ShoppingList } from '@/hooks/useShoppingList';
import { weekdayName, weekLabel } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { formatQuantity, shoppingListText, UNITS, type IngredientUse, type ListExtra, type ReadyPrep, type ShoppingItem } from '@/lib/shopping';
import { extraSchema, parseQuantity } from '@/lib/validation';
import { BottomSheetModal } from './BottomSheetModal';
import { ModalScreen } from './ModalScreen';
import { KindIcon } from './RecipeKind';
import { colors, fonts, radius, spacing } from './theme';
import { Button, Checkbox, ChipSelect, FieldError, IconButton, Input, styles } from './ui';

type Props = {
  visible: boolean;
  onClose: () => void;
  weekStart: string;
  /** Ingredientes do plano da semana, cada um uma vez. */
  items: ShoppingItem[];
  /** Preparos prontos (na despensa) usados nas receitas da semana: aparecem riscados. */
  readyPreps: ReadyPrep[];
  /** Itens avulsos da semana. */
  shopping: ShoppingList;
};

/** Linha da lista: um ingrediente ou um preparo pronto. Riscado = tem em casa (está na despensa). */
type Row = { kind: 'ingredient'; id: string; name: string; checked: boolean } | { kind: 'prep'; id: string; name: string; checked: true };

/** Itens mudando de lugar (riscado vai para o fim) deslizam em vez de pular. */
function animateNextLayout() {
  if (Platform.OS !== 'web' && !prefersReducedMotion()) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
}

/**
 * Lista de compras da semana em tela cheia: só os ingredientes (sem quantidade). Riscar é marcar
 * na despensa (tem em casa ou já comprou) e vale para as próximas semanas; os riscados vão para o fim.
 * Preparos prontos da despensa aparecem riscados, no lugar dos ingredientes deles.
 * Tocar num item mostra onde ele é usado. Também tem itens avulsos.
 */
export function ShoppingListModal({ visible, onClose, weekStart, items, readyPreps, shopping }: Props) {
  const pantry = usePantry();
  const { extras, addExtra, toggleExtra, removeExtra } = shopping;

  // A faltar primeiro (ordem alfabética), depois os riscados, ingredientes e preparos juntos.
  const rows = useMemo<Row[]>(() => {
    const ingredients: Row[] = items.map((i) => ({ kind: 'ingredient', id: i.ingredientId, name: i.name, checked: pantry.ingredients.has(i.ingredientId) }));
    const preps: Row[] = readyPreps.map((p) => ({ kind: 'prep', id: p.recipeId, name: p.name, checked: true }));
    const done = [...ingredients.filter((r) => r.checked), ...preps].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    return [...ingredients.filter((r) => !r.checked), ...done];
  }, [items, readyPreps, pantry.ingredients]);

  // Desmarcar um preparo tira ele da lista (os ingredientes dele voltam): dá para desfazer.
  const [undo, setUndo] = useState<{ id: string; name: string; seq: number } | null>(null);
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 6000);
    return () => clearTimeout(t);
  }, [undo]);
  if (!visible && undo) setUndo(null);

  const toggle = (row: Row) => {
    haptic.tap();
    animateNextLayout();
    if (row.kind === 'ingredient') return pantry.setIngredient(row.id, !row.checked);
    pantry.setPrep(row.id, false);
    // `seq` recria o aviso (e o prazo) a cada preparo desmarcado.
    setUndo((u) => ({ id: row.id, name: row.name, seq: (u?.seq ?? 0) + 1 }));
  };
  const undoPrep = () => {
    if (!undo) return;
    animateNextLayout();
    pantry.setPrep(undo.id, true);
    setUndo(null);
  };

  // Detalhe "onde é usado". O item continua guardado ao fechar, para a animação de saída ter conteúdo.
  const [detailKey, setDetailKey] = useState<{ kind: Row['kind']; id: string } | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const detailRow = detailKey ? rows.find((r) => r.kind === detailKey.kind && r.id === detailKey.id) ?? null : null;

  const total = rows.length + extras.length;
  const done = rows.filter((r) => r.checked).length + extras.filter((e) => e.checked).length;

  const title = `Lista de compras — semana de ${weekLabel(weekStart)}`;
  const shareText = shoppingListText(title, items, pantry.ingredients, extras);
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
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 96 }} keyboardShouldPersistTaps="handled">
        <Text style={styles.muted}>
          Risque o que você já tem em casa ou já pegou no mercado: fica guardado na despensa para as próximas semanas. Toque num item para ver em quais receitas ele é usado.
        </Text>
        {rows.length > 0 && (
          <View style={[styles.card, { padding: 0 }]}>
            {rows.map((row, idx) => (
              <View key={`${row.kind}:${row.id}`}>
                {idx > 0 && <View style={styles.separator} />}
                <ItemRow
                  row={row}
                  onToggle={() => toggle(row)}
                  onOpen={() => {
                    setDetailKey({ kind: row.kind, id: row.id });
                    setDetailOpen(true);
                  }}
                />
              </View>
            ))}
          </View>
        )}

        <Text style={[styles.label, { marginTop: spacing.sm }]}>Outros itens</Text>
        {extras.length > 0 && (
          <View style={[styles.card, { padding: 0 }]}>
            {extras.map((e, idx) => (
              <View key={e.id}>
                {idx > 0 && <View style={styles.separator} />}
                <ExtraRow extra={e} onToggle={() => toggleExtra(e.id)} onRemove={() => removeExtra(e.id)} />
              </View>
            ))}
          </View>
        )}
        <ExtraForm onAdd={addExtra} />
      </ScrollView>

      {undo && <UndoBar key={undo.seq}name={undo.name} onUndo={undoPrep} onClose={() => setUndo(null)} />}

      <DetailSheet
        row={detailRow}
        item={detailRow?.kind === 'ingredient' ? items.find((i) => i.ingredientId === detailRow.id) ?? null : null}
        prep={detailRow?.kind === 'prep' ? readyPreps.find((p) => p.recipeId === detailRow.id) ?? null : null}
        open={detailOpen}
        onToggle={() => detailRow && toggle(detailRow)}
        onClose={() => setDetailOpen(false)}
      />
    </ModalScreen>
  );
}

/** Item da lista: o quadrado risca; o resto da linha abre onde ele é usado. */
function ItemRow({ row, onToggle, onOpen }: { row: Row; onToggle: () => void; onOpen: () => void }) {
  const { checked } = row;
  return (
    <View style={[styles.row, { gap: 0 }]}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={checked ? `Desmarcar ${row.name}` : `Riscar ${row.name}`}
        style={({ pressed }) => [local.check, pressed && { backgroundColor: colors.primaryLight }]}
      >
        <Checkbox checked={checked} />
      </Pressable>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${row.name}${row.kind === 'prep' ? ', preparo pronto' : ''}. Ver onde é usado`}
        style={({ pressed }) => [styles.row, local.name, pressed && { backgroundColor: colors.primaryLight }]}
      >
        <View style={{ flex: 1 }}>
          <Text style={[styles.body, checked && local.struck]}>{row.name}</Text>
          {row.kind === 'prep' && <Text style={styles.muted}>Preparo pronto na despensa</Text>}
        </View>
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

/** Onde o item é usado na semana: receitas e preparos, e em que dias. Sem quantidade. */
function DetailSheet({
  row,
  item,
  prep,
  open,
  onToggle,
  onClose,
}: {
  row: Row | null;
  item: ShoppingItem | null;
  prep: ReadyPrep | null;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
}) {
  // Guarda o último conteúdo para a animação de saída (o item pode sair da lista ao desmarcar um preparo).
  const [shown, setShown] = useState<{ row: Row; item: ShoppingItem | null; prep: ReadyPrep | null } | null>(null);
  if (row && (shown?.row !== row || shown.item !== item || shown.prep !== prep)) setShown({ row, item, prep });
  const current = row ? { row, item, prep } : shown;
  const checked = current?.row.checked ?? false;

  return (
    <BottomSheetModal
      visible={open && !!row}
      onClose={onClose}
      footer={
        current ? (
          <Button
            title={current.row.kind === 'prep' ? 'Não tenho mais' : checked ? 'Desmarcar' : 'Riscar da lista'}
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
      {current && (
        <>
          <View style={local.sheetHeader}>
            <Text style={[local.sheetTitle, checked && local.struck]}>{current.row.name}</Text>
            <Text style={styles.muted}>
              {current.row.kind === 'prep' ? 'Preparo pronto na sua despensa: os ingredientes dele não entram na lista.' : 'Aparece em'}
            </Text>
          </View>
          <View style={{ gap: spacing.md }}>
            {current.item?.uses.map((u) => {
              const caption = usageCaption(u);
              return (
                <UseRow key={u.recipeId} kind={u.kind ?? (u.planned ? 'RECIPE' : 'PREP')} name={u.name} caption={caption} />
              );
            })}
            {current.prep?.partOf.map((name) => (
              <UseRow key={name} kind="RECIPE" name={name} caption={current.prep!.dates.length ? dayList(current.prep!.dates) : ''} />
            ))}
          </View>
        </>
      )}
    </BottomSheetModal>
  );
}

function UseRow({ kind, name, caption }: { kind: 'RECIPE' | 'PREP'; name: string; caption: string }) {
  return (
    <View style={[styles.row, { gap: spacing.md }]}>
      <KindIcon kind={kind} size={36} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.body, { fontWeight: '600' }]} numberOfLines={2}>
          {name}
        </Text>
        {caption ? <Text style={styles.muted}>{caption}</Text> : null}
      </View>
    </View>
  );
}

/**
 * Aviso com "Desfazer" no rodapé da lista. Os toasts do app ficam por baixo dos modais no celular,
 * então a lista mostra o seu próprio.
 */
function UndoBar({ name, onUndo, onClose }: { name: string; onUndo: () => void; onClose: () => void }) {
  return (
    <View style={local.undoWrap} pointerEvents="box-none">
      <View style={local.undo} accessibilityLiveRegion="polite">
        <Pressable onPress={onClose} style={{ flex: 1, gap: 2 }} accessibilityHint="Toque para fechar">
          <Text style={local.undoTitle} numberOfLines={2}>{`${name} saiu da despensa`}</Text>
          <Text style={styles.muted}>Os ingredientes dele voltaram para a lista.</Text>
        </Pressable>
        <Pressable onPress={onUndo} hitSlop={8} accessibilityRole="button" style={({ pressed }) => [local.undoAction, pressed && { opacity: 0.6 }]}>
          <Text style={local.undoActionText}>Desfazer</Text>
        </Pressable>
      </View>
    </View>
  );
}

function ExtraRow({ extra, onToggle, onRemove }: { extra: ListExtra; onToggle: () => void; onRemove: () => void }) {
  const qty = formatQuantity(extra.quantity, extra.unit);
  return (
    <Pressable onPress={onToggle} accessibilityRole="checkbox" accessibilityState={{ checked: extra.checked }} style={[styles.row, { padding: spacing.md, gap: spacing.md }]}>
      <Checkbox checked={extra.checked} />
      <Text style={[styles.body, { flex: 1 }, extra.checked && local.struck]}>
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
  struck: { textDecorationLine: 'line-through', color: colors.muted },
  sheetHeader: { gap: 2, paddingBottom: spacing.lg },
  sheetTitle: { fontFamily: fonts.serifSemiBold, fontSize: 22, color: colors.text },
  undoWrap: { position: 'absolute', left: spacing.md, right: spacing.md, bottom: spacing.md, alignItems: 'center' },
  undo: {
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
  undoTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  undoAction: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  undoActionText: { fontSize: 14, fontWeight: '700', color: colors.primary },
});
