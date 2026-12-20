import Ionicons from '@expo/vector-icons/Ionicons';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { confirm } from '@/components/ConfirmDialog';
import { DayPicker } from '@/components/DayPicker';
import { DropdownMenu } from '@/components/DropdownMenu';
import { ModalScreen } from '@/components/ModalScreen';
import { KIND, KindIcon } from '@/components/RecipeKind';
import { RichText } from '@/components/RichText';
import { Sheet, SheetButton, useSheet, type SheetControls } from '@/components/Sheet';
import { colors, spacing } from '@/components/theme';
import { ErrorView } from '@/components/ErrorState';
import { toast } from '@/components/Toast';
import { Button, Checkbox, EmptyState, Loading, styles } from '@/components/ui';
import { useData } from '@/context/DataProvider';
import { formatShort, weekdayName } from '@/lib/dates';
import { UserFacingError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { getOriginAuthor, getPublicRecipeTree, originOf, publicCopyUses } from '@/lib/publicLibrary';
import { isSupabaseConfigured } from '@/lib/supabase';
import { parseRichText } from '@/lib/richText';
import { formatQuantity, type NeedsContext } from '@/lib/shopping';
import { PLATFORM_ICON, PLATFORM_LABEL, platformOf } from '@/lib/source';
import type { PublicRecipeTree, Recipe } from '@/lib/types';

export default function RecipeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getRecipe } = useData();
  // A folha é da tela: não reanima quando a receita pública termina de carregar.
  const sheet = useSheet();
  const own = getRecipe(id);
  return own ? <RecipeView recipe={own} sheet={sheet} /> : <PublicRecipeLoader id={id} sheet={sheet} />;
}

/** Receita que não está na coleção: busca na biblioteca pública. */
function PublicRecipeLoader({ id, sheet }: { id: string; sheet: SheetControls }) {
  const [tree, setTree] = useState<PublicRecipeTree | null | undefined>(undefined);
  const [error, setError] = useState<unknown>(null);
  const [retrying, setRetrying] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getPublicRecipeTree(id)
      .then((t) => {
        if (cancelled) return;
        setTree(t);
        setError(null);
      })
      .catch((e: unknown) => !cancelled && setError(e))
      .finally(() => !cancelled && setRetrying(false));
    return () => {
      cancelled = true;
    };
  }, [id, tick]);

  if (tree) return <RecipeView recipe={tree.root} tree={tree} sheet={sheet} />;
  return (
    <Sheet anim={sheet.anim} title="Receita" onClose={sheet.dismiss}>
      {error ? (
        <ErrorView
          error={error}
          context={{ title: 'Não foi possível abrir a receita' }}
          retrying={retrying}
          onRetry={() => {
            setRetrying(true);
            setTick((t) => t + 1);
          }}
          actions={<Button title="Voltar" variant="ghost" onPress={sheet.dismiss} />}
        />
      ) : tree === undefined ? (
        <Loading />
      ) : (
        <EmptyState icon="lock-closed-outline" title="Receita não encontrada" subtitle="Ela pode ter sido excluída ou deixado de ser pública." />
      )}
    </Sheet>
  );
}

