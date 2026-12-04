import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { BackHandler, FlatList, Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useData } from '@/context/DataProvider';
import { usePantry } from '@/context/PantryProvider';
import { useUndo } from '@/hooks/useUndo';
import { CATEGORY_META, type IngredientCategory } from '@/lib/categories';
import { haptic } from '@/lib/haptics';
import { animateNextLayout } from '@/lib/layoutAnimation';
import { groupByCategory, STARTER_KIT } from '@/lib/pantry';
import { normalizeSearch, type ShoppingItem } from '@/lib/shopping';
import { Highlighted } from './Highlighted';
import { KIND, KindIcon } from './RecipeKind';
import { colors, fonts, radius, spacing } from './theme';
import { Button, SearchBar, Segmented, styles } from './ui';
import { UndoBar } from './UndoBar';

type Tab = 'ingredients' | 'preps';
type Kind = 'ingredient' | 'prep';

/** Algo que tem em casa, na estante. `dot`: entra numa receita da semana. */
type ChipItem = { id: string; name: string; dot: boolean };

/** Linhas da lista, abaixo do cabeçalho: a estante (o que tem) ou o catálogo (ao adicionar). */
type Row =
  | { type: 'section'; key: string; category: IngredientCategory; count?: number }
  | { type: 'chips'; key: string; kind: Kind; items: ChipItem[] }
  | { type: 'category'; key: string; category: IngredientCategory; owned: number; open: boolean; first: boolean }
  | { type: 'pick'; key: string; kind: Kind; id: string; name: string; have: boolean; first: boolean; nested: boolean }
  | { type: 'legend'; key: string }
  | { type: 'starter'; key: string }
  | { type: 'empty'; key: string; text: string };

type PickRowData = Extract<Row, { type: 'pick' }>;
type CategoryRowData = Extract<Row, { type: 'category' }>;

/** O que saiu da estante, para o aviso de Desfazer. `inWeek`: entra numa receita da semana. */
type Removal = { kind: Kind; id: string; name: string; inWeek: boolean };

const ADD_LABEL = 'Adicionar à despensa';
const NO_PREPS = 'Você ainda não tem preparos. Cadastre um no + do caderno (escolha Preparo). Ex.: arroz, molho de tomate.';

/**
 * Despensa: o que tem em casa (ingredientes do catálogo e preparos prontos), sem quantidade.
 * É o mesmo estado dos riscos da lista de compras. A tela mostra só o que tem, por categoria;
 * ao tocar em "Adicionar à despensa", o catálogo aparece no lugar: categorias fechadas (o "+" abre)
 * ou, digitando, o que bate pelo nome numa lista só. O "x" ao lado do campo, tocar fora dos itens,
 * o voltar do Android ou sair da aba saem desse modo.
 */
