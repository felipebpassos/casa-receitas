import Ionicons from "@expo/vector-icons/Ionicons";
import * as Clipboard from "expo-clipboard";
import { router, useLocalSearchParams } from "expo-router";
import * as Sharing from "expo-sharing";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import {
  DetailsStep,
  detailsQuestion,
  IdeasFooter,
  IdeasStep,
  MAX_NOTES,
  stepsFor,
  WizardTint,
  type Goal,
} from "@/components/AiWizard";
import { AiLoading } from "@/components/AiLoading";
import { ConfirmDialog, type ConfirmOptions } from "@/components/ConfirmDialog";
import { KIND } from "@/components/RecipeKind";
import { Sheet, useSheet } from "@/components/Sheet";
import { colors, fonts, radius, spacing } from "@/components/theme";
import { toast } from "@/components/Toast";
import { Button, Field, Input, styles } from "@/components/ui";
import { useData } from "@/context/DataProvider";
import { usePantry } from "@/context/PantryProvider";
import { useAiQuota } from "@/hooks/useAiQuota";
import {
  importRecipe,
  NeedsTextError,
  resolvedKind,
  suggestRecipes,
  type AiBudget,
  type AiDiet,
  type AiDifficulty,
  type AiExtra,
  type AiImportInput,
  type AiKind,
  type AiTime,
  type IdeaOptions,
  type RecipeIdea,
} from "@/lib/aiImport";
import {
  classifyDishInput,
  cleanAdjustment,
  withAdjustments,
} from "@/lib/aiInput";
import { UserFacingError } from "@/lib/errors";
import { haptic } from "@/lib/haptics";
import { setImportDraft } from "@/lib/importDraft";
import { animateNextLayout } from "@/lib/layoutAnimation";
import { groupByCategory, MAX_AI_PREPS, pantryForAi } from "@/lib/pantry";
import { requestPreps, toImportDraft, type AiRecipe } from "@/lib/recipeImport";
import { askLocationOnce, useUf } from "@/lib/uf";
import {
  PLATFORM_ICON,
  PLATFORM_LABEL,
  parseSource,
  type SourcePlatform,
} from "@/lib/source";
import type { RecipeKind } from "@/lib/types";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

/** Separa o primeiro link do resto do texto compartilhado (o TikTok manda "texto + link"). */
function splitShared(raw: string): { url: string; text: string } {
  const match = raw.match(/https?:\/\/\S+/i);
  if (!match) return { url: "", text: raw.trim() };
  return { url: match[0], text: raw.replace(match[0], "").trim() };
}

/** Lê (uma vez) o que outro app compartilhou com este. Na web ou sem o módulo nativo, nada. */
function readSharedPayload(): { url: string; text: string } | null {
  if (Platform.OS === "web") return null;
  try {
    const payloads = Sharing.getSharedPayloads();
    const raw = payloads
      .filter((p) => p.shareType === "text" || p.shareType === "url")
      .map((p) => p.value)
      .join("\n")
      .trim();
    Sharing.clearSharedPayloads();
    return raw ? splitShared(raw) : null;
  } catch {
    return null;
  }
}

const AUTO_PLATFORMS: SourcePlatform[] = ["youtube", "tiktok"];

/**
 * Receita com IA. Em todos os caminhos a IA decide se é receita ou preparo (dá para trocar no resumo).
 * - mode=idea&goal=dish|suggest: perguntas guiadas (receita específica ou "Quero ideias"), escolhidas no "+".
 * - mode=social: instruções de como compartilhar da rede social para o app.
 * - shared=1: chegou um compartilhamento (link + legenda) e a IA monta a receita (ou o preparo).
 */
export default function ImportRecipeScreen() {
  const params = useLocalSearchParams<{
    mode?: string;
    goal?: string;
    shared?: string;
  }>();
  if (params.mode === "idea") return <IdeaWizard goal={params.goal === "suggest" ? "suggest" : "dish"} />;
  return <SocialImport shared={params.shared === "1"} />;
}

/** Visual das telas da IA antes de saber o tipo: a cor da marca (a mesma da Receita). */
const LOOK: RecipeKind = "RECIPE";

/**
 * Abre o cadastro preenchido com a receita da IA (com o pedido, para o "Gerar novamente").
 * O tipo é o que a IA escolheu; o pedido guardado já vai com ele (gerar de novo não troca o tipo).
 * Os preparos da despensa que foram no pedido viram subreceitas.
 */
