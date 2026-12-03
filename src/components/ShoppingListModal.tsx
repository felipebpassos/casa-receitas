import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { usePantry } from '@/context/PantryProvider';
import { useFormValidation } from '@/hooks/useFormValidation';
import type { ShoppingList } from '@/hooks/useShoppingList';
import { useUndo } from '@/hooks/useUndo';
import { weekdayName, weekLabel } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { animateNextLayout } from '@/lib/layoutAnimation';
import { formatQuantity, shoppingListText, type IngredientUse, type ListExtra, type ReadyPrep, type ShoppingItem } from '@/lib/shopping';
import { extraSchema } from '@/lib/validation';
import { BottomSheetModal } from './BottomSheetModal';
import { ModalScreen } from './ModalScreen';
import { KindIcon } from './RecipeKind';
import { colors, fonts, radius, spacing } from './theme';
import { Button, Checkbox, FieldError, IconButton, Input, styles } from './ui';
import { UndoBar } from './UndoBar';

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

/**
 * Lista de compras da semana em tela cheia: só os ingredientes (sem quantidade). Riscar é marcar
 * na despensa (tem em casa ou já comprou) e vale para as próximas semanas; os riscados vão para o fim.
 * Preparos prontos da despensa aparecem riscados, no lugar dos ingredientes deles.
 * Tocar num item mostra onde ele é usado. Também tem itens avulsos.
 */