export function PantryView({
  items,
}: {
  /** Ingredientes do plano desta semana (os mesmos da lista de compras): ganham um ponto na estante. */
  items: ShoppingItem[];
}) {
  const { catalog, recipes, getIngredient } = useData();
  const pantry = usePantry();
  const [tab, setTab] = useState<Tab>('ingredients');
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  /** Categorias abertas ao adicionar (todas começam fechadas). */
  const [openCategories, setOpenCategories] = useState<ReadonlySet<IngredientCategory>>(() => new Set());
  /** A aba fica montada ao trocar de aba: fora dela, o aviso de Desfazer some. */
  const [focused, setFocused] = useState(true);
  const undo = useUndo<Removal>(focused);

  const preps = useMemo(() => recipes.filter((r) => r.kind === 'PREP').sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')), [recipes]);
  const ownedIngredients = useMemo(() => catalog.filter((i) => pantry.ingredients.has(i.id)), [catalog, pantry.ingredients]);
  const ownedPreps = useMemo(() => preps.filter((r) => pantry.preps.has(r.id)), [preps, pantry.preps]);
  const weekIds = useMemo(() => new Set(items.map((i) => i.ingredientId)), [items]);
  const starter = useMemo(() => STARTER_KIT.flatMap((id) => getIngredient(id) ?? []), [getIngredient]);
  const q = normalizeSearch(query);

  const rows = useMemo<Row[]>(() => {
    if (!pantry.loaded) return [];
    const matches = (name: string) => !q || normalizeSearch(name).includes(q);
    const chip = (e: { id: string; name: string }): ChipItem => ({ id: e.id, name: e.name, dot: weekIds.has(e.id) });
    const out: Row[] = [];
    const pick = (kind: Kind, e: { id: string; name: string }, nested = false): PickRowData => ({
      type: 'pick',
      key: `${kind}:${e.id}`,
      kind,
      id: e.id,
      name: e.name,
      have: (kind === 'ingredient' ? pantry.ingredients : pantry.preps).has(e.id),
      first: out.length === 0,
      nested,
    });

    if (tab === 'preps') {
      if (adding) {
        for (const r of preps.filter((p) => matches(p.name))) out.push(pick('prep', r));
        if (!out.length) out.push({ type: 'empty', key: 'empty', text: preps.length ? 'Nenhum preparo com esse nome.' : NO_PREPS });
        return out;
      }
      if (ownedPreps.length) out.push({ type: 'chips', key: 'c:preps', kind: 'prep', items: ownedPreps.map((r) => ({ id: r.id, name: r.name, dot: false })) });
      else out.push({ type: 'empty', key: 'empty', text: preps.length ? `Nenhum preparo pronto agora. Toque em “${ADD_LABEL}” para marcar o que tem.` : NO_PREPS });
      return out;
    }

    // Adicionando e digitando: o que bate pelo nome, de qualquer categoria, numa lista só.
    if (adding && q) {
      for (const i of catalog.filter((c) => matches(c.name))) out.push(pick('ingredient', i));
      if (!out.length) out.push({ type: 'empty', key: 'empty', text: 'Nenhum ingrediente com esse nome.' });
      return out;
    }

    // Adicionando sem digitar: as categorias fechadas; o "+" abre os itens de cada uma.
    if (adding) {
      for (const shelf of groupByCategory(catalog)) {
        const open = openCategories.has(shelf.category);
        const owned = shelf.items.filter((i) => pantry.ingredients.has(i.id)).length;
        out.push({ type: 'category', key: `g:${shelf.category}`, category: shelf.category, owned, open, first: out.length === 0 });
        if (open) for (const i of shelf.items) out.push(pick('ingredient', i, true));
      }
      return out;
    }

    // Estante: só o que tem, por categoria (Básico por último).
    if (!ownedIngredients.length) return [{ type: 'starter', key: 'starter' }];
    if (ownedIngredients.some((i) => weekIds.has(i.id))) out.push({ type: 'legend', key: 'legend' });
    for (const shelf of groupByCategory(ownedIngredients)) {
      out.push({ type: 'section', key: `s:${shelf.category}`, category: shelf.category, count: shelf.items.length });
      out.push({ type: 'chips', key: `c:${shelf.category}`, kind: 'ingredient', items: shelf.items.map(chip) });
    }
    return out;
  }, [pantry.loaded, pantry.ingredients, pantry.preps, q, tab, adding, preps, ownedPreps, catalog, ownedIngredients, weekIds, openCategories]);

  const setHave = (kind: Kind, id: string, has: boolean) => (kind === 'ingredient' ? pantry.setIngredient(id, has) : pantry.setPrep(id, has));

  /** Tira da estante (o chip some): anima e dá para desfazer. */
  const remove = (kind: Kind, entry: { id: string; name: string }) => {
    haptic.tap();
    animateNextLayout();
    setHave(kind, entry.id, false);
    undo.offer({ kind, id: entry.id, name: entry.name, inWeek: kind === 'ingredient' && weekIds.has(entry.id) });
  };
  const undoRemove = () => {
    const r = undo.pending?.value;
    if (!r) return;
    animateNextLayout();
    setHave(r.kind, r.id, true);
    undo.dismiss();
  };

  /** Adicionando, a linha fica no lugar: só marca ou desmarca. */
  const togglePick = (row: PickRowData) => {
    haptic.tap();
    setHave(row.kind, row.id, !row.have);
  };

  const addStarter = () => {
    haptic.success();
    animateNextLayout();
    pantry.addIngredients(starter.map((i) => i.id));
  };

  const startAdding = () => {
    if (adding) return;
    animateNextLayout();
    setAdding(true);
  };
  const resetAdding = useCallback(() => {
    setQuery('');
    setAdding(false);
    setOpenCategories(new Set());
  }, []);
  /** Sai do modo de adicionar: o "x" ao lado do campo, tocar fora dos itens ou o voltar do Android. */
  const stopAdding = useCallback(() => {
    Keyboard.dismiss();
    animateNextLayout();
    resetAdding();
  }, [resetAdding]);

  // Sair da aba também sai do modo de adicionar (sem animação: a tela já não está visível).
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => {
        setFocused(false);
        resetAdding();
      };
    }, [resetAdding]),
  );

  // Voltar do Android, adicionando: sai do modo em vez de sair da aba.
  useFocusEffect(
    useCallback(() => {
      if (!adding) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        stopAdding();
        return true;
      });
      return () => sub.remove();
    }, [adding, stopAdding]),
  );

  const toggleCategory = (category: IngredientCategory) => {
    haptic.tap();
    animateNextLayout();
    setOpenCategories((prev) => {
      const next = new Set(prev);
      if (!next.delete(category)) next.add(category);
      return next;
    });
  };

  // Campo logo abaixo das abas: os resultados aparecem embaixo dele, no lugar da estante.
  const header = (
    <View style={local.header}>
      <Text style={local.title} accessibilityRole="header">
        O que você tem em casa?
      </Text>
      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'ingredients', label: 'Ingredientes', count: ownedIngredients.length },
          { value: 'preps', label: KIND.PREP.plural, icon: KIND.PREP.icon, count: ownedPreps.length },
        ]}
      />
      <View style={styles.row}>
        {/* Toque no ícone ou na borda do campo não conta como "tocar fora". */}
        <View style={{ flex: 1 }} onStartShouldSetResponder={() => true}>
          <SearchBar value={query} onChangeText={setQuery} onFocus={startAdding} placeholder={ADD_LABEL} icon="add" clearable={false} />
        </View>
        {adding && (
          <Pressable
            onPress={stopAdding}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Fechar"
            accessibilityHint="Volta para o que você tem em casa"
            style={({ pressed }) => [local.closeSearch, pressed && { opacity: 0.6 }]}
          >
            <Ionicons name="close" size={20} color={colors.text} />
          </Pressable>
        )}
      </View>
    </View>
  );

  const renderRow = ({ item: row }: { item: Row }) => {
    switch (row.type) {
      case 'section':
        return <SectionHeader category={row.category} count={row.count} />;
      case 'chips':
        return (
          <View style={local.chips}>
            {row.items.map((c) => (
              <ShelfChip key={c.id} item={c} prep={row.kind === 'prep'} onPress={() => remove(row.kind, c)} />
            ))}
          </View>
        );
      case 'category':
        return <CategoryRow row={row} onToggle={() => toggleCategory(row.category)} />;
      case 'pick':
        return <PickRow row={row} query={query} onPress={() => togglePick(row)} />;
      case 'legend':
        return (
          <View style={[styles.row, local.legend]}>
            <View style={local.dot} />
            <Text style={styles.muted}>usado nas receitas da semana</Text>
          </View>
        );
      case 'starter':
        return <StarterCard names={starter.map((i) => i.name)} onStart={addStarter} />;
      case 'empty':
        return <Text style={[styles.muted, local.empty]}>{row.text}</Text>;
    }
  };

  const pending = undo.pending;
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/*
        Adicionando, tocar em qualquer lugar que não seja um item, uma categoria, as abas ou o campo
        sai do modo: os toques nesses elementos ficam com eles e o resto sobe até esta View.
        "always": a lista não segura o toque para fechar o teclado (ele fecharia sem sair do modo).
        Rolar não conta como toque (a lista toma o gesto): o teclado fecha ao arrastar e o modo continua.
      */}
      <View style={{ flex: 1 }} onStartShouldSetResponder={() => adding} onResponderTerminationRequest={() => true} onResponderRelease={stopAdding}>
        <FlatList
          data={rows}
          keyExtractor={(r) => r.key}
          renderItem={renderRow}
          ListHeaderComponent={header}
          keyboardShouldPersistTaps="always"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingBottom: 120, flexGrow: 1 }}
        />
      </View>
      {pending && (
        <UndoBar
          key={pending.seq}
          title={`${pending.value.name} saiu da despensa`}
          message={pending.value.inWeek ? 'Voltou para a lista de compras da semana.' : undefined}
          onUndo={undoRemove}
          onClose={undo.dismiss}
        />
      )}
    </KeyboardAvoidingView>
  );
}

