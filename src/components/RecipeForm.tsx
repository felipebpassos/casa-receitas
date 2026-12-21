import Ionicons from '@expo/vector-icons/Ionicons';
import { router, usePreventRemove } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { useData } from '@/context/DataProvider';
import { useAiQuota } from '@/hooks/useAiQuota';
import { useFormValidation } from '@/hooks/useFormValidation';
import { adjustRequest, importRecipe } from '@/lib/aiImport';
import { cleanAdjustment } from '@/lib/aiInput';
import { haptic } from '@/lib/haptics';
import { newId, nowIso } from '@/lib/ids';
import { listedOriginIds } from '@/lib/publicLibrary';
import { loadLastPublish, saveLastPublish } from '@/lib/publishPreference';
import { sanitizeRichText } from '@/lib/richText';
import { allowedSubRecipes, UNITS } from '@/lib/shopping';
import { requestPreps, toImportDraft, type ImportDraft, type UnmatchedItem } from '@/lib/recipeImport';
import { PLATFORM_LABEL, parseSource } from '@/lib/source';
import type { Ingredient, Recipe, RecipeKind } from '@/lib/types';
import { NO_QUANTITY_UNIT, parseQuantity, recipeSchema, type FieldErrors } from '@/lib/validation';
import { AdjustField } from './AiWizard';
import { AiLoading } from './AiLoading';
import { ConfirmDialog, type ConfirmOptions } from './ConfirmDialog';
import { ItemPicker } from './ItemPicker';
import { KIND, KindIcon } from './RecipeKind';
import { RecipePreview, type PreviewSection } from './RecipePreview';
import { ReorderList } from './ReorderList';
import { RichTextField } from './RichTextField';
import { SaveCelebration } from './SaveCelebration';
import { colors, spacing } from './theme';
import { toast } from './Toast';
import { Button, ChipSelect, Field, FieldError, IconButton, Input, Segmented, styles, Toggle } from './ui';
import { Sheet, useSheet } from './Sheet';


type Row = {
  key: string;
  ingredientId: string | null;
  subRecipeId: string | null;
  name: string;
  quantity: string;
  unit: string | null;
};

/** Etapas do cadastro (a edição continua numa tela só). */
type Step = 1 | 2 | 3;
const STEP_TITLE: Record<2 | 3, string> = { 2: 'Instruções (opcional)', 3: 'Publicar' };
/** Campos validados ao avançar de cada etapa. */
const STEP_FIELDS: Record<1 | 2, (path: string) => boolean> = {
  1: (p) => p === 'name' || p === 'description' || p === 'items' || p.startsWith('items['),
  2: (p) => p === 'preparation' || p === 'source',
};

const toRows = (recipe: Recipe | undefined, nameOf: (r: Recipe['items'][number]) => string): Row[] =>
  (recipe?.items ?? []).map((i) => ({
    key: i.id,
    ingredientId: i.ingredientId,
    subRecipeId: i.subRecipeId,
    name: nameOf(i),
    quantity: i.quantity != null ? String(i.quantity).replace('.', ',') : '',
    unit: i.unit,
  }));

/** Quantidade de um item em texto curto, para a lista de reordenar ("200 g", "a gosto"). */
const rowDetail = (r: Row) => (r.unit === NO_QUANTITY_UNIT ? NO_QUANTITY_UNIT : r.quantity.trim() ? `${r.quantity.trim()} ${r.unit ?? ''}`.trim() : '');

/** Move um item da posição `from` para `to`. */
function moved<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/**
 * Formulário de receita/preparo.
 * - Edição (`existing`): tela única, como sempre foi.
 * - Cadastro: folha em 3 etapas (nome e ingredientes → preparo → resumo e publicar).
 *   Vindo da IA (`draft`), já abre no resumo, com atalhos para editar cada parte.
 * A ordem dos ingredientes é a da lista (dá para reordenar) e é a mesma ao exibir a receita.
 */
