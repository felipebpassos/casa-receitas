import { useMemo, useState } from 'react';
import { Pressable, SectionList, Text, View } from 'react-native';
import { useData } from '@/context/DataProvider';
import { usePantry } from '@/context/PantryProvider';
import { haptic } from '@/lib/haptics';
import { normalizeSearch } from '@/lib/shopping';
import { ModalScreen } from './ModalScreen';
import { KIND, KindIcon } from './RecipeKind';
import { colors, spacing } from './theme';
import { Checkbox, Segmented, SearchBar, styles } from './ui';

type Tab = 'ingredients' | 'preps';
type Entry = { id: string; name: string };

/** "1 item" / "12 itens" */
export const itemCount = (n: number) => `${n} ${n === 1 ? 'item' : 'itens'}`;

/**
 * Despensa: checklist do que tem em casa (ingredientes do catálogo e preparos prontos), sem quantidade.
 * É o mesmo estado dos riscos da lista de compras. Os marcados ficam no topo, na ordem de quando a
 * tela abriu: marcar e desmarcar não muda nada de lugar até abrir de novo.
 */
export function PantryModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { catalog, recipes } = useData();
  const pantry = usePantry();
  const [tab, setTab] = useState<Tab>('ingredients');
  const [query, setQuery] = useState('');

  const preps = useMemo(() => recipes.filter((r) => r.kind === 'PREP'), [recipes]);
  const has = (t: Tab, id: string) => (t === 'ingredients' ? pantry.ingredients : pantry.preps).has(id);
  const count = catalog.filter((i) => pantry.ingredients.has(i.id)).length + preps.filter((r) => pantry.preps.has(r.id)).length;

  // O que estava marcado ao abrir vai para o topo (ajuste durante o render, sem efeito).
  const [pinned, setPinned] = useState<ReadonlySet<string> | null>(null);
  if (visible && !pinned && pantry.loaded) setPinned(new Set([...pantry.ingredients, ...pantry.preps]));
  else if (!visible && pinned) setPinned(null);

  const q = normalizeSearch(query);
  const sections = useMemo(() => {
    const source: Entry[] = tab === 'ingredients' ? catalog : preps;
    const found = source.filter((e) => !q || normalizeSearch(e.name).includes(q));
    const top = found.filter((e) => pinned?.has(e.id));
    const rest = found.filter((e) => !pinned?.has(e.id));
    const restTitle = tab === 'ingredients' ? 'Ingredientes' : KIND.PREP.plural;
    return [
      { key: 'pinned', title: 'Na despensa', data: top },
      // Sem nada marcado, a lista começa direto, sem títulos.
      { key: 'rest', title: top.length ? restTitle : null, data: rest },
    ].filter((s) => s.data.length > 0);
  }, [tab, catalog, preps, q, pinned]);

  const toggle = (id: string) => {
    haptic.tap();
    if (tab === 'ingredients') pantry.setIngredient(id, !pantry.ingredients.has(id));
    else pantry.setPrep(id, !pantry.preps.has(id));
  };

  const close = () => {
    setQuery('');
    onClose();
  };

  return (
    <ModalScreen visible={visible} title="Despensa" subtitle={count ? `${itemCount(count)} em casa` : 'O que você tem em casa'} onClose={close}>
      <View style={{ padding: spacing.lg, gap: spacing.md }}>
        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: 'ingredients', label: 'Ingredientes' },
            { value: 'preps', label: KIND.PREP.plural, icon: KIND.PREP.icon },
          ]}
        />
        <SearchBar value={query} onChangeText={setQuery} placeholder={tab === 'ingredients' ? 'Buscar ingrediente...' : 'Buscar preparo...'} />
        <Text style={styles.muted}>
          {tab === 'ingredients'
            ? 'Marque o que você tem em casa. Na lista de compras, esses ingredientes já aparecem riscados.'
            : 'Marque os preparos que você tem prontos (ex.: molho no congelador). Na lista de compras, os ingredientes deles não entram.'}
        </Text>
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(e) => e.id}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
        ItemSeparatorComponent={Separator}
        renderSectionHeader={({ section }) => (section.title ? <Text style={[styles.label, { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm }]}>{section.title}</Text> : null)}
        renderItem={({ item }) => <Row entry={item} prep={tab === 'preps'} checked={has(tab, item.id)} onToggle={() => toggle(item.id)} />}
        ListEmptyComponent={
          <Text style={[styles.muted, { textAlign: 'center', padding: spacing.xl }]}>
            {q
              ? tab === 'ingredients'
                ? 'Nenhum ingrediente com esse nome.'
                : 'Nenhum preparo com esse nome.'
              : 'Você ainda não tem preparos. Cadastre um no + do caderno (escolha Preparo). Ex.: arroz, molho de tomate.'}
          </Text>
        }
      />
    </ModalScreen>
  );
}

function Row({ entry, prep, checked, onToggle }: { entry: Entry; prep: boolean; checked: boolean; onToggle: () => void }) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={entry.name}
      style={({ pressed }) => [
        styles.row,
        { gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: 14, backgroundColor: pressed ? colors.primaryLight : colors.card },
      ]}
    >
      <Checkbox checked={checked} />
      {prep && <KindIcon kind="PREP" size={28} />}
      <Text style={[styles.body, { flex: 1 }]}>{entry.name}</Text>
    </Pressable>
  );
}

const Separator = () => <View style={styles.separator} />;