function RecipeView({ recipe, tree, sheet }: { recipe: Recipe; tree?: PublicRecipeTree; sheet: SheetControls }) {
  const data = useData();
  const [pickingDay, setPickingDay] = useState(false);
  const [showingIngredients, setShowingIngredients] = useState(false);
  // "O que já peguei": segurar um item abre o modo de marcar (checkbox em cada item).
  // Fechar o modal não perde as marcas (dá para ir ver o preparo e voltar); "Concluir" limpa.
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set());
  const togglePicked = (itemId: string) => {
    const next = new Set(picked);
    if (!next.delete(itemId)) next.add(itemId);
    // Pegou tudo: vibra de "feito".
    if (next.size === recipe.items.length && next.size > picked.size) haptic.success();
    else haptic.tap();
    setPicked(next);
  };
  /** Segurar um item: entra no modo de marcar (se ainda não estiver) e marca esse item. */
  const startPicking = (itemId: string) => {
    if (picking) return togglePicked(itemId);
    haptic.step();
    setPicking(true);
    setPicked((prev) => new Set(prev).add(itemId));
  };
  const stopPicking = () => {
    haptic.tap();
    setPicking(false);
    setPicked(new Set());
  };
  const [busy, setBusy] = useState(false);
  const isPublicView = !!tree;
  // Receita salva de outra pessoa: fica na coleção, mas somente leitura.
  const isSavedCopy = !isPublicView && !!recipe.originRecipeId;
  const savedCopy = tree ? data.findCopyOf(originOf(tree.root)) : undefined;

  // Cópia salva: descobre o autor da original para o link do perfil (sem rede, fica só o nome).
  const originId = isSavedCopy ? recipe.originRecipeId : null;
  const [originAuthor, setOriginAuthor] = useState<{ forId: string; id: string; username: string | null } | null>(null);
  useEffect(() => {
    if (!originId || !isSupabaseConfigured) return;
    let cancelled = false;
    getOriginAuthor(originId)
      .then((a) => !cancelled && a && setOriginAuthor({ forId: originId, ...a }))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [originId]);
  const copyAuthor = originAuthor && originAuthor.forId === originId ? originAuthor : null;

  // Contexto do cálculo: a coleção, ou a árvore da receita pública.
  const { needsContext, ingredientName } = data;
  const ctx: NeedsContext = useMemo(() => {
    if (!tree) return needsContext;
    return {
      getRecipe: (rid) => (rid === tree.root.id ? tree.root : tree.subs[rid]),
      ingredientName: (iid) => tree.ingredientNames[iid] ?? ingredientName(iid),
    };
  }, [tree, needsContext, ingredientName]);

  const platform = platformOf(recipe.sourcePlatform);

  const saveToCollection = async () => {
    if (!tree) return null;
    setBusy(true);
    const copyId = await data.saveCopy(tree);
    setBusy(false);
    return copyId;
  };

  const addToWeek = async (date: string) => {
    setPickingDay(false);
    let recipeId: string | null = recipe.id;
    if (isPublicView) {
      recipeId = await saveToCollection();
      if (!recipeId) return;
    }
    if (await data.addMealPlan(date, recipeId)) {
      toast.success(
        'Adicionada à semana',
        `${recipe.name} foi planejada para ${weekdayName(date).toLowerCase()}, ${formatShort(date)}.${isPublicView && !savedCopy ? ' Ela também foi salva no seu caderno.' : ''}`,
        { action: { label: 'Ver semana', onPress: () => router.navigate('/semana') } },
      );
    }
  };

  const confirmDelete = async () => {
    // Outras pessoas usam uma cópia em receitas públicas: elas continuam, mas sem o seu nome.
    const uses = isSupabaseConfigured && !data.isGuest ? await publicCopyUses(recipe.id).catch(() => 0) : 0;
    const usesText =
      uses > 0
        ? ` ${uses === 1 ? 'Uma receita pública de outra pessoa usa' : `${uses} receitas públicas de outras pessoas usam`} ${recipe.kind === 'PREP' ? 'este preparo' : 'esta receita'}: ${uses === 1 ? 'ela continua' : 'elas continuam'} com a versão salva, mas o crédito a você será removido e vai aparecer "usuário".`
        : '';
    confirm({
      title: 'Excluir receita',
      message: `Excluir "${recipe.name}"? Ela também sai da sua semana.${usesText}`,
      confirmText: 'Excluir',
      destructive: true,
      onConfirm: async () => {
        if (!(await data.deleteRecipe(recipe.id))) return;
        toast.success('Receita excluída', recipe.name);
        sheet.dismiss();
      },
    });
  };

  /** Cópia salva desta receita no caderno (a própria, ou a da receita pública aberta). */
  const copyId = isSavedCopy ? recipe.id : savedCopy?.id;
  const isSaved = !!copyId;

  const save = async () => {
    const newId = await saveToCollection();
    if (!newId) return;
    toast.success('Salva no seu caderno', recipe.name);
    router.replace({ pathname: '/recipe/[id]', params: { id: newId } });
  };

  const confirmRemove = () =>
    confirm({
      title: 'Remover do caderno',
      message: `Remover "${recipe.name}" do seu caderno de receitas? Ela também sai da sua semana.`,
      confirmText: 'Remover',
      destructive: true,
      onConfirm: async () => {
        if (!copyId || !(await data.deleteRecipe(copyId))) return;
        toast.success('Removida do caderno', recipe.name);
        // Continua na receita, agora como não salva (versão pública).
        if (isSavedCopy && recipe.originRecipeId) router.replace({ pathname: '/recipe/[id]', params: { id: recipe.originRecipeId } });
      },
    });

  const author = (isPublicView ? tree.authorName : (copyAuthor?.username ?? recipe.originAuthorName)) ?? 'usuário';
  const isOwn = !isPublicView && !isSavedCopy;
  // Autor clicável: abre o perfil público (só quando se sabe quem é).
  const authorId = isPublicView ? tree.authorId : (copyAuthor?.id ?? null);
  const hasPreparation = parseRichText(recipe.preparation).length > 0;
  // Link da receita original: só o dono vê, a menos que a equipe tenha aprovado a receita (listed).
  // Cópias salvas só trazem o link quando a original estava aprovada.
  const showSource = !!recipe.sourceUrl && (isOwn || isSavedCopy || recipe.listed);
  const openSource = () =>
    Linking.openURL(recipe.sourceUrl!).catch(() => toast.error(new UserFacingError('Não foi possível abrir este link.', 'Link inválido')));

  // Compartilha como texto (cabe em qualquer app). Link para abrir no app só se a receita for pública:
  // privadas não abrem para outras pessoas. Cópia salva aponta para a original.
  const share = () => {
    const linkId = isOwn ? (recipe.visibility === 'PUBLIC' ? recipe.id : null) : isSavedCopy ? recipe.originRecipeId : recipe.id;
    const message = recipeShareText(recipe, ctx, linkId ? Linking.createURL(`/recipe/${linkId}`) : null);
    Share.share({ message, title: recipe.name }).catch(() => undefined);
  };

  const headerRight = isOwn ? (
    <DropdownMenu
      items={[
        {
          label: 'Editar',
          icon: 'create-outline',
          onPress: () => router.push({ pathname: '/recipe/form', params: { id: recipe.id } }),
        },
        { label: 'Compartilhar', icon: 'share-social-outline', onPress: share },
        { label: 'Excluir', icon: 'trash-outline', destructive: true, onPress: confirmDelete },
      ]}
      trigger={(open) => <SheetButton icon="ellipsis-vertical" label="Mais opções" onPress={open} />}
    />
  ) : (
    <>
      <SheetButton icon="share-social-outline" label="Compartilhar receita" onPress={share} />
      <SheetButton
        icon={isSaved ? 'bookmark' : 'bookmark-outline'}
        label={isSaved ? 'Remover do caderno' : 'Salvar no caderno'}
        active={isSaved}
        disabled={busy}
        onPress={isSaved ? confirmRemove : save}
      >
        {busy ? <ActivityIndicator color={colors.primary} size="small" /> : undefined}
      </SheetButton>
    </>
  );

  return (
    <>
      <Sheet
        anim={sheet.anim}
        kind={recipe.kind}
        title={recipe.name}
        subtitle={
          <RecipeMeta author={isOwn ? null : author} authorId={authorId} />
        }
        onClose={sheet.dismiss}
        closeButton={false}
        headerRight={headerRight}
        footer={
          <>
            <Button title="Adicionar à semana" icon="calendar-outline" loading={busy} onPress={() => setPickingDay(true)} />
            {showSource ? (
              <Button
                title={platform === 'site' ? 'Ver receita original' : `Ver no ${PLATFORM_LABEL[platform]}`}
                icon={PLATFORM_ICON[platform]}
                variant="ghost"
                onPress={openSource}
              />
            ) : null}
          </>
        }
      >
        {/* Descrição direto, sem título: autoria e data ficam no cabeçalho. */}
        {recipe.description ? <Text style={styles.body}>{recipe.description}</Text> : null}

        {/* Ingredientes: botão que abre o modal com os ingredientes e preparos (clicáveis), na ordem da receita */}
        {recipe.items.length > 0 && (
          <>
            <IngredientsButton count={recipe.items.length} onPress={() => setShowingIngredients(true)} />
            <ModalScreen
              visible={showingIngredients}
              title="Ingredientes"
              subtitle={picking ? `${picked.size} de ${recipe.items.length} já peguei` : recipe.name}
              onClose={() => setShowingIngredients(false)}
              actions={
                picking ? (
                  <Pressable
                    onPress={stopPicking}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityHint="Sai do modo de marcar e limpa as marcas"
                    style={({ pressed }) => [local.doneButton, pressed && { opacity: 0.6 }]}
                  >
                    <Text style={local.doneText}>Concluir</Text>
                  </Pressable>
                ) : null
              }
            >
              <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xl, gap: spacing.md }}>
                <View style={[styles.card, { padding: 0 }]}>
                  {recipe.items.map((item, idx) => {
                    // Entre dois ingredientes, a linha começa recuada; perto de um preparo, vai de ponta a ponta.
                    const prev = recipe.items[idx - 1];
                    const separator = idx > 0 && (
                      <View style={[styles.separator, !prev.subRecipeId && !item.subRecipeId && { marginLeft: spacing.md }]} />
                    );
                    const done = picked.has(item.id);
                    const check = picking && <Checkbox checked={done} />;
                    // Marcando, tocar marca ou desmarca; segurar sempre entra no modo marcando o item.
                    const pickProps = {
                      onLongPress: () => startPicking(item.id),
                      delayLongPress: 350,
                      accessibilityActions: picking ? undefined : [{ name: 'longpress' as const, label: 'Marcar o que já peguei' }],
                      onAccessibilityAction: () => startPicking(item.id),
                    };
                    if (!item.subRecipeId) {
                      const name = ctx.ingredientName(item.ingredientId!);
                      const qty = formatQuantity(item.quantity, item.unit);
                      return (
                        <View key={item.id}>
                          {separator}
                          <Pressable
                            {...pickProps}
                            onPress={picking ? () => togglePicked(item.id) : undefined}
                            accessibilityRole={picking ? 'checkbox' : undefined}
                            accessibilityState={picking ? { checked: done } : undefined}
                            accessibilityLabel={`${name}${qty ? `, ${qty}` : ''}`}
                            accessibilityHint={picking ? undefined : 'Segure para marcar o que já pegou'}
                            style={({ pressed }) => [
                              styles.row,
                              { paddingHorizontal: spacing.md, paddingVertical: spacing.md },
                              pressed && { backgroundColor: colors.primaryLight },
                            ]}
                          >
                            {check}
                            <Text style={[styles.body, { flex: 1 }, done && local.picked]}>{name}</Text>
                            <Text style={[local.qty, done && local.picked]}>{qty}</Text>
                          </Pressable>
                        </View>
                      );
                    }
                    const sub = ctx.getRecipe(item.subRecipeId);
                    const qty = formatQuantity(item.quantity, item.unit);
                    const count = sub?.items.length ?? 0;
                    const caption = sub ? ['Preparo', qty, `${count} ${count === 1 ? 'item' : 'itens'}`].filter(Boolean).join(' · ') : 'Preparo indisponível';
                    return (
                      <View key={item.id}>
                        {separator}
                        <Pressable
                          {...pickProps}
                          disabled={!sub && !picking}
                          onPress={() => {
                            if (picking) return togglePicked(item.id);
                            // Fecha o modal antes de navegar, senão ele fica por cima da nova tela.
                            setShowingIngredients(false);
                            router.push({ pathname: '/recipe/[id]', params: { id: item.subRecipeId! } });
                          }}
                          accessibilityRole={picking ? 'checkbox' : 'link'}
                          accessibilityState={picking ? { checked: done } : undefined}
                          accessibilityLabel={sub ? (picking ? `Preparo ${sub.name}` : `Preparo ${sub.name}. Abrir preparo`) : 'Preparo indisponível'}
                          style={({ pressed }) => [
                            styles.row,
                            { paddingHorizontal: spacing.md, paddingVertical: spacing.md, gap: spacing.md },
                            pressed && { backgroundColor: KIND.PREP.background },
                          ]}
                        >
                          {check}
                          <KindIcon kind="PREP" size={32} />
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[styles.body, { fontWeight: '600', color: sub ? colors.text : colors.muted }, done && local.picked]}
                              numberOfLines={1}
                            >
                              {sub?.name ?? 'Preparo'}
                            </Text>
                            <Text style={styles.muted}>{caption}</Text>
                          </View>
                          {sub && !picking && <Ionicons name="chevron-forward" size={18} color={colors.muted} />}
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
                {/* O gesto fica escondido: uma dica curta embaixo da lista. */}
                {!picking && <Text style={[styles.muted, { textAlign: 'center' }]}>Segure um item para marcar o que já pegou.</Text>}
              </ScrollView>
            </ModalScreen>
          </>
        )}

        {hasPreparation && (
          <Section title="Modo de preparo">
            <View style={styles.card}>
              <RichText value={recipe.preparation} />
            </View>
          </Section>
        )}
      </Sheet>

      <DayPicker visible={pickingDay} title={`Planejar "${recipe.name}"`} onClose={() => setPickingDay(false)} onSelect={addToWeek} />
    </>
  );
}

/** Receita em texto puro para compartilhar: nome, descrição, ingredientes, preparo e link (se houver). */
function recipeShareText(recipe: Recipe, ctx: NeedsContext, link: string | null): string {
  const parts: string[] = [`🍽️ ${recipe.name}`];
  if (recipe.description?.trim()) parts.push(recipe.description.trim());

  const items = recipe.items.map((item) => {
    const name = item.subRecipeId ? (ctx.getRecipe(item.subRecipeId)?.name ?? 'Preparo') : ctx.ingredientName(item.ingredientId!);
    const qty = formatQuantity(item.quantity, item.unit);
    return `• ${name}${qty ? ` — ${qty}` : ''}`;
  });
  if (items.length) parts.push(['Ingredientes:', ...items].join('\n'));

  const spansText = (spans: { text: string }[]) => spans.map((s) => s.text).join('');
  const prep = parseRichText(recipe.preparation).map((b) =>
    b.type === 'p' ? spansText(b.spans) : b.items.map((it, i) => `${b.type === 'ol' ? `${i + 1}.` : '•'} ${spansText(it)}`).join('\n'),
  );
  if (prep.length) parts.push(['Modo de preparo:', ...prep].join('\n'));

  if (link) parts.push(`Abrir no app: ${link}`);
  return parts.join('\n\n');
}

/**
 * Autoria embaixo do título: "Criada por fulano" ("Criada por mim" nas próprias).
 * O nome de outra pessoa abre o perfil público.
 */
function RecipeMeta({ author, authorId }: { author: string | null; authorId: string | null }) {
  return (
    <Text style={local.metaText} numberOfLines={2}>
      Criada por{' '}
      {author && authorId ? (
        // Só o nome tem cara de link.
        <Text
          style={{ color: colors.primary }}
          onPress={() => router.push({ pathname: '/user/[id]', params: { id: authorId } })}
          accessibilityRole="link"
          accessibilityHint="Abre o perfil"
          suppressHighlighting={false}
        >
          {author}
        </Text>
      ) : (
        (author ?? 'mim')
      )}
    </Text>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={styles.subtitle}>{title}</Text>
      {children}
    </View>
  );
}

/** Cartão "Ingredientes" com a contagem num círculo à direita; abre a lista num modal. */
function IngredientsButton({ count, onPress }: { count: number; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Ingredientes, ${count} ${count === 1 ? 'item' : 'itens'}. Ver lista`}
      style={({ pressed }) => [styles.card, styles.row, { gap: spacing.md }, pressed && { backgroundColor: colors.primaryLight }]}
    >
      <Text style={[styles.subtitle, { flex: 1 }]}>Ingredientes</Text>
      <View style={local.countCircle}>
        <Text style={local.countText}>{count}</Text>
      </View>
    </Pressable>
  );
}

const local = StyleSheet.create({
  metaText: { fontSize: 13, color: colors.muted, fontWeight: '500' },
  qty: { fontSize: 14, color: colors.muted, fontWeight: '600' },
  /** Item que já pegou: riscado e apagado. */
  picked: { textDecorationLine: 'line-through', color: colors.muted },
  doneButton: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: 999, backgroundColor: colors.primaryLight },
  doneText: { fontSize: 14, fontWeight: '700', color: colors.primary },
  countCircle: {
    minWidth: 30,
    height: 30,
    borderRadius: 15,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
  },
  countText: { fontSize: 14, fontWeight: '700', color: colors.primary },
});