function useOpenDraft() {
  const data = useData();
  return (
    sheet: ReturnType<typeof useSheet>,
    recipe: AiRecipe,
    sent: AiImportInput,
  ) => {
    const kind = resolvedKind(recipe.kind, sent.kind);
    const request: AiImportInput = { ...sent, kind };
    const preps = requestPreps(request, data.recipes);
    setImportDraft({ ...toImportDraft(recipe, data.catalog, kind, preps), request });
    haptic.success();
    sheet.close(() =>
      router.replace({
        pathname: "/recipe/new",
        params: { kind, import: "1" },
      }),
    );
  };
}

// --- Criar com IA: perguntas guiadas ---

function IdeaWizard({ goal }: { goal: Goal }) {
  const data = useData();
  const sheet = useSheet();
  const openDraft = useOpenDraft();
  const quota = useAiQuota(!data.isGuest);

  const [dish, setDish] = useState("");
  const [notes, setNotes] = useState("");
  // Tempo: null = "Sem pressa" (sem limite). Dificuldade e orçamento: começam no meio da escala.
  const [time, setTime] = useState<AiTime | null>(null);
  const [difficulty, setDifficulty] = useState<AiDifficulty>("medium");
  const [budget, setBudget] = useState<AiBudget>("normal");
  const [diets, setDiets] = useState<AiDiet[]>([]);
  const [extras, setExtras] = useState<AiExtra[]>([]);
  const [ideas, setIdeas] = useState<RecipeIdea[]>([]);
  const [seen, setSeen] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [generating, setGenerating] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [chosenIdea, setChosenIdea] = useState<RecipeIdea | null>(null);
  // "Quer ajustar algo?" das ideias: o campo e os ajustes já aplicados (somam, o último prevalece).
  // Valem para as próximas ideias e para a receita da ideia escolhida.
  const [adjustment, setAdjustment] = useState("");
  const [adjustments, setAdjustments] = useState<string[]>([]);
  // Tag "Usar o que tenho em casa" das preferências (receita específica e "Quero ideias").
  const pantry = usePantry();
  const [usePantryItems, setUsePantryItems] = useState(false);
  // Estado onde a pessoa está (pela localização, com permissão): a IA faz a versão regional dos pratos
  // e, só quando valer a pena, usa ingredientes mais fáceis de achar lá. A permissão é pedida ao abrir o
  // app (tela inicial); aqui, só se o app abriu direto nesta tela (ex.: compartilhamento) e ainda não
  // perguntou. Uma vez só: negada, não pergunta de novo. Sem conta, não há IA nem pedido.
  const uf = useUf();
  const isGuest = data.isGuest;
  useEffect(() => {
    if (!isGuest) void askLocationOnce();
  }, [isGuest]);

  const suggest = goal === "suggest";

  // O que tem em casa, na ordem das seções da despensa. Os preparos vão junto (o servidor só os usa
  // se sair uma receita: preparo não leva outro preparo).
  const home = useMemo(() => {
    const ingredients = groupByCategory(data.catalog.filter((i) => pantry.ingredients.has(i.id))).flatMap((s) => s.items);
    const preps = data.recipes
      .filter((r) => r.kind === "PREP" && pantry.preps.has(r.id))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    return { ingredients, preps };
  }, [data.catalog, data.recipes, pantry.ingredients, pantry.preps]);
  const hasHome = home.ingredients.length + home.preps.length > 0;
  // Despensa esvaziada (em outra tela) desliga a tag.
  const withPantry = usePantryItems && hasHome;

  const steps = stepsFor(goal);
  const step = steps[index] ?? "details";
  const busy = generating || suggesting;

  const go = (next: number) => {
    if (busy || next === index) return;
    setDirection(next > index ? 1 : -1);
    setIndex(next);
    haptic.step();
  };

  // O que já foi preenchido continua guardado.
  const back = () => go(index - 1);

  const options = (
    dishName: string,
    applied: string[] = [...adjustments, adjustment],
  ): IdeaOptions => ({
    goal: suggest ? "suggest" : "dish",
    dish: dishName,
    // "Usar o que tenho em casa": o que tem na despensa. Nas ideias, elas partem dela (pode faltar algum item);
    // na receita específica, a IA aproveita o que combinar com o prato.
    pantry: withPantry ? pantryForAi(home.ingredients) : [],
    preps: withPantry ? home.preps.slice(0, MAX_AI_PREPS).map((p) => p.name) : [],
    home: withPantry,
    // No "Tenho em mente" os detalhes vão junto com o nome do prato.
    notes: suggest ? withAdjustments(notes, applied, MAX_NOTES) : "",
    time,
    difficulty,
    budget,
    diets,
    extras,
    uf,
  });

  /**
   * Pedido guiado (idea), receita colada (text) ou link (social, com o texto colado junto).
   * `kind`: o da ideia escolhida; sem ela, "AUTO" (a IA decide se é receita ou preparo).
   */
  const generate = async (input: Omit<AiImportInput, "kind">, kind: AiKind = "AUTO") => {
    setGenerating(true);
    try {
      const request: AiImportInput = { kind, ...input };
      const { recipe, usage } = await importRecipe(request);
      quota.setQuota(usage);
      openDraft(sheet, recipe, request);
    } catch (e) {
      haptic.warning();
      const the = kind === "PREP" ? KIND.PREP.the : KIND.RECIPE.the;
      if (e instanceof NeedsTextError) {
        // O texto vai neste mesmo campo, junto com o link.
        toast.error(
          new UserFacingError(
            `Não deu para ler ${the} só pelo link. Cole o texto (ou a legenda do post) junto com o link.`,
            "Cole o texto junto",
          ),
        );
      } else {
        toast.error(e, { title: `Não foi possível gerar ${the}` });
      }
    } finally {
      setGenerating(false);
    }
  };

  const loadIdeas = async (more: boolean) => {
    const exclude = more ? seen : [];
    // "Gerar novas ideias": soma o ajuste do campo aos anteriores. Vindo da tela anterior, começa sem ajustes.
    const applied = more
      ? [...adjustments, cleanAdjustment(adjustment)].filter(Boolean)
      : [];
    setSuggesting(true);
    setChosenIdea(null);
    if (!more) setIdeas([]);
    try {
      const list = await suggestRecipes("AUTO", options("", applied), exclude);
      setIdeas(list);
      setSeen([...exclude, ...list.map((i) => i.name)]);
      setAdjustments(applied);
      setAdjustment("");
    } catch (e) {
      haptic.warning();
      toast.error(e, { title: "Não foi possível sugerir ideias" });
    } finally {
      setSuggesting(false);
    }
  };

  // Tempo, dificuldade e orçamento: escolher só marca; quem avança é o botão do rodapé.
  // (As escalas de dificuldade e orçamento já vibram sozinhas.)
  const chooseTime = (t: AiTime | null) => {
    setTime(t);
    haptic.tap();
  };

  // Ideias: tocar abre o card (descrição e "Gerar receita"); tocar de novo fecha. Uma aberta por vez.
  const toggleIdea = (idea: RecipeIdea) => {
    animateNextLayout();
    setChosenIdea((current) => (current?.name === idea.name ? null : idea));
    haptic.tap();
  };

  const finish = () => {
    if (goal === "dish") {
      const input = classifyDishInput(dish);
      // Link e texto colado levam as opções junto; no servidor, o texto prevalece sobre elas.
      if (input.mode === "link")
        return generate({ mode: "social", url: input.url, text: input.text, idea: options("") });
      if (input.mode === "paste")
        return generate({ mode: "idea", text: input.text, idea: options("") });
      return generate({ mode: "idea", idea: options(input.text) });
    }
    go(index + 1);
    void loadIdeas(false);
  };

  const generateIdea = (idea: RecipeIdea) => {
    setChosenIdea(idea);
    return generate(
      {
        mode: "idea",
        idea: options(`${idea.name} (${idea.description})`.slice(0, 200)),
      },
      idea.kind ?? "AUTO",
    );
  };

  // Fechar com ideias na tela (arrastar para baixo, tocar fora) descarta as ideias: pergunta antes.
  const [discardAsk, setDiscardAsk] = useState<ConfirmOptions | null>(null);
  const requestClose = () => {
    if (step !== "ideas" || !ideas.length) return sheet.dismiss();
    // Arrastada para fechar, a folha ficou no meio do caminho: volta para cima enquanto pergunta.
    sheet.settle();
    haptic.warning();
    setDiscardAsk({
      title: "Descartar as ideias?",
      message: "Se sair agora, as ideias sugeridas serão perdidas.",
      confirmText: "Descartar",
      cancelText: "Cancelar",
      destructive: true,
      // Só depois que o diálogo sai: fecha a folha (e a tela) onde ele está.
      afterConfirm: sheet.dismiss,
    });
  };

  // Voltar do Android nas ideias: volta para as perguntas, como a seta do cabeçalho (sem isso, a tela
  // fecharia de uma vez, sem a folha descer e sem perguntar). Carregando, não faz nada; com o diálogo
  // aberto, quem recebe o voltar é ele (Modal). Registrado a cada render: `back` e `busy` mudam.
  const onIdeas = step === "ideas";
  useEffect(() => {
    if (!onIdeas) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!busy) back();
      return true;
    });
    return () => sub.remove();
  });

  const footer = data.isGuest
    ? null
    : (() => {
        switch (step) {
          case "details":
            // Receita específica já gera; "Quero ideias" vai para as sugestões.
            return (
              <Button
                tint={KIND[LOOK].color}
                title={
                  goal === "dish"
                    ? generating
                      ? "Montando a receita..."
                      : "Gerar receita"
                    : "Ver ideias"
                }
                icon="sparkles"
                loading={generating}
                // Usos restantes do mês. Pedir ideias não gasta, mas a receita da ideia escolhida sim.
                subtitle={quota.note}
                // "Tenho em mente" precisa do prato; no "Quero ideias" tudo é opcional.
                disabled={
                  quota.outOfQuota || (goal === "dish" && dish.trim().length < 2)
                }
                onPress={finish}
              />
            );
          case "ideas":
            // "Gerar receita" fica dentro do card aberto; aqui, o ajuste e as novas ideias.
            return ideas.length ? (
              <WizardTint kind={LOOK}>
                <IdeasFooter
                  adjustment={adjustment}
                  onAdjustment={setAdjustment}
                  onMore={() => loadIdeas(true)}
                  loading={suggesting}
                  disabled={generating || quota.outOfQuota}
                />
              </WizardTint>
            ) : (
              <Button
                tint={KIND[LOOK].color}
                title="Tentar de novo"
                icon="refresh"
                variant="secondary"
                loading={suggesting}
                disabled={generating || quota.outOfQuota}
                onPress={() => loadIdeas(false)}
              />
            );
        }
      })();

  // A pergunta de cada etapa vai para o topo, ao lado do voltar: o campo de texto (tela única) ou as ideias.
  const title =
    step === "details"
      ? detailsQuestion(suggest ? "suggest" : "dish").title
      : "Escolha uma ideia";

  return (
    <>
      <Sheet
        anim={sheet.anim}
        kind={LOOK}
        title={title}
        // Símbolo de IA (o mesmo do botão "Com IA"), na cor do tipo.
        icon="sparkles"
        animateIcon
        iconTwinkle
        // Sem o X: fecha deslizando a folha para baixo (ou tocando fora).
        closeButton={false}
        onClose={requestClose}
        onBack={index > 0 && !busy ? back : undefined}
        swipeToClose={!busy}
        step={index}
        direction={direction}
        footer={footer}
      >
        {data.isGuest ? (
          <LoginCard />
        ) : (
          <WizardTint kind={LOOK}>
            {step === "details" && (
              <DetailsStep
                goal={suggest ? "suggest" : "dish"}
                kind={LOOK}
                text={suggest ? notes : dish}
                onText={suggest ? setNotes : setDish}
                time={time}
                onTime={chooseTime}
                difficulty={difficulty}
                onDifficulty={setDifficulty}
                budget={budget}
                onBudget={setBudget}
                diets={diets}
                onDiets={setDiets}
                extras={extras}
                onExtras={setExtras}
                pantry={
                  hasHome
                    ? { checked: usePantryItems, onChange: setUsePantryItems }
                    : null
                }
              />
            )}
            {step === "ideas" && (
              <IdeasStep
                ideas={ideas}
                loading={suggesting}
                expanded={chosenIdea?.name ?? null}
                generating={generating}
                onToggle={toggleIdea}
                onGenerate={generateIdea}
                quotaNote={quota.note}
                outOfQuota={quota.outOfQuota}
              />
            )}
          </WizardTint>
        )}
      </Sheet>
      {/* Na receita específica, o tipo só se sabe no fim: carregando sem tipo. */}
      <AiLoading
        visible={busy}
        kind={suggesting ? null : chosenIdea?.kind ?? null}
        variant={suggesting ? "ideas" : "create"}
      />
      <ConfirmDialog options={discardAsk} onClose={() => setDiscardAsk(null)} />
    </>
  );
}

