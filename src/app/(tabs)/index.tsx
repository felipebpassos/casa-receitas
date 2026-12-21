import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { NewRecipeDialog } from '@/components/NewRecipeDialog';
import { Onboarding } from '@/components/Onboarding';
import { RecipeCard } from '@/components/RecipeListItem';
import { KIND } from '@/components/RecipeKind';
import { activeFilterCount, DEFAULT_FILTERS, FilterButton, FilterPanel, type RecipeFilters } from '@/components/RecipeFilters';
import { EmptyNotebookArt } from '@/components/EmptyNotebookArt';
import { colors, radius, spacing } from '@/components/theme';
import { Button, EmptyState, SearchBar, styles } from '@/components/ui';
import { useData } from '@/context/DataProvider';
import { useFilteredRecipes } from '@/hooks/useFilteredRecipes';
import { useOnboarding } from '@/hooks/useOnboarding';
import { askLocationOnce } from '@/lib/uf';

export default function RecipesScreen() {
  // Atalhos de outras telas: ?tab=mine / ?tab=saved já abrem filtrando pela origem;
  // ?tab=new abre a escolha de Receita/Preparo para cadastrar.
  const { tab: tabParam } = useLocalSearchParams<{ tab?: string }>();
  const requestedOrigin = tabParam === 'mine' ? 'MINE' : tabParam === 'saved' ? 'SAVED' : null;
  const [filters, setFilters] = useState<RecipeFilters>(
    requestedOrigin ? { ...DEFAULT_FILTERS, origin: requestedOrigin } : DEFAULT_FILTERS,
  );
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(tabParam === 'new');
  const [seenParam, setSeenParam] = useState(tabParam);
  if (tabParam !== seenParam) {
    setSeenParam(tabParam);
    if (requestedOrigin) setFilters((f) => ({ ...f, origin: requestedOrigin }));
    if (tabParam === 'new') setCreating(true);
  }
  // Limpa o parâmetro para que o mesmo atalho funcione de novo depois.
  useEffect(() => {
    if (tabParam) router.setParams({ tab: undefined });
  }, [tabParam]);
  // Ao trocar para outra aba do menu, desfaz o filtro de origem (vindo de um atalho, por exemplo):
  // quem retorna vê o caderno inteiro. Feito na saí­da para não sobrescrever um atalho como ?tab=saved.
  // Abrir uma receita por cima não conta: a aba ativa continua sendo esta.
  const navigation = useNavigation();
  useFocusEffect(
    useCallback(
      () => () => {
        const { routes, index } = navigation.getState() ?? {};
        if (routes && index != null && routes[index]?.name !== 'index') setFilters((f) => ({ ...f, origin: 'ALL' }));
      },
      [navigation],
    ),
  );

  const { isGuest, ready, recipes } = useData();
  const list = useFilteredRecipes(query, filters);
  // Quem acabou de instalar (caderno vazio) vê, uma vez, o que dá para fazer no app.
  const onboarding = useOnboarding(ready && recipes.length === 0);
  // Localização: pedida ao abrir o app (esta é a primeira tela), uma vez só; negada, não pergunta de novo.
  // Espera os dados e, para quem vê o onboarding, que ele termine: a janela do sistema não vai por cima dele.
  const { settled: onboardingSettled, visible: onboardingVisible } = onboarding;
  useEffect(() => {
    if (ready && onboardingSettled && !onboardingVisible) void askLocationOnce();
  }, [ready, onboardingSettled, onboardingVisible]);
  // Primeiro as próprias, depois as salvas de outras pessoas. Grupo vazio não aparece.
  const sections = useMemo(
    () =>
      [
        { key: 'MINE', title: 'Minhas', data: list.filter((r) => !r.originRecipeId) },
        { key: 'SAVED', title: 'Salvas', data: list.filter((r) => !!r.originRecipeId) },
      ].filter((s) => s.data.length > 0),
    [list],
  );

  return (
    <View style={styles.screen}>
      <View style={[styles.row, { padding: spacing.lg }]}>
        <SearchBar value={query} onChangeText={setQuery} placeholder="Buscar no seu caderno..." style={{ flex: 1 }} />
        <FilterButton count={activeFilterCount(filters)} onPress={() => setFiltersOpen(true)} />
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 96, gap: spacing.sm }}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <GroupHeader title={section.title} count={section.data.length} first={section.key === sections[0]?.key} />
        )}
        renderItem={({ item }) => <RecipeCard recipe={item} />}
        ListEmptyComponent={<Empty query={query} filters={filters} />}
      />

      <Pressable
        onPress={() => setCreating(true)}
        accessibilityLabel="Cadastrar receita ou preparo"
        style={({ pressed }) => ({
          position: 'absolute',
          right: spacing.lg,
          bottom: spacing.lg,
          width: 60,
          height: 60,
          borderRadius: radius.pill,
          backgroundColor: colors.primary,
          alignItems: 'center',
          justifyContent: 'center',
          // Sombra suave na cor da marca (boxShadow funciona igual no Android, iOS e web).
          boxShadow: pressed
            ? '0 2px 6px rgba(200, 96, 58, 0.35)'
            : '0 8px 20px rgba(200, 96, 58, 0.35), 0 2px 6px rgba(61, 52, 46, 0.15)',
          transform: [{ scale: pressed ? 0.94 : 1 }],
        })}
      >
        <Ionicons name="add" size={30} color={colors.onPrimary} />
      </Pressable>

      <Onboarding visible={onboarding.visible} onDone={onboarding.done} />

      <FilterPanel visible={filtersOpen} value={filters} onChange={setFilters} onClose={() => setFiltersOpen(false)} resultCount={list.length} />

      <NewRecipeDialog
        visible={creating}
        onClose={() => setCreating(false)}
        onSelect={(choice) => {
          setCreating(false);
          if (choice.method === 'manual') router.push({ pathname: '/recipe/new', params: { kind: choice.kind } });
          // IA e importação exigem conta: sem login, vai direto para a tela de entrar.
          else if (isGuest) router.push('/account');
          else if (choice.method === 'ai') router.push({ pathname: '/recipe/import', params: { mode: 'idea', goal: choice.goal } });
          else router.push({ pathname: '/recipe/import', params: { mode: 'social' } });
        }}
      />
    </View>
  );
}

