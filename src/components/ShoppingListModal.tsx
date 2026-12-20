import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { usePantry } from '@/context/PantryProvider';
import { useShoppingList } from '@/context/ShoppingListProvider';
import { useShoppingItems } from '@/hooks/useShoppingItems';
import { useUndo } from '@/hooks/useUndo';
import { formatShort, rangeLabel, weekdayName } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { animateNextLayout } from '@/lib/layoutAnimation';
import {
  formatAmounts,
  formatQuantity,
  normalizeSearch,
  shoppingListText,
  visibleListItems,
  type ActiveList,
  type IngredientUse,
  type ListExtra,
  type ReadyPrep,
  type ShoppingItem,
} from '@/lib/shopping';
import { BottomSheetModal } from './BottomSheetModal';
import { ConfirmDialog, type ConfirmOptions } from './ConfirmDialog';
import { ModalScreen } from './ModalScreen';
import { KindIcon } from './RecipeKind';
import { ShoppingAddField, type CatalogStatus } from './ShoppingAddField';
import { colors, fonts, radius, spacing } from './theme';
import { toast } from './Toast';
import { Button, Checkbox, IconButton, styles } from './ui';
import { UndoBar } from './UndoBar';

type Props = {
  visible: boolean;
  onClose: () => void;
};

const NO_LIST: Pick<ActiveList, 'extras' | 'removed'> = { extras: [], removed: [] };

/**
 * Linha da lista: um ingrediente das receitas, um preparo pronto ou um item avulso (adicionado à mão).
 * Riscado = tem em casa (ingredientes e preparos: está na despensa; avulsos: só nesta lista).
 */
type Row =
  | { kind: 'ingredient'; id: string; name: string; checked: boolean }
  | { kind: 'prep'; id: string; name: string; checked: true }
  | { kind: 'extra'; id: string; name: string; checked: boolean; extra: ListExtra };

type UndoValue = { type: 'prep' | 'removed'; id: string; name: string } | { type: 'extra'; id: string; name: string; extra: ListExtra };

const byName = (a: Row, b: Row) => a.name.localeCompare(b.name, 'pt-BR');

/**
 * Lista de compras em andamento, em tela cheia (os dias são escolhidos antes, em NewShoppingListDialog):
 * os ingredientes das receitas desses dias (sem quantidade total) e os itens avulsos, juntos em ordem
 * alfabética. Riscar um ingrediente é marcar na despensa (tem em casa
 * ou já comprou) e vale para as próximas listas; os riscados vão para o fim. Preparos prontos da
 * despensa aparecem riscados, no lugar dos ingredientes deles. Tocar num item mostra onde ele é usado
 * e quanto cada receita leva; o quadrado é o único jeito de riscar. "Concluir lista" encerra a lista.
 */