// --- Importar de rede social ---

function SocialImport({
  shared,
}: {
  shared: boolean;
}) {
  const data = useData();
  const sheet = useSheet();
  const openDraft = useOpenDraft();
  const quota = useAiQuota(!data.isGuest);

  // A IA decide se é receita ou preparo (dá para trocar no resumo); até lá, visual e textos de receita.
  const kind = LOOK;
  // Compartilhamento recebido: lido uma vez só, ao abrir a tela.
  const [incoming] = useState(() => (shared ? readSharedPayload() : null));
  const [link] = useState(incoming?.url ?? "");
  const [text, setText] = useState(incoming?.text ?? "");
  const [needsText, setNeedsText] = useState(false);
  const [loading, setLoading] = useState(false);
  const autoStarted = useRef(false);

  const parsed = parseSource(link);
  const outOfQuota = quota.outOfQuota;

  const generate = useCallback(
    async (input?: { url: string; text: string }) => {
      const url = (input?.url ?? link).trim();
      const body = (input?.text ?? text).trim();
      if (!url && !body) {
        toast.warning(
          "Nada para importar",
          "Compartilhe um vídeo ou post com o app.",
        );
        return;
      }
      setLoading(true);
      setNeedsText(false);
      try {
        const request: AiImportInput = {
          mode: "social",
          kind: "AUTO",
          url: url || undefined,
          text: body || undefined,
        };
        const { recipe, usage } = await importRecipe(request);
        quota.setQuota(usage);
        openDraft(sheet, recipe, request);
      } catch (e) {
        if (e instanceof NeedsTextError) setNeedsText(true);
        haptic.warning();
        toast.error(e, {
          title: `Não foi possível gerar ${KIND[kind].the}`,
        });
      } finally {
        setLoading(false);
      }
    },
    [link, text, kind, sheet, quota, openDraft],
  );

  // Compartilhamento do YouTube ou TikTok: já gera sozinho (o texto vem do próprio post).
  useEffect(() => {
    if (!incoming || autoStarted.current || data.isGuest) return;
    const platform = parseSource(incoming.url)?.platform;
    if (!platform || !AUTO_PLATFORMS.includes(platform)) return;
    // Depois que a folha abre, para a pessoa ver o que está sendo importado.
    const timer = setTimeout(() => {
      autoStarted.current = true;
      generate(incoming);
    }, 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incoming]);

  const paste = async () => {
    try {
      const value = (await Clipboard.getStringAsync()).trim();
      if (!value) {
        toast.info(
          "Nada copiado",
          'Copie a legenda do post e toque em "Colar" de novo.',
        );
        return;
      }
      setText(value);
      setNeedsText(false);
    } catch (e) {
      toast.error(e);
    }
  };

  const title = shared ? "Importar receita" : "Importar das redes";
  const showInstructions = !shared;

  const footer = data.isGuest ? null : showInstructions ? (
    <Button title="Entendi" onPress={sheet.dismiss} tint={KIND[kind].color} />
  ) : (
    <Button
      tint={KIND[kind].color}
      title={
        loading ? `Lendo ${KIND[kind].the}...` : `Gerar ${KIND[kind].noun}`
      }
      icon="sparkles"
      onPress={() => generate()}
      loading={loading}
      subtitle={quota.note}
      disabled={outOfQuota}
    />
  );

  return (
    <>
      <Sheet
        anim={sheet.anim}
        kind={kind}
        title={title}
        onClose={sheet.dismiss}
        swipeToClose={!loading}
        footer={footer}
      >
        {data.isGuest && <LoginCard />}

        {showInstructions && <SocialInstructions kind={kind} />}

        {!showInstructions && !data.isGuest && (
          <>
            <View style={[styles.card, styles.row, { gap: spacing.md }]}>
              <View style={local.platformIcon}>
                <Ionicons
                  name={parsed ? PLATFORM_ICON[parsed.platform] : "link"}
                  size={22}
                  color={colors.primary}
                />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.subtitle}>
                  {parsed ? PLATFORM_LABEL[parsed.platform] : "Link"}
                </Text>
                <Text style={styles.muted} numberOfLines={1}>
                  {link || "Nenhum link recebido"}
                </Text>
              </View>
            </View>
            <Field
              label="Legenda do post"
              optional={!needsText && parsed?.platform !== "instagram"}
              error={
                needsText
                  ? `Cole aqui a legenda ou a descrição com ${KIND[kind].the}.`
                  : undefined
              }
              hint={
                parsed?.platform === "instagram"
                  ? "O Instagram envia só o link: cole a legenda do post aqui."
                  : `Se ${KIND[kind].the} não estiver no texto do vídeo, cole aqui.`
              }
            >
              <Input
                value={text}
                onChangeText={(t) => {
                  setText(t);
                  if (needsText) setNeedsText(false);
                }}
                placeholder="Ingredientes, modo de preparo..."
                multiline
                maxLength={8000}
                style={local.bigInput}
                textAlignVertical="top"
                invalid={needsText}
                editable={!loading}
              />
            </Field>
            <Button
              tint={KIND[kind].color}
              title="Colar legenda"
              icon="clipboard-outline"
              variant="secondary"
              onPress={paste}
              disabled={loading}
            />

            <Text style={styles.muted}>
              A IA monta {KIND[kind].the} e você revisa tudo antes de salvar.
            </Text>
          </>
        )}
      </Sheet>
      <AiLoading visible={loading} kind={null} variant="import" />
    </>
  );
}