function Empty({ query, filters: { kind, origin } }: { query: string; filters: RecipeFilters }) {
  if (query) return <EmptyState icon="search" title="Nada encontrado" subtitle={`Nada com "${query}" no nome ou nos ingredientes.`} />;
  if (origin === 'SAVED') {
    const title = { ALL: 'Nada salvo ainda', RECIPE: 'Nenhuma receita salva', PREP: 'Nenhum preparo salvo' }[kind];
    return (
      <EmptyState
        icon={kind === 'ALL' ? 'bookmark-outline' : KIND[kind].icon}
        title={title}
        subtitle="Encontre receitas de outras pessoas em Explorar e salve no seu caderno."
      />
    );
  }
  if (origin === 'MINE' && kind === 'ALL') {
    return <EmptyState icon="book-outline" title="Nenhuma receita sua ainda" subtitle="Toque em + para cadastrar uma receita ou um preparo." />;
  }
  if (kind !== 'ALL') {
    return (
      <EmptyState
        icon={KIND[kind].icon}
        title={kind === 'RECIPE' ? 'Nenhuma receita ainda' : 'Nenhum preparo ainda'}
        subtitle={`Toque em + e escolha ${KIND[kind].label}. Ex.: ${KIND[kind].examples}`}
      />
    );
  }
  // Caderno vazio (a primeira tela depois de instalar): a ilustração no lugar do ícone.
  return (
    <View style={styles.empty}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <EmptyNotebookArt width={180} />
      </View>
      <Text style={styles.emptyTitle}>Seu caderno está vazio</Text>
      <Text style={styles.emptySubtitle}>Toque em + para cadastrar uma receita ou salve receitas de outras pessoas em Explorar.</Text>
      <Button title="Explorar receitas" icon="search" variant="ghost" onPress={() => router.push('/explorar')} style={{ marginTop: spacing.xs }} />
    </View>
  );
}

/** Cabeçalho de um grupo do caderno: rótulo à esquerda com o total entre parênteses e uma divisória embaixo. */
function GroupHeader({ title, count, first }: { title: string; count: number; first: boolean }) {
  return (
    <View style={[local.groupHeader, !first && { marginTop: spacing.md }]} accessibilityRole="header">
      <Text style={styles.label}>
        {title} <Text style={local.groupCount}>({count})</Text>
      </Text>
    </View>
  );
}

const local = StyleSheet.create({
  groupHeader: {
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  groupCount: { fontWeight: '400' },
});
