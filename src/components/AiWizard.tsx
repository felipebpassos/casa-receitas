import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { AiDiet, AiLevel, RecipeIdea } from "@/lib/aiImport";
import { normalizeSearch } from "@/lib/shopping";
import type { Ingredient, Recipe, RecipeKind } from "@/lib/types";
import { KIND } from "./RecipeKind";
import { colors, fonts, radius, spacing } from "./theme";
import { Chip, Field, Input, styles } from "./ui";

// Perguntas guiadas do "Com IA": uma por tela, dentro da folha de /recipe/import.

type IconName = ComponentProps<typeof Ionicons>["name"];
/** Ícone do Ionicons ou, quando ele não tem um que sirva, do MaterialCommunityIcons. */
type CardIcon =
  | IconName
  | { mci: ComponentProps<typeof MaterialCommunityIcons>["name"] };

/** Por onde a pessoa começa. */
export type Goal = "dish" | "suggest" | "free";
export type WizardStep = "goal" | "ingredients" | "level" | "diets" | "ideas";

/** Sequência de perguntas de cada caminho. */
export function stepsFor(goal: Goal | null): WizardStep[] {
  if (goal === "dish") return ["goal", "level", "diets"];
  if (goal === "suggest")
    return ["goal", "ingredients", "level", "diets", "ideas"];
  return ["goal"];
}

const MAX_PANTRY = 30;
export const MAX_PREPS = 10;
export const MAX_NOTES = 300;

export const LEVELS: {
  value: AiLevel;
  title: string;
  text: string;
  icon: CardIcon;
}[] = [
  {
    value: "quick",
    title: "Rápido",
    text: "Pronto em até 30 minutos, com poucos ingredientes e passos simples.",
    icon: "flash-outline",
  },
  {
    value: "home",
    title: "Padrão",
    text: "Equilíbrio entre sabor e praticidade, com ingredientes fáceis de achar.",
    icon: { mci: "pot-steam-outline" },
  },
  {
    value: "chef",
    title: "Elaborado",
    text: "Mais tempo e capricho, com técnicas de chef.",
    icon: "ribbon-outline",
  },
];

export const DIETS: { value: AiDiet; label: string }[] = [
  { value: "vegetarian", label: "Vegetariano" },
  { value: "vegan", label: "Vegano" },
  { value: "gluten_free", label: "Sem glúten" },
  { value: "lactose_free", label: "Sem lactose" },
];

// --- Cor do tipo (Receita: laranja; Preparo: oliva) ---

type Tint = { color: string; background: string };
const TintContext = createContext<Tint>({
  color: KIND.RECIPE.color,
  background: KIND.RECIPE.background,
});
const useTint = () => useContext(TintContext);

/** Pinta as peças do wizard com a cor do que está sendo criado. */
export function WizardTint({
  kind,
  children,
}: {
  kind: RecipeKind;
  children: ReactNode;
}) {
  const k = KIND[kind];
  const value = useMemo(
    () => ({ color: k.color, background: k.background }),
    [k],
  );
  return <TintContext.Provider value={value}>{children}</TintContext.Provider>;
}

// --- Peças comuns ---

/** Pergunta da etapa, com a explicação curta embaixo. */
export function Question({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={{ gap: spacing.xs }}>
      <Text style={s.question}>{title}</Text>
      {!!hint && <Text style={styles.muted}>{hint}</Text>}
    </View>
  );
}

/** Bolinhas de progresso. */
export function Progress({ index, count }: { index: number; count: number }) {
  const tint = useTint();
  if (count < 2) return null;
  return (
    <View
      style={s.dots}
      accessibilityLabel={`Pergunta ${index + 1} de ${count}`}
    >
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={[
            s.dot,
            i === index && [s.dotActive, { backgroundColor: tint.color }],
            i < index && [s.dotDone, { backgroundColor: tint.color }],
          ]}
        />
      ))}
    </View>
  );
}