function LoginCard() {
  return (
    <Pressable
      onPress={() => router.push("/account")}
      style={[styles.card, styles.row, { gap: spacing.md }]}
    >
      <Ionicons name="sparkles-outline" size={22} color={colors.primary} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.subtitle}>Entre na sua conta</Text>
        <Text style={styles.muted}>
          A criação com IA e a importação de redes sociais são gratuitas para
          quem tem conta, com um limite de usos por mês.
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.muted} />
    </Pressable>
  );
}

/** Passo a passo de cada rede, falando de receita ou preparo. */
function networks(
  kind: RecipeKind,
): { platform: SourcePlatform; steps: string[]; note: string }[] {
  const prep = kind === "PREP";
  const video = prep ? "Abra o vídeo do preparo." : "Abra o vídeo da receita.";
  const read = prep ? "O preparo é lido" : "A receita é lida";
  return [
    {
      platform: "youtube",
      steps: [video, "Toque em Compartilhar.", "Escolha Receitas de Casa."],
      note: `${read} da descrição do vídeo.`,
    },
    {
      platform: "tiktok",
      steps: [
        video,
        "Toque na seta de Compartilhar.",
        "Toque em Mais (ou Outros apps) e escolha Receitas de Casa.",
      ],
      note: `${read} da legenda do vídeo.`,
    },
    {
      platform: "instagram",
      steps: [
        "Abra o post ou reel e copie o texto da legenda.",
        "Toque em Compartilhar (avião de papel) e depois em Compartilhar em…",
        "Escolha Receitas de Casa e toque em Colar legenda.",
      ],
      note: "O Instagram envia só o link, por isso a legenda precisa ser colada.",
    },
  ];
}