export function RecipeForm({ existing, initialKind, draft }: { existing?: Recipe; initialKind?: RecipeKind; draft?: ImportDraft | null }) {
  const data = useData();
  const isEdit = !!existing;
  const isCopy = !!existing?.originRecipeId;
  // O tipo vem do "+" (manual) ou da IA (rascunho). Só o rascunho da IA pode trocar, no resumo.
  const [kind, setKind] = useState<RecipeKind>(() => existing?.kind ?? draft?.kind ?? initialKind ?? 'RECIPE');
  const meta = KIND[kind];
  const isPrep = kind === 'PREP';

  const [recipeId] = useState(() => existing?.id ?? newId());
  const [name, setName] = useState(existing?.name ?? draft?.name ?? '');
  const [description, setDescription] = useState(existing?.description ?? draft?.description ?? '');
  // Receitas antigas (texto puro) já abrem convertidas em HTML no editor.
  const [initialPreparation] = useState(() => sanitizeRichText(existing ? existing.preparation : draft?.preparation));
  const [preparation, setPreparation] = useState(initialPreparation);
  const [source, setSource] = useState(existing?.sourceUrl ?? draft?.sourceUrl ?? '');
  const [isPublic, setIsPublic] = useState(existing?.visibility === 'PUBLIC');
  /** Itens do rascunho da IA → linhas do formulário. Preparo: só se ainda existir (pode ter sido apagado no meio do caminho). */
  const draftRows = (d: ImportDraft): Row[] =>
    d.items
      .filter((i) => !i.subRecipeId || !!data.getRecipe(i.subRecipeId))
      .map((i) => ({ key: newId(), ingredientId: i.ingredientId, subRecipeId: i.subRecipeId, name: i.name, quantity: i.quantity, unit: i.unit }));
  const draftUnmatched = (d: ImportDraft) => d.unmatched.map((u) => ({ ...u, key: newId() }));
  const [rows, setRows] = useState<Row[]>(() =>
    existing || !draft
      ? toRows(existing, (i) => (i.ingredientId ? data.ingredientName(i.ingredientId) : data.getRecipe(i.subRecipeId!)?.name ?? 'Receita'))
      : draftRows(draft),
  );
  // Ingredientes da IA que não estão no catálogo: a pessoa escolhe um equivalente ou remove.
  const [unmatched, setUnmatched] = useState<(UnmatchedItem & { key: string })[]>(() => (draft ? draftUnmatched(draft) : []));
  const [replacing, setReplacing] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  // Reordenar ingredientes: modo com a lista compacta; enquanto arrasta, a folha não rola.
  const [reordering, setReordering] = useState(false);
  const [dragging, setDragging] = useState(false);
  const moveRow = useCallback((from: number, to: number) => setRows((prev) => moved(prev, from, to)), []);

  // --- só no cadastro
  // Rascunho da IA já abre no resumo: a pessoa confere e edita só o que quiser.
  const [step, setStep] = useState<Step>(draft ? 3 : 1);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [shakeSignal, setShakeSignal] = useState(0);
  /** Para onde ir ao sair do cadastro (fechar ou abrir a receita criada). */
  const [exit, setExit] = useState<'back' | { recipeId: string } | null>(null);
  const [celebration, setCelebration] = useState<{ title: string; subtitle?: string; recipeId: string } | null>(null);
  // Texto inicial do editor ao (re)montar a etapa 2: o que já foi escrito até então.
  const [editorSeed, setEditorSeed] = useState(initialPreparation);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const sheet = useSheet();

  // "Gerar novamente" do resumo da IA: o pedido original + todos os ajustes pedidos, gerado do zero.
  // Os ajustes somam a cada geração (se um contradizer outro, vale o último).
  const request = draft?.request ?? null;
  const quota = useAiQuota(!!request && !data.isGuest);
  const [adjustment, setAdjustment] = useState('');
  const [adjustments, setAdjustments] = useState<string[]>([]);
  const [regenerating, setRegenerating] = useState(false);

  /** Troca tudo pelo rascunho novo (o que foi editado à mão antes é substituído). */
  const applyDraft = (d: ImportDraft) => {
    const html = sanitizeRichText(d.preparation);
    setName(d.name);
    setDescription(d.description);
    setPreparation(html);
    setEditorSeed(html);
    setSource(d.sourceUrl);
    setRows(draftRows(d));
    setUnmatched(draftUnmatched(d));
    setReordering(false);
  };

  const regenerate = async () => {
    if (!request || regenerating) return;
    const applied = [...adjustments, cleanAdjustment(adjustment)].filter(Boolean);
    setRegenerating(true);
    try {
      // Gera de novo no tipo escolhido no resumo (que pode ter sido trocado).
      const { recipe, usage } = await importRecipe(adjustRequest({ ...request, kind }, applied));
      quota.setQuota(usage);
      applyDraft(toImportDraft(recipe, data.catalog, kind, requestPreps(request, data.recipes)));
      setAdjustments(applied);
      setAdjustment('');
      haptic.success();
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    } catch (e) {
      haptic.warning();
      toast.error(e, { title: `Não foi possível gerar ${meta.the}` });
    } finally {
      setRegenerating(false);
    }
  };

  // Cadastro: o "publicar" começa com a última escolha feita (privado se nunca cadastrou).
  const touchedPublic = useRef(false);
  useEffect(() => {
    if (isEdit) return;
    let cancelled = false;
    loadLastPublish().then((v) => {
      if (!cancelled && !touchedPublic.current) setIsPublic(v);
    });
    return () => {
      cancelled = true;
    };
  }, [isEdit]);
  const changePublic = (v: boolean) => {
    touchedPublic.current = true;
    haptic.tap();
    setIsPublic(v);
  };

  const parsedSource = parseSource(source);
  // Preparos levam só ingredientes; receitas podem usar preparos.
  const allowedPreps = useMemo(
    () => (isPrep ? [] : allowedSubRecipes(data.recipes, recipeId).filter((r) => !rows.some((row) => row.subRecipeId === r.id))),
    [isPrep, data.recipes, recipeId, rows],
  );

  const addIngredient = (ingredient: Ingredient) => {
    setPicking(false);
    const defaultUnit = ingredient.unit ?? ingredient.allowedUnits?.[0] ?? 'unidade';
    const pending = replacing ? unmatched.find((u) => u.key === replacing) : undefined;
    setReplacing(null);
    if (pending) {
      // Troca um ingrediente "não encontrado" pelo do catálogo, mantendo quantidade e unidade (se valer).
      setUnmatched((prev) => prev.filter((u) => u.key !== pending.key));
      const allowed = ingredient.allowedUnits;
      const unit =
        pending.unit === NO_QUANTITY_UNIT || (pending.unit && (!allowed?.length || allowed.includes(pending.unit))) ? pending.unit : defaultUnit;
      if (rows.some((r) => r.ingredientId === ingredient.id)) return;
      setRows((prev) => [
        ...prev,
        { key: newId(), ingredientId: ingredient.id, subRecipeId: null, name: ingredient.name, quantity: unit === NO_QUANTITY_UNIT ? '' : pending.quantity, unit },
      ]);
      return;
    }
    setRows((prev) => [...prev, { key: newId(), ingredientId: ingredient.id, subRecipeId: null, name: ingredient.name, quantity: '', unit: defaultUnit }]);
  };

  const removeUnmatched = (key: string) => setUnmatched((prev) => prev.filter((u) => u.key !== key));
  const replaceUnmatched = (key: string) => {
    setReplacing(key);
    setPicking(true);
  };

  const addSubRecipe = (recipe: Recipe) => {
    setPicking(false);
    if (replacing) removeUnmatched(replacing);
    setReplacing(null);
    setRows((prev) => [...prev, { key: newId(), ingredientId: null, subRecipeId: recipe.id, name: recipe.name, quantity: '', unit: null }]);
  };

  const updateRow = (key: string, patch: Partial<Row>) => setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const removeRow = (key: string) => setRows((prev) => prev.filter((r) => r.key !== key));

  const cleanPreparation = useMemo(() => sanitizeRichText(preparation), [preparation]);
  const canPublish = !isCopy && !data.isGuest;
  const willPublish = isPublic && canPublish;

  // Preparo salvo de outra pessoa só vai numa receita pública se o original estiver aprovado pela
  // equipe (listado); a cópia então fica pública junto, com o crédito do autor. Já pública, segue valendo.
  const copiedPreps = useMemo(
    () =>
      rows
        .map((r) => (r.subRecipeId ? data.getRecipe(r.subRecipeId) : undefined))
        .filter((r): r is Recipe => !!r?.originRecipeId && r.visibility !== 'PUBLIC'),
    [rows, data],
  );
  const originKey = [...new Set(copiedPreps.map((r) => r.originRecipeId!))].sort().join(',');
  const [listedOrigins, setListedOrigins] = useState<{ key: string; ids: Set<string> } | null>(null);
  useEffect(() => {
    if (!originKey || !willPublish || listedOrigins?.key === originKey) return;
    let cancelled = false;
    listedOriginIds(originKey.split(','))
      .then((ids) => !cancelled && setListedOrigins({ key: originKey, ids }))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [originKey, willPublish, listedOrigins?.key]);
  // Sem a resposta (ex.: sem rede) não bloqueia aqui: o servidor confere ao salvar.
  const blockedPrep =
    willPublish && listedOrigins?.key === originKey ? (copiedPreps.find((r) => !listedOrigins.ids.has(r.originRecipeId!)) ?? null) : null;
  const form = useFormValidation(recipeSchema, { name, description, preparation: cleanPreparation, source, items: rows });
  const { errors } = form;

  /** Algo a corrigir: aviso, vibração e (no cadastro) um tremidinho na folha. */
  const complain = (title: string, message: string) => {
    toast.warning(title, message, { icon: 'alert-circle' });
    if (!isEdit) {
      haptic.warning();
      setShakeSignal((n) => n + 1);
    }
  };

  /** Preparo que usa outro preparo (antigo, ou rascunho da IA trocado para Preparo): precisa tirar antes de salvar. */
  const nestedPrepRow = rows.find((r) => r.subRecipeId);
  const nestedPrep = () => {
    const nested = isPrep ? nestedPrepRow : undefined;
    if (nested) complain('Preparos levam só ingredientes', `Remova "${nested.name}" para salvar.`);
    return !!nested;
  };

  const buildRecipe = (v: { name: string; description: string; preparation: string }): Recipe => {
    const now = nowIso();
    return {
      id: recipeId,
      kind,
      name: v.name,
      description: v.description || null,
      preparation: v.preparation || null,
      sourceUrl: parsedSource?.url ?? null,
      sourcePlatform: parsedSource?.platform ?? null,
      visibility: willPublish ? 'PUBLIC' : 'PRIVATE',
      listed: existing?.listed ?? false,
      originRecipeId: existing?.originRecipeId ?? null,
      originAuthorName: existing?.originAuthorName ?? null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      items: rows.map((r) => {
        const quantity = r.unit === NO_QUANTITY_UNIT ? null : parseQuantity(r.quantity);
        return {
          id: r.key,
          ingredientId: r.ingredientId,
          subRecipeId: r.subRecipeId,
          quantity,
          unit: r.ingredientId ? r.unit : quantity != null ? r.unit : null,
        };
      }),
    };
  };

  const save = async () => {
    const result = form.check();
    if (!result.ok) {
      // A lista compacta de reordenar esconde os campos: volta aos cards para mostrar o erro.
      setReordering(false);
      // No cadastro, leva à etapa do primeiro erro (ex.: salvando direto do resumo da IA).
      if (!isEdit) {
        const firstPath = Object.keys(result.errors)[0] ?? '';
        const target: Step = STEP_FIELDS[1](firstPath) ? 1 : 2;
        if (target !== step) goTo(target);
      }
      complain('Confira os campos destacados', result.first);
      return;
    }
    if (!isEdit && unmatched.length > 0) {
      goTo(1);
      complain('Ingredientes não encontrados', 'Escolha um equivalente no catálogo ou remova os itens destacados.');
      return;
    }
    if (nestedPrep()) return;
    if (blockedPrep) {
      complain('Não dá para publicar', blockedText(blockedPrep.name, isPrep));
      return;
    }
    const recipe = buildRecipe(result.value);

    setSaving(true);
    const ok = await data.saveRecipe(recipe);
    setSaving(false);
    if (!ok) return;
    const published = recipe.visibility === 'PUBLIC' && existing?.visibility !== 'PUBLIC';
    const publishedText = `Agora ${isPrep ? 'ele aparece' : 'ela aparece'} no seu perfil para quem visitar.`;

    if (isEdit) {
      toast.success(published ? (isPrep ? 'Preparo publicado' : 'Receita publicada') : 'Alterações salvas', published ? publishedText : undefined);
      sheet.dismiss();
      return;
    }
    if (canPublish) saveLastPublish(isPublic);
    haptic.success();
    setCelebration({
      title: published ? (isPrep ? 'Preparo publicado!' : 'Receita publicada!') : isPrep ? 'Preparo cadastrado!' : 'Receita cadastrada!',
      subtitle: published ? publishedText : `"${recipe.name}" já está no seu caderno.`,
      recipeId: recipe.id,
    });
  };

  const goTo = (next: Step) => {
    if (next === 2) setEditorSeed(preparation);
    setReordering(false);
    setDirection(next > step ? 1 : -1);
    setStep(next);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  /** Atalhos do resumo: nome e ingredientes ficam na etapa 1; modo de preparo, na 2. */
  const editSection = (section: PreviewSection) => {
    haptic.tap();
    goTo(section === 'preparation' ? 2 : 1);
  };

  /** Fecha a folha com animação e depois a tela. */
  const close = () => sheet.close(() => setExit('back'));

  // Rascunho da IA: fechar (arrastar para baixo, tocar fora, voltar) descarta o que ela montou,
  // sem jeito de reabrir. Pergunta antes.
  const [discardAsk, setDiscardAsk] = useState<ConfirmOptions | null>(null);
  const requestClose = () => {
    if (!draft) return close();
    // Arrastada para fechar, a folha ficou no meio do caminho: volta para cima enquanto pergunta.
    sheet.settle();
    haptic.warning();
    const [art, pron, end] = isPrep ? ['O', 'ele', 'o'] : ['A', 'ela', 'a'];
    setDiscardAsk({
      title: `Descartar ${meta.the}?`,
      message: `${art} ${meta.noun} ainda não foi cadastrad${end}. Se sair agora, ${pron} será perdid${end}.`,
      confirmText: 'Descartar',
      cancelText: 'Cancelar',
      destructive: true,
      // Só depois que o diálogo sai: fecha a folha (e a tela) onde ele está.
      afterConfirm: close,
    });
  };

  // Cadastro: voltar (botão do Android, gesto) volta uma etapa; na primeira, fecha a folha.
  usePreventRemove(!isEdit && !exit, () => {
    if (celebration || discardAsk) return;
    if (step > 1) goTo((step - 1) as Step);
    else requestClose();
  });

  // Saindo: o bloqueio acima já foi desligado (exit != null), então navega.
  useEffect(() => {
    if (!exit) return;
    if (exit === 'back') {
      if (router.canGoBack()) router.back();
      else router.replace('/');
    }
    else router.replace({ pathname: '/recipe/[id]', params: { id: exit.recipeId } });
  }, [exit]);

  /** Avança só se os campos da etapa atual estiverem certos. */
  const next = () => {
    if (step === 3) return;
    const result = form.check();
    const stepErrors: FieldErrors = result.ok ? {} : pick(result.errors, STEP_FIELDS[step]);
    const first = Object.values(stepErrors)[0];
    if (first) {
      setReordering(false);
      complain('Confira os campos destacados', first);
      return;
    }
    if (step === 1 && nestedPrep()) return;
    if (step === 1 && unmatched.length > 0) {
      setReordering(false);
      complain('Ingredientes não encontrados', 'Escolha um equivalente no catálogo ou remova os itens destacados.');
      return;
    }
    // A próxima etapa começa sem erros; eles voltam ao tentar avançar de novo.
    form.reset();
    haptic.step();
    goTo((step + 1) as Step);
  };

  const nameFields = (
    <>
      <Field label="Nome *" error={errors.name}>
        <Input value={name} onChangeText={setName} placeholder={meta.namePlaceholder} invalid={!!errors.name} maxLength={120} />
      </Field>
      <Field label="Descrição" optional error={errors.description}>
        <Input value={description} onChangeText={setDescription} placeholder="Uma breve descrição" multiline invalid={!!errors.description} maxLength={500} />
      </Field>
    </>
  );

  const canReorder = rows.length > 1;
  const showReorder = reordering && canReorder;
  const ingredientFields = (
      <View style={{ gap: spacing.sm }}>
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <Text style={[styles.label, !!errors.items && { color: colors.danger }]}>Ingredientes *</Text>
          {canReorder && (
            <Pressable
              onPress={() => {
                haptic.tap();
                setReordering((r) => !r);
              }}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={showReorder ? 'Concluir a ordem dos ingredientes' : 'Reordenar ingredientes'}
              style={({ pressed }) => [styles.row, { gap: 4 }, pressed && { opacity: 0.6 }]}
            >
              <Ionicons name={showReorder ? 'checkmark' : 'swap-vertical'} size={16} color={colors.primary} />
              <Text style={local.reorderText}>{showReorder ? 'Concluir' : 'Reordenar'}</Text>
            </Pressable>
          )}
        </View>
        {showReorder ? (
          <>
            <Text style={styles.muted}>Arraste pela alça (≡) ou use as setas. É a ordem em que {isPrep ? 'o preparo' : 'a receita'} vai mostrar os ingredientes.</Text>
            <ReorderList
              items={rows.map((r) => ({
                key: r.key,
                title: r.name,
                detail: rowDetail(r),
                leading: r.subRecipeId ? <KindIcon kind="PREP" size={24} /> : undefined,
              }))}
              onMove={moveRow}
              onDragChange={setDragging}
            />
          </>
        ) : (
          <>
            {rows.map((row, index) => {
              const qtyError = errors[`items[${index}].quantity`];
              return row.subRecipeId ? (
                <View key={row.key} style={[styles.card, { gap: spacing.sm, borderColor: isPrep ? colors.danger : KIND.PREP.color }]}>
                  <View style={styles.row}>
                    <KindIcon kind="PREP" size={28} />
                    <Text style={[styles.subtitle, { flex: 1 }]}>{row.name}</Text>
                    <IconButton name="trash-outline" label={`Remover ${row.name}`} color={colors.danger} onPress={() => removeRow(row.key)} />
                  </View>
                  {isPrep ? (
                    <FieldError message="Preparos levam só ingredientes. Remova este item para salvar." />
                  ) : (
                    <Text style={styles.muted}>Preparo usado como ingrediente. Na lista de compras, os ingredientes dele entram junto com os da receita.</Text>
                  )}
                  <View style={styles.row}>
                    <Input
                      value={row.quantity}
                      onChangeText={(t) => updateRow(row.key, { quantity: t })}
                      placeholder="Qtd. (opcional)"
                      keyboardType="decimal-pad"
                      invalid={!!qtyError}
                      style={{ width: 130 }}
                    />
                    {row.quantity.trim().length > 0 && (
                      <View style={{ flex: 1 }}>
                        <ChipSelect options={UNITS} value={row.unit} onChange={(u) => updateRow(row.key, { unit: u })} />
                      </View>
                    )}
                  </View>
                  <FieldError message={qtyError} />
                </View>
              ) : (
                <View key={row.key} style={[styles.card, { gap: spacing.sm }, !!qtyError && { borderColor: colors.danger }]}>
                  <View style={styles.row}>
                    <Text style={[styles.subtitle, { flex: 1 }]}>{row.name}</Text>
                    <IconButton name="trash-outline" label={`Remover ${row.name}`} color={colors.danger} onPress={() => removeRow(row.key)} />
                  </View>
                  <View style={styles.row}>
                    {row.unit !== NO_QUANTITY_UNIT && (
                      <Input
                        value={row.quantity}
                        onChangeText={(t) => updateRow(row.key, { quantity: t })}
                        placeholder="Qtd."
                        keyboardType="decimal-pad"
                        invalid={!!qtyError}
                        style={{ width: 80 }}
                      />
                    )}
                    <View style={{ flex: 1 }}>
                      <ChipSelect
                        options={unitOptions(data.getIngredient(row.ingredientId!)?.allowedUnits)}
                        value={row.unit}
                        onChange={(u) => updateRow(row.key, { unit: u })}
                      />
                    </View>
                  </View>
                  <FieldError message={qtyError} />
                </View>
              );
            })}
            <FieldError message={errors.items} />
            {unmatched.length > 0 && (
              <View style={[styles.card, { gap: spacing.sm, borderColor: colors.warning, backgroundColor: colors.warningLight }]}>
                <View style={styles.row}>
                  <Ionicons name="alert-circle-outline" size={18} color={colors.warning} />
                  <Text style={[styles.subtitle, { flex: 1, color: colors.warning }]}>Não encontrados no catálogo</Text>
                </View>
                <Text style={styles.muted}>A IA citou estes itens, mas eles não estão no catálogo. Escolha um equivalente ou remova.</Text>
                {unmatched.map((u) => (
                  <View key={u.key} style={[styles.card, styles.row, { gap: spacing.sm }]}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.body}>{u.rawName}</Text>
                      {!!(u.quantity || u.unit) && (
                        <Text style={styles.muted}>{u.unit === NO_QUANTITY_UNIT ? NO_QUANTITY_UNIT : [u.quantity, u.unit].filter(Boolean).join(' ')}</Text>
                      )}
                    </View>
                    <Button title="Escolher" icon="search" variant="secondary" onPress={() => replaceUnmatched(u.key)} />
                    <IconButton name="trash-outline" label={`Remover ${u.rawName}`} color={colors.danger} onPress={() => removeUnmatched(u.key)} />
                  </View>
                ))}
              </View>
            )}
            <Button title={isPrep ? 'Adicionar ingrediente' : 'Adicionar ingrediente ou preparo'} icon="add" variant="secondary" onPress={() => setPicking(true)} />
          </>
        )}
      </View>
  );

  const prepFields = (
    <>
      <Field label="Modo de preparo" optional error={errors.preparation}>
        {/* No cadastro o editor remonta ao voltar para esta etapa: abre com o texto atual. */}
        <RichTextField
          initialValue={isEdit ? initialPreparation : editorSeed}
          onChange={setPreparation}
          placeholder="Descreva o passo a passo"
          invalid={!!errors.preparation}
        />
      </Field>

      <Field
        label="Link da receita original"
        optional
        error={errors.source}
        hint={parsedSource ? `Origem: ${PLATFORM_LABEL[parsedSource.platform]}` : undefined}
      >
        <Input
          value={source}
          onChangeText={setSource}
          placeholder="YouTube, Instagram, TikTok, site..."
          autoCapitalize="none"
          keyboardType="url"
          invalid={!!errors.source}
        />
      </Field>
    </>
  );

  const visibilitySwitch = (
    <VisibilitySwitch kind={kind} isGuest={data.isGuest} isAdmin={data.isAdmin} isCopy={isCopy} value={isPublic} onChange={changePublic} blockedBy={blockedPrep?.name ?? null} />
  );

  const itemPicker = (
    <ItemPicker
      visible={picking}
      onClose={() => {
        setPicking(false);
        setReplacing(null);
      }}
      initialQuery={replacing ? unmatched.find((u) => u.key === replacing)?.rawName : undefined}
      onPickIngredient={addIngredient}
      onPickRecipe={addSubRecipe}
      allowPreps={!isPrep}
      allowedPreps={allowedPreps}
    />
  );

  if (isEdit) {
    return (
      <>
        <Sheet
          anim={sheet.anim}
          kind={kind}
          title={meta.editTitle}
          onClose={sheet.dismiss}
          scrollEnabled={!dragging}
          footer={<Button title="Salvar alterações" icon="checkmark" onPress={save} loading={saving} />}
        >
          {nameFields}
          {ingredientFields}
          {prepFields}
          {visibilitySwitch}
        </Sheet>
        {itemPicker}
      </>
    );
  }

  return (
    <>
      <Sheet
        anim={sheet.anim}
        kind={kind}
        animateIcon
        title={step === 1 ? meta.newTitle : `${step}. ${STEP_TITLE[step]}`}
        step={step}
        direction={direction}
        shakeSignal={shakeSignal}
        onBack={step > 1 && !celebration ? () => goTo((step - 1) as Step) : undefined}
        onClose={celebration ? () => undefined : requestClose}
        swipeToClose={!celebration}
        scrollRef={scrollRef}
        scrollEnabled={!dragging}
        footer={
          step < 3 ? (
            <Button title="Continuar" onPress={next} />
          ) : (
            <>
              {visibilitySwitch}
              <Button title={`Cadastrar ${meta.label.toLowerCase()}`} icon="checkmark" onPress={save} loading={saving} />
            </>
          )
        }
        overlay={
          celebration ? (
            <SaveCelebration
              kind={kind}
              title={celebration.title}
              subtitle={celebration.subtitle}
              onDone={() => setExit({ recipeId: celebration.recipeId })}
            />
          ) : null
        }
      >
        {step === 1 && (
          <>
            {nameFields}
            {ingredientFields}
          </>
        )}
        {step === 2 && prepFields}
        {step === 3 && (
          <>
            <Text style={styles.muted}>
              {draft
                ? `A IA montou ${meta.the}. Confira e toque em "Editar" no que quiser mudar antes de cadastrar.`
                : 'Confira como vai ficar. Dá para editar depois, quando quiser.'}
            </Text>
            {/* A IA escolheu o tipo: dá para trocar antes de cadastrar. */}
            {draft && (
              <Field
                label="Cadastrar como"
                hint={nestedPrepRow && isPrep ? `Preparos não levam outros preparos: tire "${nestedPrepRow.name}" dos ingredientes.` : undefined}
              >
                <Segmented<RecipeKind>
                  value={kind}
                  onChange={(k) => {
                    haptic.tap();
                    setKind(k);
                  }}
                  options={[
                    { value: 'RECIPE', label: KIND.RECIPE.label, icon: KIND.RECIPE.icon },
                    { value: 'PREP', label: KIND.PREP.label, icon: KIND.PREP.icon },
                  ]}
                />
              </Field>
            )}
            {unmatched.length > 0 && (
              <View style={[styles.card, { gap: spacing.sm, borderColor: colors.warning, backgroundColor: colors.warningLight }]}>
                <View style={styles.row}>
                  <Ionicons name="alert-circle-outline" size={18} color={colors.warning} />
                  <Text style={[styles.subtitle, { flex: 1, color: colors.warning }]}>
                    {unmatched.length === 1 ? '1 ingrediente não encontrado' : `${unmatched.length} ingredientes não encontrados`}
                  </Text>
                </View>
                <Text style={styles.muted}>
                  {unmatched.map((u) => u.rawName).join(', ')}: não estão no catálogo. Escolha um equivalente ou remova antes de cadastrar.
                </Text>
                <Button title="Resolver" icon="search" variant="secondary" onPress={() => editSection('ingredients')} />
              </View>
            )}
            <View style={[styles.card, { borderColor: meta.color, borderWidth: 1.5 }]}>
              <RecipePreview
                recipe={buildRecipe({ name: name.trim(), description: description.trim(), preparation: cleanPreparation })}
                subRecipeName={(sid) => rows.find((r) => r.subRecipeId === sid)?.name ?? 'Preparo'}
                onEdit={editSection}
              />
            </View>
            {request && !data.isGuest && (
              <>
                <AdjustField
                  value={adjustment}
                  onChange={setAdjustment}
                  placeholder="Ex.: sem queijo, para 2 pessoas"
                  editable={!regenerating}
                />
                <Button
                  tint={meta.color}
                  variant="secondary"
                  icon="sparkles"
                  title={regenerating ? `Montando ${meta.the}...` : 'Gerar novamente'}
                  subtitle={quota.note}
                  loading={regenerating}
                  disabled={quota.outOfQuota || saving}
                  onPress={regenerate}
                />
              </>
            )}
          </>
        )}
      </Sheet>
      {itemPicker}
      {request && <AiLoading visible={regenerating} kind={kind} variant="create" />}
      <ConfirmDialog options={discardAsk} onClose={() => setDiscardAsk(null)} />
    </>
  );
}

const local = StyleSheet.create({
  reorderText: { fontSize: 14, fontWeight: '600', color: colors.primary },
  publishIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

/** Só os erros cujos caminhos passam no filtro. */
function pick(errors: FieldErrors, keep: (path: string) => boolean): FieldErrors {
  return Object.fromEntries(Object.entries(errors).filter(([path]) => keep(path)));
}

/** Unidades do ingrediente no catálogo (todas, se ele não restringir). "A gosto" sempre vale. */
function unitOptions(allowed: string[] | null | undefined): readonly string[] {
  if (!allowed?.length) return UNITS;
  return allowed.includes(NO_QUANTITY_UNIT) ? allowed : [...allowed, NO_QUANTITY_UNIT];
}

/** Aviso de preparo salvo de outra pessoa que não pode ir numa receita pública. */
const blockedText = (prepName: string, isPrep: boolean) =>
  `O preparo "${prepName}" foi salvo de outra pessoa e não pode ir numa receita pública. Deixe ${isPrep ? 'privado' : 'privada'} ou remova esse preparo.`;

function VisibilitySwitch({
  kind,
  isGuest,
  isAdmin,
  isCopy,
  value,
  onChange,
  blockedBy,
}: {
  kind: RecipeKind;
  isGuest: boolean;
  isAdmin: boolean;
  isCopy: boolean;
  value: boolean;
  onChange: (v: boolean) => void;
  /** Preparo salvo de outra pessoa que impede publicar. */
  blockedBy: string | null;
}) {
  if (isCopy) {
    return <Text style={styles.muted}>Receitas salvas de outras pessoas ficam só no seu caderno de receitas e não podem ser publicadas.</Text>;
  }
  if (isGuest) {
    return (
      <Pressable onPress={() => router.push('/account')} style={[styles.card, styles.row]}>
        <Ionicons name="globe-outline" size={20} color={colors.muted} />
        <Text style={[styles.muted, { flex: 1 }]}>Para publicar receitas, entre na sua conta.</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.muted} />
      </Pressable>
    );
  }
  const prep = kind === 'PREP';
  // Título mostra o estado atual; o texto explica o que muda ao ligar/desligar.
  const title = value ? (prep ? 'Público' : 'Pública') : prep ? 'Privado' : 'Privada';
  const hint = !value
    ? 'Ative para publicar no seu perfil.'
    : `Visível no seu perfil${prep ? '' : ' (os preparos usados também)'}${isAdmin ? ' e na busca do Explorar' : ''}.`;
  const a11yLabel = `Publicar ${KIND[kind].label.toLowerCase()}`;
  return (
    <View style={{ gap: spacing.sm }}>
      <Pressable
        onPress={() => onChange(!value)}
        accessibilityRole="switch"
        accessibilityState={{ checked: value }}
        accessibilityLabel={a11yLabel}
        style={({ pressed }) => [
          styles.card,
          styles.row,
          { gap: spacing.md },
          value && { borderColor: colors.primary, backgroundColor: colors.primaryLight },
          pressed && { opacity: 0.8 },
        ]}
      >
        <View style={[local.publishIcon, value && { backgroundColor: colors.card }]}>
          <Ionicons name={value ? 'globe-outline' : 'lock-closed-outline'} size={20} color={value ? colors.primary : colors.muted} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.subtitle}>{title}</Text>
          <Text style={styles.muted}>{hint}</Text>
        </View>
        <Toggle value={value} />
      </Pressable>
      {value && blockedBy ? <FieldError message={blockedText(blockedBy, prep)} /> : null}
    </View>
  );
}