export function ShoppingListModal({ visible, onClose, weekStart, items, readyPreps, shopping }: Props) {
  const pantry = usePantry();
  const { extras, addExtra, toggleExtra, removeExtra, removed, removeItem, restoreItem, restoreAll } = shopping;

  // Tirados pela lixeira não aparecem, não contam e não vão no texto compartilhado.
  const listed = useMemo(() => items.filter((i) => !removed.has(i.ingredientId)), [items, removed]);
  const removedCount = items.length - listed.length;

  // A faltar primeiro (ordem alfabética), depois os riscados, ingredientes e preparos juntos.
  const rows = useMemo<Row[]>(() => {
    const ingredients: Row[] = listed.map((i) => ({ kind: 'ingredient', id: i.ingredientId, name: i.name, checked: pantry.ingredients.has(i.ingredientId) }));
    const preps: Row[] = readyPreps.map((p) => ({ kind: 'prep', id: p.recipeId, name: p.name, checked: true }));
    const done = [...ingredients.filter((r) => r.checked), ...preps].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    return [...ingredients.filter((r) => !r.checked), ...done];
  }, [listed, readyPreps, pantry.ingredients]);

  // Dá para desfazer: desmarcar um preparo (sai da despensa e os ingredientes dele voltam) e tirar um item da lista.
  const undo = useUndo<{ type: 'prep' | 'removed'; id: string; name: string }>(visible);

  const toggle = (row: Row) => {
    haptic.tap();
    animateNextLayout();
    if (row.kind === 'ingredient') return pantry.setIngredient(row.id, !row.checked);
    pantry.setPrep(row.id, false);
    undo.offer({ type: 'prep', id: row.id, name: row.name });
  };
  /** Lixeira: tira o ingrediente só da lista desta semana (a receita e a despensa não mudam). */
  const remove = (row: Row) => {
    haptic.tap();
    animateNextLayout();
    removeItem(row.id);
    undo.offer({ type: 'removed', id: row.id, name: row.name });
  };
  const undoLast = () => {
    const last = undo.pending?.value;
    if (!last) return;
    animateNextLayout();
    if (last.type === 'prep') pantry.setPrep(last.id, true);
    else restoreItem(last.id);
    undo.dismiss();
  };

  // Detalhe "onde é usado". O item continua guardado ao fechar, para a animação de saída ter conteúdo.
  const [detailKey, setDetailKey] = useState<{ kind: Row['kind']; id: string } | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const detailRow = detailKey ? rows.find((r) => r.kind === detailKey.kind && r.id === detailKey.id) ?? null : null;

  const total = rows.length + extras.length;
  const done = rows.filter((r) => r.checked).length + extras.filter((e) => e.checked).length;
  const allDone = total > 0 && done === total;

  // O que falta fica em cima; os riscados (ingredientes e preparos prontos) descem para depois dos itens avulsos.
  const pendingRows = rows.filter((r) => !r.checked);
  const doneRows = rows.filter((r) => r.checked);
  // Itens avulsos: os riscados descem para o fim da própria lista (na ordem em que foram adicionados).
  const sortedExtras = [...extras.filter((e) => !e.checked), ...extras.filter((e) => e.checked)];
  const renderCard = (list: Row[]) =>
    list.length > 0 && (
      <View style={[styles.card, { padding: 0 }]}>
        {list.map((row, idx) => (
          <View key={`${row.kind}:${row.id}`}>
            {idx > 0 && <View style={styles.separator} />}
            <ItemRow
              row={row}
              onToggle={() => toggle(row)}
              onRemove={row.kind === 'ingredient' && !row.checked ? () => remove(row) : undefined}
              onOpen={() => {
                setDetailKey({ kind: row.kind, id: row.id });
                setDetailOpen(true);
              }}
            />
          </View>
        ))}
      </View>
    );

  const title = `Lista de compras — semana de ${weekLabel(weekStart)}`;
  const shareText = shoppingListText(title, listed, pantry.ingredients, extras);
  const share = () => Share.share({ message: shareText }).catch(() => undefined);

  return (
    <ModalScreen
      visible={visible}
      title="Lista de compras"
      icon="cart-outline"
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
        {allDone ? (
          <View style={local.allDone} accessibilityLiveRegion="polite">
            <Ionicons name="checkmark-circle" size={28} color={colors.success} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={local.allDoneTitle}>Você já tem tudo</Text>
              <Text style={styles.muted}>Nada para comprar nesta semana.</Text>
            </View>
          </View>
        ) : (
          <Text style={styles.muted}>
            Risque o que você já tem em casa ou já pegou no mercado. Toque no item para ver em quais receitas ele é usado.
          </Text>
        )}
        {pendingRows.length > 0 && <Text style={[styles.label, { marginTop: spacing.sm }]}>Falta comprar</Text>}
        {renderCard(pendingRows)}
        {removedCount > 0 && (
          <Pressable
            onPress={() => {
              animateNextLayout();
              restoreAll();
            }}
            accessibilityRole="button"
            hitSlop={8}
            style={({ pressed }) => [local.restore, pressed && { opacity: 0.6 }]}
          >
            <Text style={styles.muted}>
              {removedCount === 1 ? '1 item tirado desta lista. ' : `${removedCount} itens tirados desta lista. `}
              <Text style={local.restoreAction}>Mostrar de novo</Text>
            </Text>
          </Pressable>
        )}

        <Text style={[styles.label, { marginTop: spacing.sm }]}>Outros itens</Text>
        {sortedExtras.length > 0 && (
          <View style={[styles.card, { padding: 0 }]}>
            {sortedExtras.map((e, idx) => (
              <View key={e.id}>
                {idx > 0 && <View style={styles.separator} />}
                <ExtraRow
                  extra={e}
                  onToggle={() => {
                    haptic.tap();
                    animateNextLayout();
                    toggleExtra(e.id);
                  }}
                  onRemove={() => {
                    animateNextLayout();
                    removeExtra(e.id);
                  }}
                />
              </View>
            ))}
          </View>
        )}
        <ExtraForm onAdd={(name) => addExtra(name, null, null)} />

        {/* Riscados por último: o que falta e o campo de itens avulsos ficam à vista. */}
        {doneRows.length > 0 && <Text style={[styles.label, { marginTop: spacing.sm }]}>Já tenho</Text>}
        {renderCard(doneRows)}
      </ScrollView>

      {undo.pending && (
        <UndoBar
          key={undo.pending.seq}
          title={undo.pending.value.type === 'prep' ? `${undo.pending.value.name} saiu da despensa` : `${undo.pending.value.name} saiu da lista`}
          message={undo.pending.value.type === 'prep' ? 'Os ingredientes dele voltaram para a lista.' : 'Só nesta semana: a receita continua igual.'}
          onUndo={undoLast}
          onClose={undo.dismiss}
        />
      )}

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

/** Item da lista: o quadrado risca; o meio da linha abre onde ele é usado; a lixeira (se houver) tira da lista. */
function ItemRow({ row, onToggle, onOpen, onRemove }: { row: Row; onToggle: () => void; onOpen: () => void; onRemove?: () => void }) {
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
        style={({ pressed }) => [styles.row, local.name, !!onRemove && { paddingRight: spacing.xs }, pressed && { backgroundColor: colors.primaryLight }]}
      >
        <View style={{ flex: 1 }}>
          <Text style={[styles.body, checked && local.struck]}>{row.name}</Text>
          {row.kind === 'prep' && <Text style={styles.muted}>Preparo pronto na despensa</Text>}
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.muted} />
      </Pressable>
      {onRemove && (
        <Pressable
          onPress={onRemove}
          accessibilityRole="button"
          accessibilityLabel={`Tirar ${row.name} da lista`}
          style={({ pressed }) => [local.trash, pressed && { backgroundColor: colors.dangerLight }]}
        >
          <Ionicons name="trash-outline" size={18} color={colors.muted} />
        </Pressable>
      )}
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

function ExtraRow({ extra, onToggle, onRemove }: { extra: ListExtra; onToggle: () => void; onRemove: () => void }) {
  const qty = formatQuantity(extra.quantity, extra.unit);
  return (
    <View style={[styles.row, { gap: 0 }]}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: extra.checked }}
        style={({ pressed }) => [styles.row, local.extra, pressed && { backgroundColor: colors.primaryLight }]}
      >
        <Checkbox checked={extra.checked} />
        <Text style={[styles.body, { flex: 1 }, extra.checked && local.struck]}>
          {extra.name}
          {qty ? <Text style={{ fontWeight: '700' }}>{`  ${qty}`}</Text> : null}
        </Text>
      </Pressable>
      {/* Mesma lixeira dos ingredientes. O item avulso é seu: dá para apagar mesmo riscado. */}
      <Pressable
        onPress={onRemove}
        accessibilityRole="button"
        accessibilityLabel={`Apagar ${extra.name}`}
        style={({ pressed }) => [local.trash, pressed && { backgroundColor: colors.dangerLight }]}
      >
        <Ionicons name="trash-outline" size={18} color={colors.muted} />
      </Pressable>
    </View>
  );
}