export function ShoppingListModal({ visible, onClose }: Props) {
  const pantry = usePantry();
  const shopping = useShoppingList();
  const { addExtra, toggleExtra, removeExtra, restoreExtra, removeItem, restoreItem, restoreAll } = shopping;

  // Durante a animação de saída, continua mostrando o que estava na tela (ao concluir, a lista já acabou).
  const [list, setList] = useState<ActiveList | null>(null);
  if (visible && list !== shopping.list) setList(shopping.list);
  const { items, readyPreps } = useShoppingItems(list);
  const extras = list?.extras ?? NO_LIST.extras;
  const removed = useMemo(() => new Set(list?.removed), [list?.removed]);

  // Tirados pela lixeira não aparecem, não contam e não vão no texto compartilhado. Ingrediente
  // adicionado à mão que depois entrou numa receita da lista vale a linha da receita.
  const { listed, extras: shownExtras } = useMemo(() => visibleListItems(items, list ?? NO_LIST), [items, list]);
  const removedCount = items.length - listed.length;
  const listedIds = useMemo(() => new Set(listed.map((i) => i.ingredientId)), [listed]);

  const rows = useMemo<Row[]>(
    () => [
      ...listed.map((i): Row => ({ kind: 'ingredient', id: i.ingredientId, name: i.name, checked: pantry.ingredients.has(i.ingredientId) })),
      ...readyPreps.map((p): Row => ({ kind: 'prep', id: p.recipeId, name: p.name, checked: true })),
      ...shownExtras.map((e): Row => ({ kind: 'extra', id: e.id, name: e.name, checked: e.checked, extra: e })),
    ],
    [listed, readyPreps, shownExtras, pantry.ingredients],
  );

  /** Para as sugestões do campo de adicionar. */
  const catalogStatus = (ingredientId: string): CatalogStatus => {
    if (listedIds.has(ingredientId) || extras.some((e) => e.ingredientId === ingredientId)) return 'listed';
    if (removed.has(ingredientId) && items.some((i) => i.ingredientId === ingredientId)) return 'removed';
    return pantry.ingredients.has(ingredientId) ? 'home' : null;
  };
  const hasItemNamed = (name: string) => {
    const n = normalizeSearch(name);
    return extras.some((e) => normalizeSearch(e.name) === n);
  };
  const added = () => {
    haptic.tap();
    animateNextLayout();
  };
  // Dá para desfazer: desmarcar um preparo (sai da despensa e os ingredientes dele voltam) e tirar um item da lista.
  const undo = useUndo<UndoValue>(visible);

  const toggle = (row: Row) => {
    haptic.tap();
    animateNextLayout();
    if (row.kind === 'ingredient') return pantry.setIngredient(row.id, !row.checked);
    if (row.kind === 'extra') {
      // Ingrediente do catálogo: comprou = tem em casa, como os das receitas.
      if (row.extra.ingredientId) pantry.setIngredient(row.extra.ingredientId, !row.checked);
      return toggleExtra(row.id);
    }
    pantry.setPrep(row.id, false);
    undo.offer({ type: 'prep', id: row.id, name: row.name });
  };
  /** Lixeira: o ingrediente sai só desta lista (a receita e a despensa não mudam); o avulso é apagado. */
  const remove = (row: Row) => {
    haptic.tap();
    animateNextLayout();
    if (row.kind === 'extra') {
      removeExtra(row.id);
      undo.offer({ type: 'extra', id: row.id, name: row.name, extra: row.extra });
      return;
    }
    removeItem(row.id);
    undo.offer({ type: 'removed', id: row.id, name: row.name });
  };
  const undoLast = () => {
    const last = undo.pending?.value;
    if (!last) return;
    animateNextLayout();
    if (last.type === 'prep') pantry.setPrep(last.id, true);
    else if (last.type === 'extra') restoreExtra(last.extra);
    else restoreItem(last.id);
    undo.dismiss();
  };

  // Detalhe "onde é usado". O item continua guardado ao fechar, para a animação de saída ter conteúdo.
  const [detailKey, setDetailKey] = useState<{ kind: Row['kind']; id: string } | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const detailRow = detailKey ? rows.find((r) => r.kind === detailKey.kind && r.id === detailKey.id) ?? null : null;

  const total = rows.length;
  const done = rows.filter((r) => r.checked).length;
  const allDone = total > 0 && done === total;

  // O que falta fica em cima (abaixo do campo de adicionar); os riscados descem para o fim.
  const pendingRows = rows.filter((r) => !r.checked).sort(byName);
  const doneRows = rows.filter((r) => r.checked).sort(byName);
  const renderRows = (group: Row[]) =>
    group.map((row, idx) => (
      <View key={`${row.kind}:${row.id}`}>
        {idx > 0 && <View style={styles.separator} />}
        <ItemRow
          row={row}
          onToggle={() => toggle(row)}
          onRemove={row.kind !== 'prep' && !row.checked ? () => remove(row) : undefined}
          onOpen={() => {
            setDetailKey({ kind: row.kind, id: row.id });
            setDetailOpen(true);
          }}
        />
      </View>
    ));

  const period = list ? rangeLabel(list.start, list.end) : '';
  const shareText = shoppingListText(`Lista de compras — ${period}`, listed, pantry.ingredients, shownExtras);
  const share = () => Share.share({ message: shareText }).catch(() => undefined);

  // Concluir pede confirmação (dentro deste modal: no iPhone, o diálogo não aparece por cima dele de fora).
  const [finishing, setFinishing] = useState<ConfirmOptions | null>(null);
  const askFinish = () => {
    const missing = total - done;
    setFinishing({
      title: 'Concluir a lista de compras?',
      message: `${missing === 0 ? '' : missing === 1 ? 'Ainda falta 1 item. ' : `Ainda faltam ${missing} itens. `}A lista vai ser encerrada.`,
      confirmText: 'Concluir',
      icon: 'checkmark-done-outline',
      afterConfirm: () => {
        onClose();
        shopping.finish();
        toast.success('Lista de compras concluída', 'Quando precisar, gere uma nova na aba Semana.');
      },
    });
  };

  return (
    <ModalScreen
      visible={visible}
      title="Lista de compras"
      icon="cart-outline"
      subtitle={period ? `Receitas de ${period}` : undefined}
      onClose={onClose}
      actions={
        <>
          {total > 0 && <Text style={[styles.muted, done === total && { color: colors.success, fontWeight: '700' }]}>{`${done}/${total}`}</Text>}
          <IconButton name="share-outline" label="Compartilhar lista" color={shareText ? colors.primary : colors.border} onPress={shareText ? share : () => undefined} />
        </>
      }
    >
      {/* Rolagem e aviso de Desfazer juntos: o aviso fica acima do botão de concluir. */}
      <View style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 96 }} keyboardShouldPersistTaps="handled">
          {allDone ? (
            <View style={local.allDone} accessibilityLiveRegion="polite">
              <Ionicons name="checkmark-circle" size={28} color={colors.success} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={local.allDoneTitle}>Você já tem tudo</Text>
                <Text style={styles.muted}>Nada para comprar nesta lista. Toque em “Concluir lista” para encerrá-la.</Text>
              </View>
            </View>
          ) : (
            <Text style={styles.muted}>
              Risque o que você já tem em casa ou já pegou no mercado. Toque no item para ver em quais receitas ele é usado.
            </Text>
          )}
          <Text style={[styles.label, { marginTop: spacing.sm }]}>Falta comprar</Text>
          {/* Campo de adicionar no topo: as sugestões abrem logo embaixo, sem precisar rolar. */}
          <View style={[styles.card, { padding: 0 }]}>
            <ShoppingAddField
              statusOf={catalogStatus}
              hasItemNamed={hasItemNamed}
              onAddFree={(name) => {
                added();
                addExtra(name, null, null);
              }}
              onAddIngredient={(ingredient) => {
                added();
                addExtra(ingredient.name, null, null, ingredient.id);
              }}
              onRestore={(id) => {
                added();
                restoreItem(id);
              }}
            />
            {pendingRows.length > 0 && <View style={styles.separator} />}
            {renderRows(pendingRows)}
          </View>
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

          {/* Riscados por último: o que falta e o campo de adicionar ficam à vista. */}
          {doneRows.length > 0 && (
            <>
              <Text style={[styles.label, { marginTop: spacing.sm }]}>Já tenho</Text>
              <View style={[styles.card, { padding: 0 }]}>{renderRows(doneRows)}</View>
            </>
          )}
        </ScrollView>

        {undo.pending && (
          <UndoBar
            key={undo.pending.seq}
            title={undo.pending.value.type === 'prep' ? `${undo.pending.value.name} saiu da despensa` : `${undo.pending.value.name} saiu da lista`}
            message={UNDO_MESSAGE[undo.pending.value.type]}
            onUndo={undoLast}
            onClose={undo.dismiss}
          />
        )}
      </View>

      <View style={[styles.bottomBar, { paddingBottom: spacing.md }]}>
        <Button
          title="Concluir lista"
          icon="checkmark-done-outline"
          // Com tudo riscado, concluir é o próximo passo: o botão ganha destaque.
          variant={allDone ? 'primary' : 'secondary'}
          onPress={askFinish}
        />
      </View>

      <ConfirmDialog options={finishing} onClose={() => setFinishing(null)} />

      <DetailSheet
        row={detailRow}
        item={detailRow?.kind === 'ingredient' ? items.find((i) => i.ingredientId === detailRow.id) ?? null : null}
        prep={detailRow?.kind === 'prep' ? readyPreps.find((p) => p.recipeId === detailRow.id) ?? null : null}
        open={detailOpen}
        onToggle={() => detailRow && toggle(detailRow)}
        onRemove={detailRow?.kind === 'extra' ? () => remove(detailRow) : undefined}
        onClose={() => setDetailOpen(false)}
      />
    </ModalScreen>
  );
}