function SectionHeader({ category, count }: { category: IngredientCategory; count?: number }) {
  const meta = CATEGORY_META[category];
  return (
    <View style={[styles.row, local.section]} accessibilityRole="header">
      <Emoji value={meta.emoji} />
      <Text style={local.sectionTitle}>{meta.label}</Text>
      {count != null && <Text style={styles.muted}>{count}</Text>}
    </View>
  );
}

function Emoji({ value }: { value: string }) {
  return (
    <View style={local.emojiWrap} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Text style={local.emoji}>{value}</Text>
    </View>
  );
}

/** Chip de algo que tem em casa: tocar tira da despensa (com Desfazer). */
function ShelfChip({ item, prep, onPress }: { item: ChipItem; prep: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.name}${item.dot ? ', usado nas receitas da semana' : ''}`}
      accessibilityHint="Toque para tirar da despensa"
      style={({ pressed }) => [local.chip, pressed && { backgroundColor: colors.primaryLight }]}
    >
      {prep ? <Ionicons name={KIND.PREP.icon} size={14} color={KIND.PREP.color} /> : item.dot ? <View style={local.dot} /> : null}
      <Text style={local.chipText} numberOfLines={1}>
        {item.name}
      </Text>
      <Ionicons name="close" size={14} color={colors.muted} />
    </Pressable>
  );
}

/** Categoria fechada ao adicionar: o "+" à direita abre os itens dela (e vira "−" para fechar). */
function CategoryRow({ row, onToggle }: { row: CategoryRowData; onToggle: () => void }) {
  const meta = CATEGORY_META[row.category];
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityState={{ expanded: row.open }}
      accessibilityLabel={`${meta.label}${row.owned ? `, ${row.owned} em casa` : ''}`}
      style={({ pressed }) => [styles.row, local.category, !row.first && local.pickDivider, pressed && { backgroundColor: colors.primaryLight }]}
    >
      <Emoji value={meta.emoji} />
      <View style={{ flex: 1 }}>
        <Text style={local.sectionTitle}>{meta.label}</Text>
        {row.owned > 0 && <Text style={styles.muted}>{`${row.owned} em casa`}</Text>}
      </View>
      <Ionicons name={row.open ? 'remove' : 'add'} size={24} color={colors.primary} />
    </Pressable>
  );
}

/** Linha do catálogo ao adicionar: "+" adiciona; com ✓, já está em casa (tocar tira). */
/** `query`: o que foi digitado na busca, em negrito no nome. */
function PickRow({ row, query, onPress }: { row: PickRowData; query: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: row.have }}
      accessibilityLabel={row.name}
      accessibilityHint={row.have ? 'Na despensa. Toque para tirar' : 'Toque para adicionar à despensa'}
      style={({ pressed }) => [
        styles.row,
        local.pick,
        row.nested && local.pickNested,
        !row.first && local.pickDivider,
        pressed && { backgroundColor: colors.primaryLight },
      ]}
    >
      {row.kind === 'prep' && <KindIcon kind="PREP" size={28} />}
      <Text style={[styles.body, { flex: 1 }]}>
        <Highlighted text={row.name} query={query} />
      </Text>
      {row.have && <Text style={local.haveText}>Em casa</Text>}
      <View style={[local.mark, row.have && local.markOn]}>
        <Ionicons name={row.have ? 'checkmark' : 'add'} size={row.have ? 16 : 18} color={row.have ? colors.onPrimary : colors.primary} />
      </View>
    </Pressable>
  );
}

/** Despensa vazia: marca de uma vez o que quase toda cozinha tem. */
function StarterCard({ names, onStart }: { names: string[]; onStart: () => void }) {
  const preview = names.slice(0, 7).map((n, i) => (i ? n.toLowerCase() : n));
  const rest = names.length - preview.length;
  return (
    <View style={[styles.card, local.starter]}>
      <Text style={local.starterEmoji} accessibilityElementsHidden importantForAccessibility="no">
        🧺
      </Text>
      <Text style={styles.emptyTitle}>Sua despensa está vazia</Text>
      <Text style={styles.emptySubtitle}>Comece com o básico que quase toda cozinha tem e ajuste depois.</Text>
      <Text style={[styles.muted, { textAlign: 'center' }]}>{`${preview.join(', ')}${rest > 0 ? ` e mais ${rest}` : ''}.`}</Text>
      <Button title="Começar com o básico" icon="checkmark-done-outline" onPress={onStart} style={{ alignSelf: 'stretch', marginTop: spacing.sm }} />
      <Text style={[styles.muted, { textAlign: 'center' }]}>{`Ou toque em “${ADD_LABEL}” para escolher um por um.`}</Text>
    </View>
  );
}

const local = StyleSheet.create({
  header: { padding: spacing.lg, gap: spacing.md },
  title: { fontFamily: fonts.serifSemiBold, fontSize: 20, color: colors.text },
  section: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm },
  emojiWrap: { width: 30, height: 30, borderRadius: radius.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 16 },
  sectionTitle: { flexShrink: 1, fontFamily: fonts.serifSemiBold, fontSize: 16, color: colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: spacing.md,
    paddingRight: 10,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    maxWidth: '100%',
  },
  chipText: { flexShrink: 1, fontSize: 14, color: colors.text },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary },
  legend: { gap: spacing.sm, paddingHorizontal: spacing.lg },
  empty: { textAlign: 'center', padding: spacing.xl },
  category: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, backgroundColor: colors.card },
  pick: { gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: 12, backgroundColor: colors.card },
  /** Item dentro de uma categoria aberta: alinhado ao título dela (depois do emoji). */
  pickNested: { paddingLeft: spacing.lg + 30 + spacing.sm },
  closeSearch: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  pickDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  haveText: { fontSize: 12, fontWeight: '600', color: colors.olive },
  mark: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  markOn: { backgroundColor: colors.olive, borderColor: colors.olive },
  starter: { marginHorizontal: spacing.lg, alignItems: 'center', gap: spacing.sm, padding: spacing.xl },
  starterEmoji: { fontSize: 40 },
});
