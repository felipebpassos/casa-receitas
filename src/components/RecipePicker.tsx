import { useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useData } from '@/context/DataProvider';
import { useFilteredRecipes } from '@/hooks/useFilteredRecipes';
import type { Recipe } from '@/lib/types';
import { ModalScreen } from './ModalScreen';
import { activeFilterCount, DEFAULT_FILTERS, FilterButton, FilterPanel, type RecipeFilters } from './RecipeFilters';
import { KindIcon } from './RecipeKind';
import { colors, spacing } from './theme';
import { SearchBar, styles } from './ui';

/** Escolhe uma receita da sua coleção (para a semana). Mesma busca, filtros e ordem da aba Receitas. */
export function RecipePicker({
  visible,
  title,
  onClose,
  onSelect,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  onSelect: (recipe: Recipe) => void;
}) {
  const { recipes } = useData();
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<RecipeFilters>(DEFAULT_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const results = useFilteredRecipes(query, filters);

  // Cada escolha começa do zero: sem busca e sem filtro.
  const reset = () => {
    setQuery('');
    setFilters(DEFAULT_FILTERS);
  };

  return (
    <ModalScreen
      visible={visible}
      title={title}
      onClose={() => {
        reset();
        onClose();
      }}
    >
      <View style={[styles.row, { padding: spacing.lg }]}>
        <SearchBar value={query} onChangeText={setQuery} placeholder="Buscar por nome ou ingrediente..." style={{ flex: 1 }} />
        <FilterButton count={activeFilterCount(filters)} onPress={() => setFiltersOpen(true)} />
      </View>
      <FlatList
        data={results}
        keyExtractor={(r) => r.id}
        keyboardShouldPersistTaps="handled"
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => {
              reset();
              onSelect(item);
            }}
            style={({ pressed }) => [
              styles.row,
              { gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: 14, backgroundColor: pressed ? colors.primaryLight : colors.card },
            ]}
          >
            <KindIcon kind={item.kind} size={36} />
            <View style={{ flex: 1 }}>
              <Text style={styles.subtitle} numberOfLines={1}>
                {item.name}
              </Text>
              {item.originAuthorName ? <Text style={styles.muted}>por {item.originAuthorName}</Text> : null}
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          <Text style={[styles.muted, { textAlign: 'center', padding: spacing.xl }]}>
            {recipes.length === 0 ? 'Seu caderno de receitas está vazio. Cadastre ou salve receitas na aba Receitas.' : 'Nenhuma receita encontrada.'}
          </Text>
        }
      />

      <FilterPanel visible={filtersOpen} value={filters} onChange={setFilters} onClose={() => setFiltersOpen(false)} resultCount={results.length} />
    </ModalScreen>
  );
}