/** Card de opção grande (ícone, título, explicação). */
export function ChoiceCard({
  icon,
  title,
  text,
  selected,
  onPress,
  right,
  children,
}: {
  icon: CardIcon;
  title: string;
  text: string;
  selected?: boolean;
  onPress: () => void;
  right?: ReactNode;
  /** Conteúdo extra quando selecionado (ex.: campo para digitar). */
  children?: ReactNode;
}) {
  const tint = useTint();
  return (
    <View
      style={[
        s.choice,
        selected && {
          borderColor: tint.color,
          backgroundColor: tint.background,
        },
      ]}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={`${title}. ${text}`}
        style={({ pressed }) => [
          s.choiceHead,
          pressed && !selected && { opacity: 0.7 },
        ]}
      >
        <View
          style={[
            s.choiceIcon,
            { backgroundColor: tint.background },
            selected && { backgroundColor: tint.color },
          ]}
        >
          {typeof icon === "string" ? (
            <Ionicons
              name={icon}
              size={22}
              color={selected ? colors.onPrimary : tint.color}
            />
          ) : (
            <MaterialCommunityIcons
              name={icon.mci}
              size={22}
              color={selected ? colors.onPrimary : tint.color}
            />
          )}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={s.choiceTitle}>{title}</Text>
          <Text style={s.choiceText}>{text}</Text>
        </View>
        {right ?? (
          <Ionicons
            name={selected ? "checkmark-circle" : "chevron-forward"}
            size={20}
            color={selected ? tint.color : colors.muted}
          />
        )}
      </Pressable>
      {selected && children ? (
        <View style={{ paddingTop: spacing.sm }}>{children}</View>
      ) : null}
    </View>
  );
}

// --- Etapas ---

export function GoalStep({
  kind,
  goal,
  onGoal,
  dish,
  onDish,
  text,
  onText,
  onSubmitDish,
  disabled,
}: {
  kind: RecipeKind;
  goal: Goal | null;
  onGoal: (goal: Goal) => void;
  dish: string;
  onDish: (v: string) => void;
  text: string;
  onText: (v: string) => void;
  onSubmitDish: () => void;
  disabled?: boolean;
}) {
  const prep = kind === "PREP";
  return (
    <>
      <Question title="Escolha uma das opções abaixo" />
      <ChoiceCard
        icon={KIND[kind].icon}
        title={
          prep ? "Tenho um preparo em mente" : "Tenho uma receita em mente"
        }
        text="Você diz qual, e a IA cria pra você."
        selected={goal === "dish"}
        onPress={() => onGoal("dish")}
      >
        <Input
          value={dish}
          onChangeText={onDish}
          placeholder={prep ? "Qual preparo?" : "Qual prato?"}
          autoFocus
          maxLength={200}
          returnKeyType="next"
          onSubmitEditing={onSubmitDish}
          editable={!disabled}
        />
      </ChoiceCard>
      <ChoiceCard
        icon="bulb-outline"
        title="Quero ideias"
        text={
          prep
            ? "Não sabe o que fazer? A IA sugere 3 opções."
            : "Não sabe o que cozinhar? A IA sugere 3 pratos."
        }
        selected={goal === "suggest"}
        onPress={() => onGoal("suggest")}
      />
      <ChoiceCard
        icon="chatbubble-ellipses-outline"
        title="Descrever para a IA"
        text={`Faça um pedido específico para a IA, ou cole ${prep ? "um preparo pronto" : "uma receita pronta"}.`}
        selected={goal === "free"}
        onPress={() => onGoal("free")}
      >
        <Input
          value={text}
          onChangeText={onText}
          placeholder={
            prep
              ? 'Ex.: "Um molho de tomate rústico, sem açúcar"\nou cole aqui o texto de um preparo'
              : 'Ex.: "Um risoto de cogumelos para 2, sem vinho"\nou cole aqui o texto de uma receita'
          }
          multiline
          autoFocus
          maxLength={8000}
          style={{ minHeight: 140 }}
          textAlignVertical="top"
          editable={!disabled}
        />
      </ChoiceCard>
    </>
  );
}