const UNDO_MESSAGE: Record<UndoValue['type'], string | undefined> = {
  prep: 'Os ingredientes dele voltaram para a lista.',
  removed: 'Só nesta lista: a receita continua igual.',
  extra: undefined,
};

/** Item da lista: só o quadrado risca; o meio da linha abre os detalhes; a lixeira (se houver) tira da lista. */
function ItemRow({ row, onToggle, onOpen, onRemove }: { row: Row; onToggle: () => void; onOpen: () => void; onRemove?: () => void }) {
  const { checked } = row;
  const qty = row.kind === 'extra' ? formatQuantity(row.extra.quantity, row.extra.unit) : '';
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
        accessibilityLabel={`${row.name}${qty ? ` ${qty}` : ''}${row.kind === 'prep' ? ', preparo pronto' : ''}. Ver detalhes`}
        style={({ pressed }) => [styles.row, local.name, !!onRemove && { paddingRight: spacing.xs }, pressed && { backgroundColor: colors.primaryLight }]}
      >
        <View style={{ flex: 1 }}>
          <Text style={[styles.body, checked && local.struck]}>
            {row.name}
            {qty ? <Text style={{ fontWeight: '700' }}>{`  ${qty}`}</Text> : null}
          </Text>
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

/** "qua 17/12, sex 19/12" (com a data: a lista pode passar de uma semana). */
const dayList = (dates: string[]) => dates.map((d) => `${weekdayName(d).slice(0, 3).toLowerCase()} ${formatShort(d)}`).join(', ');

/** "Preparo usado em Lasanha · sex 19/12" */
function usageCaption(u: IngredientUse): string {
  const parts: string[] = [];
  if (u.partOf.length) parts.push(`${u.planned ? 'Também usado em' : 'Preparo usado em'} ${u.partOf.join(', ')}`);
  if (u.dates.length) parts.push(dayList(u.dates));
  return parts.join(' · ');
}

/**
 * Detalhes do item: onde é usado na lista (receitas e preparos, em que dias) e quanto cada um leva.
 * Item avulso não está em receita nenhuma: diz isso e dá para apagar (mesmo riscado).
 */
function DetailSheet({
  row,
  item,
  prep,
  open,
  onToggle,
  onRemove,
  onClose,
}: {
  row: Row | null;
  item: ShoppingItem | null;
  prep: ReadyPrep | null;
  open: boolean;
  onToggle: () => void;
  /** Só nos itens avulsos. */
  onRemove?: () => void;
  onClose: () => void;
}) {
  // Guarda o último conteúdo para a animação de saída (o item pode sair da lista ao desmarcar um preparo).
  const [shown, setShown] = useState<{ row: Row; item: ShoppingItem | null; prep: ReadyPrep | null; onRemove?: () => void } | null>(null);
  if (row && (shown?.row !== row || shown.item !== item || shown.prep !== prep)) setShown({ row, item, prep, onRemove });
  const current = row ? { row, item, prep, onRemove } : shown;
  const checked = current?.row.checked ?? false;
  const kind = current?.row.kind;
  const extraQty = current?.row.kind === 'extra' ? formatQuantity(current.row.extra.quantity, current.row.extra.unit) : '';

  const subtitle =
    kind === 'prep'
      ? 'Preparo pronto na sua despensa: os ingredientes dele não entram na lista.'
      : kind === 'extra'
        ? 'Não está em nenhuma receita ou preparo desses dias: foi você que adicionou à lista.'
        : 'Aparece em';

  return (
    <BottomSheetModal
      visible={open && !!row}
      onClose={onClose}
      footer={
        current ? (
          <View style={{ gap: spacing.xs }}>
            <Button
              title={kind === 'prep' ? 'Não tenho mais' : checked ? 'Desmarcar' : 'Riscar da lista'}
              icon={checked ? 'arrow-undo-outline' : 'checkmark'}
              variant={checked ? 'secondary' : 'primary'}
              onPress={() => {
                onToggle();
                onClose();
              }}
            />
            {current.onRemove && (
              <Button
                title="Apagar da lista"
                icon="trash-outline"
                variant="dangerGhost"
                onPress={() => {
                  current.onRemove?.();
                  onClose();
                }}
              />
            )}
          </View>
        ) : undefined
      }
    >
      {current && (
        <>
          <View style={local.sheetHeader}>
            <Text style={[local.sheetTitle, checked && local.struck]}>
              {current.row.name}
              {extraQty ? <Text style={local.sheetQty}>{`  ${extraQty}`}</Text> : null}
            </Text>
            <Text style={styles.muted}>{subtitle}</Text>
          </View>
          <View style={{ gap: spacing.md }}>
            {current.item?.uses.map((u) => (
              <UseRow
                key={u.recipeId}
                kind={u.kind ?? (u.planned ? 'RECIPE' : 'PREP')}
                name={u.name}
                caption={usageCaption(u)}
                amount={formatAmounts(u.amounts)}
                // Feita mais de uma vez na semana: a quantidade é a de cada vez.
                amountNote={u.dates.length > 1 ? 'cada vez' : undefined}
              />
            ))}
            {current.prep?.partOf.map((name) => (
              <UseRow key={name} kind="RECIPE" name={name} caption={current.prep!.dates.length ? dayList(current.prep!.dates) : ''} />
            ))}
          </View>
        </>
      )}
    </BottomSheetModal>
  );
}

function UseRow({ kind, name, caption, amount, amountNote }: { kind: 'RECIPE' | 'PREP'; name: string; caption: string; amount?: string; amountNote?: string }) {
  return (
    <View style={[styles.row, { gap: spacing.md }]}>
      <KindIcon kind={kind} size={36} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.body, { fontWeight: '600' }]} numberOfLines={2}>
          {name}
        </Text>
        {caption ? <Text style={styles.muted}>{caption}</Text> : null}
      </View>
      {amount ? (
        <View style={local.amount}>
          <Text style={local.amountText}>{amount}</Text>
          {amountNote ? <Text style={[styles.muted, { fontSize: 12 }]}>{amountNote}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

const local = StyleSheet.create({
  check: { alignSelf: 'stretch', justifyContent: 'center', paddingLeft: spacing.md, paddingRight: spacing.sm, paddingVertical: spacing.md },
  name: { flex: 1, paddingVertical: spacing.md, paddingRight: spacing.md },
  struck: { textDecorationLine: 'line-through', color: colors.muted },
  trash: { alignSelf: 'stretch', justifyContent: 'center', paddingHorizontal: spacing.md },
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
  sheetQty: { fontFamily: fonts.serif, fontSize: 17, color: colors.muted },
  amount: { alignItems: 'flex-end', maxWidth: '40%' },
  amountText: { fontSize: 15, fontWeight: '700', color: colors.text, textAlign: 'right' },
});