/** Novo item avulso: só o nome, em texto livre (sem quantidade). */
function ExtraForm({ onAdd }: { onAdd: (name: string) => void }) {
  const [name, setName] = useState('');

  const form = useFormValidation(extraSchema, { name, quantity: '', unit: null });
  const { errors } = form;

  const submit = () => {
    const result = form.check();
    if (!result.ok) return;
    onAdd(result.value.name);
    setName('');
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
        <IconButton name="add-circle" label="Adicionar item" color={name.trim() ? colors.primary : colors.border} size={34} onPress={submit} />
      </View>
      <FieldError message={errors.name} />
    </View>
  );
}

const local = StyleSheet.create({
  check: { alignSelf: 'stretch', justifyContent: 'center', paddingLeft: spacing.md, paddingRight: spacing.sm, paddingVertical: spacing.md },
  name: { flex: 1, paddingVertical: spacing.md, paddingRight: spacing.md },
  struck: { textDecorationLine: 'line-through', color: colors.muted },
  trash: { alignSelf: 'stretch', justifyContent: 'center', paddingHorizontal: spacing.md },
  extra: { flex: 1, gap: spacing.sm, paddingVertical: spacing.md, paddingLeft: spacing.md, paddingRight: spacing.xs },
  allDone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.successLight,
  },
  allDoneTitle: { fontFamily: fonts.serifSemiBold, fontSize: 17, color: colors.text },
  restore: { alignSelf: 'center', paddingVertical: spacing.xs },
  restoreAction: { color: colors.primary, fontWeight: '700' },
  sheetHeader: { gap: 2, paddingBottom: spacing.lg },
  sheetTitle: { fontFamily: fonts.serifSemiBold, fontSize: 22, color: colors.text },
});