/** "Quero ideias": ingredientes do catálogo e preparos da pessoa (na mesma busca) e texto livre. Tudo opcional. */
export function IdeasInputStep({
  kind,
  catalog,
  ingredients,
  onIngredients,
  preps,
  selectedPreps,
  onPreps,
  notes,
  onNotes,
}: {
  kind: RecipeKind;
  catalog: Ingredient[];
  ingredients: string[];
  onIngredients: (names: string[]) => void;
  /** Preparos da pessoa (vazio quando o que está sendo criado é um preparo). */
  preps: Recipe[];
  selectedPreps: string[];
  onPreps: (ids: string[]) => void;
  notes: string;
  onNotes: (v: string) => void;
}) {
  const tint = useTint();
  const [query, setQuery] = useState("");
  const q = normalizeSearch(query);
  const chosen = useMemo(
    () => new Set(ingredients.map(normalizeSearch)),
    [ingredients],
  );
  const full = ingredients.length >= MAX_PANTRY;
  const prepsFull = selectedPreps.length >= MAX_PREPS;

  // Preparos e ingredientes na mesma lista; só o que existe (catálogo ou preparos salvos).
  const suggestions = useMemo((): Suggestion[] => {
    if (!q) return [];
    const prepHits: Suggestion[] = prepsFull
      ? []
      : preps
          .filter(
            (p) =>
              !selectedPreps.includes(p.id) &&
              normalizeSearch(p.name).includes(q),
          )
          .map((p) => ({ type: "prep", id: p.id, name: p.name }));
    const ingredientHits: Suggestion[] = full
      ? []
      : catalog
          .filter(
            (i) =>
              normalizeSearch(i.name).includes(q) &&
              !chosen.has(normalizeSearch(i.name)),
          )
          .map((i) => ({ type: "ingredient", id: i.id, name: i.name }));
    return [...prepHits.slice(0, 3), ...ingredientHits].slice(0, 6);
  }, [q, preps, selectedPreps, prepsFull, catalog, chosen, full]);

  const add = (item: Suggestion | undefined) => {
    setQuery("");
    if (!item) return;
    if (item.type === "prep") onPreps([...selectedPreps, item.id]);
    else onIngredients([...ingredients, item.name]);
  };

  const chosenPreps = preps.filter((p) => selectedPreps.includes(p.id));
  const hasPreps = preps.length > 0;

  return (
    <>
      <Question title="Escolha ingredientes ou descreva o que procura." />

      <Field label="Ingredientes" optional>
        <Input
          value={query}
          onChangeText={setQuery}
          placeholder={
            full && (prepsFull || !hasPreps)
              ? "Limite atingido"
              : hasPreps
                ? "Buscar ingredientes ou seus preparos"
                : "Buscar ingredientes: frango, tomate..."
          }
          returnKeyType="done"
          submitBehavior="submit"
          onSubmitEditing={() => add(suggestions[0])}
          editable={!(full && (prepsFull || !hasPreps))}
          maxLength={60}
        />
        {!!q && (
          <View style={s.suggestions}>
            {suggestions.length ? (
              suggestions.map((item) => (
                <Pressable
                  key={`${item.type}-${item.id}`}
                  onPress={() => add(item)}
                  style={({ pressed }) => [
                    s.suggestion,
                    pressed && { backgroundColor: tint.background },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Adicionar ${item.name}${item.type === "prep" ? " (preparo)" : ""}`}
                >
                  <Ionicons
                    name={item.type === "prep" ? KIND.PREP.icon : "add"}
                    size={16}
                    color={item.type === "prep" ? KIND.PREP.color : tint.color}
                  />
                  <Text style={[styles.body, { flex: 1 }]}>{item.name}</Text>
                  {item.type === "prep" && (
                    <Text style={[s.prepTag, { color: KIND.PREP.color }]}>
                      Preparo
                    </Text>
                  )}
                </Pressable>
              ))
            ) : (
              <View style={s.suggestion}>
                <Text style={[styles.muted, { flex: 1 }]}>
                  Nada encontrado. Descreva no campo abaixo.
                </Text>
              </View>
            )}
          </View>
        )}
        {(ingredients.length > 0 || chosenPreps.length > 0) && (
          <View style={s.chips}>
            {chosenPreps.map((p) => (
              <Chip
                key={p.id}
                label={p.name}
                onRemove={() =>
                  onPreps(selectedPreps.filter((x) => x !== p.id))
                }
              />
            ))}
            {ingredients.map((name) => (
              <Chip
                key={name}
                label={name}
                onRemove={() =>
                  onIngredients(ingredients.filter((x) => x !== name))
                }
              />
            ))}
          </View>
        )}
      </Field>

      <Field label="O que você procura?" optional>
        <Input
          value={notes}
          onChangeText={onNotes}
          placeholder={
            kind === "PREP"
              ? "Ex.: uma base para massas que dure na geladeira"
              : "Ex.: algo leve para o jantar, sem forno"
          }
          multiline
          maxLength={MAX_NOTES}
          style={{ minHeight: 80 }}
          textAlignVertical="top"
        />
      </Field>
    </>
  );
}

/** Item da busca do "Quero ideias": ingrediente do catálogo ou preparo da pessoa. */
type Suggestion = { type: "ingredient" | "prep"; id: string; name: string };

export function LevelStep({
  kind,
  value,
  onChange,
}: {
  kind: RecipeKind;
  value: AiLevel;
  onChange: (v: AiLevel) => void;
}) {
  return (
    <>
      <Question
        title="Qual o nível?"
        hint={`Quanto ${KIND[kind].the} pode dar de trabalho.`}
      />
      {LEVELS.map((l) => (
        <ChoiceCard
          key={l.value}
          icon={l.icon}
          title={l.title}
          text={l.text}
          selected={value === l.value}
          onPress={() => onChange(l.value)}
        />
      ))}
    </>
  );
}

export function DietStep({
  value,
  onChange,
}: {
  value: AiDiet[];
  onChange: (v: AiDiet[]) => void;
}) {
  const tint = useTint();
  const toggle = (d: AiDiet) => {
    if (value.includes(d)) return onChange(value.filter((x) => x !== d));
    // Vegano já é vegetariano: não precisa marcar os dois.
    const next =
      d === "vegan"
        ? value.filter((x) => x !== "vegetarian")
        : d === "vegetarian"
          ? value.filter((x) => x !== "vegan")
          : value;
    onChange([...next, d]);
  };
  return (
    <>
      <Question
        title="Alguma restrição?"
        hint="Marque quantas quiser, ou siga sem nenhuma."
      />
      <View style={s.chips}>
        {DIETS.map((d) => (
          <Chip
            key={d.value}
            label={d.label}
            selected={value.includes(d.value)}
            onPress={() => toggle(d.value)}
            tint={tint.color}
          />
        ))}
      </View>
    </>
  );
}

export function IdeasStep({
  kind,
  ideas,
  loading,
  selected,
  generating,
  onSelect,
}: {
  kind: RecipeKind;
  ideas: RecipeIdea[];
  loading: boolean;
  /** Nome da ideia escolhida (a geração só começa no botão do rodapé). */
  selected: string | null;
  /** Gerando a ideia escolhida (mostra o carregando no card). */
  generating: boolean;
  onSelect: (idea: RecipeIdea) => void;
}) {
  const tint = useTint();
  return (
    <>
      <Question
        title="Escolha uma ideia"
        hint={`Escolha uma e a IA monta ${kind === "PREP" ? "o preparo completo" : "a receita completa"}.`}
      />
      {loading && !ideas.length ? (
        <View
          style={[
            styles.card,
            styles.row,
            {
              gap: spacing.md,
              justifyContent: "center",
              paddingVertical: spacing.xl,
            },
          ]}
        >
          <ActivityIndicator color={tint.color} />
          <Text style={styles.muted}>Pensando em ideias...</Text>
        </View>
      ) : (
        ideas.map((idea) => (
          <ChoiceCard
            key={idea.name}
            icon={KIND[kind].icon}
            title={idea.name}
            text={`${idea.description} · ~${idea.minutes} min`}
            selected={selected === idea.name}
            onPress={() => !generating && onSelect(idea)}
            right={
              generating && selected === idea.name ? (
                <ActivityIndicator color={tint.color} />
              ) : undefined
            }
          />
        ))
      )}
    </>
  );
}

const s = StyleSheet.create({
  question: {
    fontFamily: fonts.serifSemiBold,
    fontSize: 20,
    color: colors.text,
  },
  dots: { flexDirection: "row", gap: 6, justifyContent: "center" },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.border },
  dotActive: { width: 18 },
  dotDone: { opacity: 0.45 },
  choice: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  choiceHead: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  choiceIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryLight,
  },
  choiceTitle: {
    fontFamily: fonts.serifSemiBold,
    fontSize: 17,
    color: colors.text,
  },
  choiceText: { fontSize: 13, lineHeight: 18, color: colors.muted },
  prepTag: { fontSize: 12, fontWeight: "600" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  suggestions: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    overflow: "hidden",
    backgroundColor: colors.card,
  },
  suggestion: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
});
