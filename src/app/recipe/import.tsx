import Ionicons from "@expo/vector-icons/Ionicons";
import * as Clipboard from "expo-clipboard";
import { router, useLocalSearchParams } from "expo-router";
import * as Sharing from "expo-sharing";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import {
  DietStep,
  GoalStep,
  IdeasInputStep,
  IdeasStep,
  LevelStep,
  Progress,
  stepsFor,
  WizardTint,
  type Goal,
} from "@/components/AiWizard";
import { KIND } from "@/components/RecipeKind";
import { Sheet, useSheet } from "@/components/Sheet";
import { colors, fonts, radius, spacing } from "@/components/theme";
import { toast } from "@/components/Toast";
import { Button, Field, Input, Segmented, styles } from "@/components/ui";
import { useData } from "@/context/DataProvider";
import {
  getAiQuota,
  importRecipe,
  NeedsTextError,
  quotaText,
  suggestRecipes,
  type AiDiet,
  type AiLevel,
  type AiQuota,
  type IdeaOptions,
  type RecipeIdea,
} from "@/lib/aiImport";
import { haptic } from "@/lib/haptics";
import { setImportDraft } from "@/lib/importDraft";
import {
  toImportDraft,
  type AiRecipe,
  type DraftPrep,
} from "@/lib/recipeImport";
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
 * Receita com IA.
 * - mode=idea: perguntas guiadas (prato em mente, "Quero ideias", ou descrever para a IA).
 * - mode=social: instruções de como compartilhar da rede social para o app.
 * - shared=1: chegou um compartilhamento (link + legenda) e a IA monta a receita (ou o preparo).
 */
export default function ImportRecipeScreen() {
  const params = useLocalSearchParams<{
    mode?: string;
    kind?: string;
    shared?: string;
  }>();
  const kind: RecipeKind = params.kind === "PREP" ? "PREP" : "RECIPE";
  if (params.mode === "idea") return <IdeaWizard kind={kind} />;
  return <SocialImport initialKind={kind} shared={params.shared === "1"} />;
}