function SocialInstructions({ kind }: { kind: RecipeKind }) {
  return (
    <>
      <Text style={styles.muted}>
        A importação começa na rede social: compartilhe o vídeo ou post com o
        app e a IA monta {KIND[kind].the} para você revisar.
      </Text>
      {networks(kind).map((n) => (
        <View key={n.platform} style={[styles.card, { gap: spacing.sm }]}>
          <View style={[styles.row, { gap: spacing.md }]}>
            <View style={local.platformIcon}>
              <Ionicons
                name={PLATFORM_ICON[n.platform] as IconName}
                size={22}
                color={colors.primary}
              />
            </View>
            <Text style={[styles.subtitle, { flex: 1 }]}>
              {PLATFORM_LABEL[n.platform]}
            </Text>
          </View>
          {n.steps.map((step, i) => (
            <View
              key={i}
              style={[
                styles.row,
                { alignItems: "flex-start", gap: spacing.sm },
              ]}
            >
              <View style={local.stepBadge}>
                <Text style={local.stepNumber}>{i + 1}</Text>
              </View>
              <Text style={[styles.body, { flex: 1 }]}>{step}</Text>
            </View>
          ))}
          <Text style={styles.muted}>{n.note}</Text>
        </View>
      ))}
      <Text style={styles.muted}>
        Cada importação usa um dos seus usos de IA do mês. É preciso estar com a
        conta conectada.
      </Text>
    </>
  );
}

const local = StyleSheet.create({
  bigInput: { minHeight: 140 },
  platformIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  stepBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  stepNumber: {
    fontFamily: fonts.serifSemiBold,
    fontSize: 12,
    color: colors.primary,
  },
});