/** Cota de IA do mês (null enquanto carrega ou para visitante). */
function useAiQuota(isGuest: boolean) {
  const [quota, setQuota] = useState<AiQuota | null>(null);
  useEffect(() => {
    if (isGuest) return;
    let cancelled = false;
    getAiQuota()
      .then((q) => !cancelled && setQuota(q))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [isGuest]);
  const remaining = quota ? Math.max(0, quota.quota - quota.used) : null;
  const text = quota ? quotaText(quota) : null;
  return { setQuota, outOfQuota: remaining === 0, text };
}

/** Abre o cadastro preenchido com a receita da IA. */
function useOpenDraft() {
  const data = useData();
  return (
    sheet: ReturnType<typeof useSheet>,
    recipe: AiRecipe,
    kind: RecipeKind,
    preps: DraftPrep[] = [],
  ) => {
    setImportDraft(toImportDraft(recipe, data.catalog, kind, preps));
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

function IdeaWizard({ kind }: { kind: RecipeKind }) {
  const data = useData();
  const sheet = useSheet();
  const openDraft = useOpenDraft();
  const quota = useAiQuota(data.isGuest);

  const [goal, setGoal] = useState<Goal | null>(null);
  const [dish, setDish] = useState("");
  const [text, setText] = useState("");
  const [ingredients, setIngredients] = useState<string[]>([]);
  const [prepIds, setPrepIds] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [level, setLevel] = useState<AiLevel>("home");
  const [diets, setDiets] = useState<AiDiet[]>([]);
  const [ideas, setIdeas] = useState<RecipeIdea[]>([]);
  const [seen, setSeen] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [generating, setGenerating] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [chosenIdea, setChosenIdea] = useState<RecipeIdea | null>(null);

  // Receita pode usar os preparos da pessoa; preparo leva só ingredientes.
  const allPreps = useMemo(
    () =>
      kind === "RECIPE"
        ? data.recipes
            .filter((r) => r.kind === "PREP")
            .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
        : [],
    [data.recipes, kind],
  );
  const suggest = goal === "suggest";
  const chosenPreps: DraftPrep[] = suggest
    ? allPreps
        .filter((p) => prepIds.includes(p.id))
        .map((p) => ({ id: p.id, name: p.name }))
    : [];

  const steps = stepsFor(goal);
  const step = steps[index] ?? "goal";
  const busy = generating || suggesting;
  const isLast = index === steps.length - 1 || step === "diets";

  const go = (next: number) => {
    if (busy || next === index) return;
    setDirection(next > index ? 1 : -1);
    setIndex(next);
    haptic.step();
  };

  const options = (dishName: string): IdeaOptions => ({
    dish: dishName,
    pantry: suggest ? ingredients : [],
    preps: chosenPreps.map((p) => p.name),
    notes: suggest ? notes.trim() : "",
    level,
    diets,
  });

  const generate = async (input: { text?: string; idea?: IdeaOptions }) => {
    setGenerating(true);
    try {
      const { recipe, usage } = await importRecipe({
        mode: "idea",
        kind,
        ...input,
      });
      quota.setQuota(usage);
      openDraft(sheet, recipe, kind, chosenPreps);
    } catch (e) {
      haptic.warning();
      toast.error(e, {
        title: `Não foi possível gerar ${KIND[kind].the}`,
      });
    } finally {
      setGenerating(false);
    }
  };

  const loadIdeas = async (more: boolean) => {
    const exclude = more ? seen : [];
    setSuggesting(true);
    setChosenIdea(null);
    if (!more) setIdeas([]);
    try {
      const list = await suggestRecipes(kind, options(""), exclude);
      setIdeas(list);
      setSeen([...exclude, ...list.map((i) => i.name)]);
    } catch (e) {
      haptic.warning();
      toast.error(e, { title: "Não foi possível sugerir ideias" });
    } finally {
      setSuggesting(false);
    }
  };

  const chooseGoal = (g: Goal) => {
    if (busy) return;
    setGoal(g);
    haptic.tap();
  };

  // Escolher uma opção só marca; quem avança é o botão do rodapé.
  const chooseLevel = (l: AiLevel) => {
    setLevel(l);
    haptic.tap();
  };

  const chooseIdea = (idea: RecipeIdea) => {
    setChosenIdea(idea);
    haptic.tap();
  };

  const finish = () => {
    if (goal === "dish") return generate({ idea: options(dish.trim()) });
    go(index + 1);
    void loadIdeas(false);
  };

  const generateIdea = () =>
    chosenIdea &&
    generate({
      idea: options(
        `${chosenIdea.name} (${chosenIdea.description})`.slice(0, 200),
      ),
    });

  const footer = data.isGuest
    ? null
    : (() => {
        switch (step) {
          case "goal":
            if (goal === "free")
              return (
                <Button
                  tint={KIND[kind].color}
                  title={
                    generating
                      ? `Montando ${KIND[kind].the}...`
                      : `Gerar ${KIND[kind].noun}`
                  }
                  icon="sparkles"
                  loading={generating}
                  disabled={quota.outOfQuota || text.trim().length < 3}
                  onPress={() => generate({ text: text.trim() })}
                />
              );
            if (goal)
              return (
                <Button
                  tint={KIND[kind].color}
                  title="Continuar"
                  icon="arrow-forward"
                  disabled={goal === "dish" && dish.trim().length < 2}
                  onPress={() => go(1)}
                />
              );
            return null;
          case "ingredients":
            return (
              <Button
                tint={KIND[kind].color}
                title="Continuar"
                icon="arrow-forward"
                onPress={() => go(index + 1)}
              />
            );
          case "level":
            return (
              <Button
                tint={KIND[kind].color}
                title="Continuar"
                icon="arrow-forward"
                onPress={() => go(index + 1)}
              />
            );
          case "diets":
            return (
              <Button
                tint={KIND[kind].color}
                title={
                  goal === "dish"
                    ? generating
                      ? `Montando ${KIND[kind].the}...`
                      : `Gerar ${KIND[kind].noun}`
                    : "Ver ideias"
                }
                icon="sparkles"
                loading={generating}
                disabled={quota.outOfQuota}
                onPress={finish}
              />
            );
          case "ideas":
            return (
              <View style={{ gap: spacing.sm }}>
                {ideas.length > 0 && (
                  <Button
                    tint={KIND[kind].color}
                    title={
                      generating
                        ? `Montando ${KIND[kind].the}...`
                        : `Gerar ${KIND[kind].noun}`
                    }
                    icon="sparkles"
                    loading={generating}
                    disabled={!chosenIdea || suggesting || quota.outOfQuota}
                    onPress={generateIdea}
                  />
                )}
                <Button
                  tint={KIND[kind].color}
                  title={ideas.length ? "Outras ideias" : "Tentar de novo"}
                  icon="refresh"
                  variant={ideas.length ? "ghost" : "secondary"}
                  loading={suggesting}
                  disabled={generating || quota.outOfQuota}
                  onPress={() => loadIdeas(ideas.length > 0)}
                />
              </View>
            );
        }
      })();

  return (
    <Sheet
      anim={sheet.anim}
      kind={kind}
      title="Criar com IA"
      onClose={sheet.dismiss}
      onBack={index > 0 && !busy ? () => go(index - 1) : undefined}
      swipeToClose={!busy}
      step={index}
      direction={direction}
      footer={footer}
    >
      {data.isGuest ? (
        <LoginCard />
      ) : (
        <WizardTint kind={kind}>
          <Progress index={index} count={steps.length} />
          {step === "goal" && (
            <GoalStep
              kind={kind}
              goal={goal}
              onGoal={chooseGoal}
              dish={dish}
              onDish={setDish}
              text={text}
              onText={setText}
              onSubmitDish={() => dish.trim().length >= 2 && go(1)}
              disabled={busy}
            />
          )}
          {step === "ingredients" && (
            <IdeasInputStep
              kind={kind}
              catalog={data.catalog}
              ingredients={ingredients}
              onIngredients={setIngredients}
              preps={allPreps}
              selectedPreps={prepIds}
              onPreps={setPrepIds}
              notes={notes}
              onNotes={setNotes}
            />
          )}
          {step === "level" && (
            <LevelStep kind={kind} value={level} onChange={chooseLevel} />
          )}
          {step === "diets" && <DietStep value={diets} onChange={setDiets} />}
          {step === "ideas" && (
            <IdeasStep
              kind={kind}
              ideas={ideas}
              loading={suggesting}
              selected={chosenIdea?.name ?? null}
              generating={generating}
              onSelect={chooseIdea}
            />
          )}
          {(isLast || goal === "free") && !!quota.text && (
            <Text style={styles.muted}>{quota.text}</Text>
          )}
        </WizardTint>
      )}
    </Sheet>
  );
}

// --- Importar de rede social ---

function SocialImport({
  initialKind,
  shared,
}: {
  initialKind: RecipeKind;
  shared: boolean;
}) {
  const data = useData();
  const sheet = useSheet();
  const openDraft = useOpenDraft();
  const quota = useAiQuota(data.isGuest);

  const [kind, setKind] = useState<RecipeKind>(initialKind);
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
        const { recipe, usage } = await importRecipe({
          mode: "social",
          kind,
          url: url || undefined,
          text: body || undefined,
        });
        quota.setQuota(usage);
        openDraft(sheet, recipe, kind);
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

  const title = shared
    ? `Importar ${KIND[kind].noun}`
    : "Importar de rede social";
  const showInstructions = !shared;
  const quotaNote = quota.text;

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
      disabled={outOfQuota}
    />
  );

  return (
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

          {shared && (
            <Field label="Cadastrar como">
              <Segmented<RecipeKind>
                value={kind}
                onChange={setKind}
                options={[
                  {
                    value: "RECIPE",
                    label: KIND.RECIPE.label,
                    icon: KIND.RECIPE.icon,
                  },
                  {
                    value: "PREP",
                    label: KIND.PREP.label,
                    icon: KIND.PREP.icon,
                  },
                ]}
              />
            </Field>
          )}

          <Text style={styles.muted}>
            A IA monta {KIND[kind].the} e você revisa tudo antes de salvar.
            {quotaNote ? ` ${quotaNote}` : ""}
          </Text>
        </>
      )}
    </Sheet>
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
