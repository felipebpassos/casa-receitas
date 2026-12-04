import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
} from "react-native";
import {
  prefersReducedMotion,
  useReducedMotion,
} from "@/hooks/useReducedMotion";
import type { AiDiet, AiDifficulty, AiExtra, AiTime, RecipeIdea } from "@/lib/aiImport";
import { classifyDishInput, type DishInput } from "@/lib/aiInput";
import { PLATFORM_LABEL, parseSource } from "@/lib/source";
import { normalizeSearch } from "@/lib/shopping";
import type { Ingredient, Recipe, RecipeKind } from "@/lib/types";
import { KIND } from "./RecipeKind";
import { colors, fonts, radius, spacing } from "./theme";
import { Chip, Field, Input, NO_AUTOFILL, styles } from "./ui";

// Perguntas guiadas do "Com IA", dentro da folha de /recipe/import.

type IconName = ComponentProps<typeof Ionicons>["name"];
/** Ícone do Ionicons ou, quando ele não tem um que sirva, do MaterialCommunityIcons. */
type CardIcon =
  | IconName
  | { mci: ComponentProps<typeof MaterialCommunityIcons>["name"] };

/** Por onde a pessoa começa: uma receita específica ("dish") ou ideias ("suggest"). */
export type Goal = "dish" | "suggest";
export type WizardStep = "goal" | "details" | "ideas";

/** Sequência de telas de cada caminho: ingredientes, texto, tempo, dificuldade e preferências ficam numa tela só. */
export function stepsFor(goal: Goal | null): WizardStep[] {
  if (goal === "dish") return ["goal", "details"];
  if (goal === "suggest") return ["goal", "details", "ideas"];
  return ["goal"];
}

const MAX_PANTRY = 30;
export const MAX_PREPS = 10;
export const MAX_NOTES = 300;
/** "O que deseja preparar?": pedido, receita colada ou link (o mesmo limite do servidor). */
const MAX_DISH_TEXT = 8000;

/** Opção de escolha única. */
type Choice<T> = { value: T; label: string; hint?: string };

/** "Sem pressa" (padrão, `null`) não limita o tempo; só as outras duas restringem. */
export const TIMES: Choice<AiTime | null>[] = [
  { value: null, label: "Sem pressa" },
  { value: "quick", label: "Até 30 min" },
  { value: "hour", label: "Até 1 h" },
];

/** Padrão: Fácil. */
export const DIFFICULTIES: Choice<AiDifficulty>[] = [
  { value: "easy", label: "Fácil", hint: "Técnicas simples e poucos passos, para quem cozinha pouco." },
  { value: "medium", label: "Média", hint: "Técnicas do dia a dia de quem já cozinha." },
  { value: "hard", label: "Difícil", hint: "Técnicas de chef, explicadas em cada passo." },
];

export const DIETS: { value: AiDiet; label: string }[] = [
  { value: "vegetarian", label: "Vegetariano" },
  { value: "vegan", label: "Vegano" },
  { value: "gluten_free", label: "Sem glúten" },
  { value: "lactose_free", label: "Sem lactose" },
];

/** Preferências práticas: não repetem tempo nem dificuldade. */
export const EXTRAS: { value: AiExtra; label: string }[] = [
  { value: "no_oven", label: "Sem forno" },
  { value: "air_fryer", label: "Airfryer" },
  { value: "budget", label: "Econômico" },
  { value: "no_fry", label: "Sem fritura" },
  { value: "high_fiber", label: "Rico em fibras" },
  { value: "high_protein", label: "Rico em proteínas" },
  { value: "low_carb", label: "Low carb" },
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

/** Desenha um CardIcon (Ionicons ou MaterialCommunityIcons). */
function CardIconView({
  icon,
  size,
  color,
}: {
  icon: CardIcon;
  size: number;
  color: string;
}) {
  return typeof icon === "string" ? (
    <Ionicons name={icon} size={size} color={color} />
  ) : (
    <MaterialCommunityIcons name={icon.mci} size={size} color={color} />
  );
}

// --- Movimento (leve; parado com "Reduzir movimento" do sistema) ---

const useNativeDriver = Platform.OS !== "web";

/** Curva da entrada: começa devagar, acelera e passa um pouquinho do lugar antes de assentar. */
const ENTRANCE_EASING = Easing.bezier(0.45, 0, 0.25, 1.35);

/**
 * Entrada em cascata: o item aparece subindo e crescendo um pouco, `order` posições depois
 * do primeiro (120 ms entre um e outro), depois de esperar `wait` ms. Sem `order`, já começa
 * no lugar (sem animação).
 */
function useEntrance(
  order?: number,
  { wait = 0, distance = 36 }: { wait?: number; distance?: number } = {},
) {
  const [value] = useState(
    () => new Animated.Value(order == null || prefersReducedMotion() ? 1 : 0),
  );
  useEffect(() => {
    if (order == null || prefersReducedMotion()) return;
    Animated.timing(value, {
      toValue: 1,
      duration: 650,
      delay: wait + order * 120,
      easing: ENTRANCE_EASING,
      useNativeDriver,
    }).start();
    // Só ao montar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return {
    // Fica sólido já na primeira metade do caminho, para o movimento aparecer.
    opacity: value.interpolate({
      inputRange: [0, 0.45],
      outputRange: [0, 1],
      extrapolate: "clamp",
    }),
    translateY: value.interpolate({
      inputRange: [0, 1],
      outputRange: [distance, 0],
    }),
    scale: value.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }),
  };
}

/** Aparece subindo, num percurso curto (ex.: o campo que abre dentro de um card escolhido). */
function Rise({ order = 0, children }: { order?: number; children: ReactNode }) {
  const enter = useEntrance(order, { distance: 12 });
  return (
    <Animated.View
      style={{
        opacity: enter.opacity,
        transform: [{ translateY: enter.translateY }],
      }}
    >
      {children}
    </Animated.View>
  );
}

/** Pulinho quando `active` vira true (ícone do que foi escolhido). */
function usePop(active: boolean | undefined) {
  const [value] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!active || prefersReducedMotion()) return;
    value.setValue(0.8);
    Animated.spring(value, {
      toValue: 1,
      friction: 4,
      tension: 160,
      useNativeDriver,
    }).start();
  }, [active, value]);
  return value;
}

/** Encolhe um pouco enquanto o dedo está em cima. */
function usePressScale() {
  const [value] = useState(() => new Animated.Value(1));
  const to = (toValue: number) =>
    Animated.spring(value, {
      toValue,
      friction: 6,
      tension: 220,
      useNativeDriver,
    }).start();
  return { scale: value, onPressIn: () => to(0.97), onPressOut: () => to(1) };
}

/** Card de opção grande (ícone, título, explicação). */
export function ChoiceCard({
  icon,
  title,
  text,
  selected,
  onPress,
  right,
  order,
  children,
}: {
  icon: CardIcon;
  title: string;
  text: string;
  selected?: boolean;
  onPress: () => void;
  right?: ReactNode;
  /** Posição na entrada em cascata (sem ela, o card não anima ao aparecer). */
  order?: number;
  /** Conteúdo extra quando selecionado (ex.: campo para digitar). */
  children?: ReactNode;
}) {
  const tint = useTint();
  // Espera a folha (ou a troca de tela) assentar, para a cascata ficar visível.
  const enter = useEntrance(order, { wait: 160 });
  const press = usePressScale();
  const pop = usePop(selected);
  return (
    <Animated.View
      style={[
        s.choice,
        selected && {
          borderColor: tint.color,
          backgroundColor: tint.background,
        },
        {
          opacity: enter.opacity,
          transform: [
            { translateY: enter.translateY },
            { scale: enter.scale },
            { scale: press.scale },
          ],
        },
      ]}
    >
      <Pressable
        onPress={onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={`${title}. ${text}`}
        style={s.choiceHead}
      >
        <Animated.View
          style={[
            s.choiceIcon,
            { backgroundColor: tint.background },
            selected && { backgroundColor: tint.color },
            { transform: [{ scale: pop }] },
          ]}
        >
          <CardIconView
            icon={icon}
            size={22}
            color={selected ? colors.onPrimary : tint.color}
          />
        </Animated.View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={s.choiceTitle}>{title}</Text>
          <Text style={s.choiceText}>{text}</Text>
        </View>
        {/* Selecionado fica sem ícone (a cor do card já mostra); o espaço continua para o texto não mudar de lugar. */}
        {right ??
          (selected ? (
            <View style={{ width: 20 }} />
          ) : (
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          ))}
      </Pressable>
      {selected && children ? (
        <Rise>
          <View style={{ paddingTop: spacing.sm }}>{children}</View>
        </Rise>
      ) : null}
    </Animated.View>
  );
}

// --- Etapas ---

/** Primeira tela: os dois caminhos. Os dois avançam no toque. */
export function GoalStep({
  kind,
  goal,
  onGoal,
}: {
  kind: RecipeKind;
  goal: Goal | null;
  onGoal: (goal: Goal) => void;
}) {
  const prep = kind === "PREP";
  return (
    <>
      {/* O que a pessoa quer (nome e detalhes) é a primeira pergunta da tela seguinte. */}
      <ChoiceCard
        icon={KIND[kind].icon}
        title={
          prep ? "Preparo específico" : "Receita específica"
        }
        text="Você diz qual, e a IA cria pra você."
        selected={goal === "dish"}
        onPress={() => onGoal("dish")}
        order={0}
      />
      <ChoiceCard
        icon="bulb-outline"
        title="Quero ideias"
        text="À procura de inspiração? A IA sugere 3 opções."
        selected={goal === "suggest"}
        onPress={() => onGoal("suggest")}
        order={1}
      />
    </>
  );
}

/** Ingredientes do catálogo e preparos da pessoa, escolhidos na mesma busca. */
type IngredientProps = {
  catalog: Ingredient[];
  ingredients: string[];
  onIngredients: (names: string[]) => void;
  /** Preparos da pessoa (vazio quando o que está sendo criado é um preparo). */
  preps: Recipe[];
  selectedPreps: string[];
  onPreps: (ids: string[]) => void;
};

/** Exemplos do campo de texto de cada caminho guiado. */
const TEXT_EXAMPLE: Record<"dish" | "suggest", Record<RecipeKind, string>> = {
  dish: {
    RECIPE:
      "Ex.: lasanha de berinjela bem cremosa",
    PREP: "Ex.: molho de tomate encorpado, sem açúcar",
  },
  suggest: {
    RECIPE: "Ex.: algo leve para o jantar, sem forno",
    PREP: "Ex.: uma base para massas que dure na geladeira",
  },
};

/**
 * Pergunta da tela única, mostrada no topo da folha (no lugar de "Criar com IA").
 * É também o rótulo do campo de texto, o primeiro da tela.
 */
export function detailsQuestion(goal: "dish" | "suggest"): { title: string } {
  return goal === "dish" ? { title: "O que deseja preparar?" } : { title: "O que procura?" };
}

/**
 * Tela única dos caminhos guiados, em blocos separados por divisórias:
 * texto e ingredientes (com os preparos na mesma busca), tempo, dificuldade e preferências.
 * A pergunta do texto fica no topo da folha (veja detailsQuestion).
 * - "Tenho em mente": o texto é o prato (nome e, se quiser, detalhes) e é obrigatório.
 * - "Quero ideias": o texto é o que a pessoa procura; tudo é opcional.
 * Tempo e dificuldade são independentes e já vêm em "Sem pressa" (sem limite de tempo) e "Fácil".
 */
export function DetailsStep({
  goal,
  kind,
  text,
  onText,
  time,
  onTime,
  difficulty,
  onDifficulty,
  diets,
  onDiets,
  extras,
  onExtras,
  ...ingredientProps
}: IngredientProps & {
  goal: "dish" | "suggest";
  kind: RecipeKind;
  text: string;
  onText: (v: string) => void;
  time: AiTime | null;
  onTime: (v: AiTime | null) => void;
  difficulty: AiDifficulty;
  onDifficulty: (v: AiDifficulty) => void;
  diets: AiDiet[];
  onDiets: (v: AiDiet[]) => void;
  extras: AiExtra[];
  onExtras: (v: AiExtra[]) => void;
}) {
  const dish = goal === "dish";
  const difficultyHint = DIFFICULTIES.find((d) => d.value === difficulty)?.hint;
  // Receita colada ou link: a IA usa o que veio; tempo, dificuldade, preferências e ingredientes não se aplicam.
  const dishInput = dish ? classifyDishInput(text) : null;
  return (
    <>
      <Input
        value={text}
        onChangeText={onText}
        placeholder={TEXT_EXAMPLE[goal][kind]}
        accessibilityLabel={detailsQuestion(goal).title}
        multiline
        autoFocus={dish}
        maxLength={dish ? MAX_DISH_TEXT : MAX_NOTES}
        // Sobe sobre o espaço do topo do conteúdo: fica perto da pergunta, no cabeçalho.
        style={{ minHeight: dish ? 96 : 80, marginTop: -spacing.lg }}
        textAlignVertical="top"
      />
      {dishInput && dishInput.mode !== "request" ? (
        <DishInputHint input={dishInput} kind={kind} />
      ) : (
        <>
          <IngredientField {...ingredientProps} />

          <View style={styles.separator} />
          <Field label="Tempo">
            <ChoiceChips options={TIMES} value={time} onChange={onTime} label="Tempo" />
          </Field>

          <View style={styles.separator} />
          <Field label="Dificuldade">
            <View style={{ gap: spacing.sm }}>
              <ChoiceChips options={DIFFICULTIES} value={difficulty} onChange={onDifficulty} label="Dificuldade" />
              {!!difficultyHint && <Text style={styles.muted}>{difficultyHint}</Text>}
            </View>
          </Field>

          <View style={styles.separator} />
          <Field label="Preferências" optional>
            <PreferenceChips diets={diets} onDiets={onDiets} extras={extras} onExtras={onExtras} />
          </Field>
        </>
      )}
    </>
  );
}

/** O que a IA vai fazer com um link ou uma receita colada. */
function DishInputHint({
  input,
  kind,
}: {
  input: Exclude<DishInput, { mode: "request" }>;
  kind: RecipeKind;
}) {
  const tint = useTint();
  const the = KIND[kind].the;
  let icon: IconName = "document-text-outline";
  let text = `Texto colado: a IA organiza ${the} como está, sem mudar o tempo, a dificuldade nem os ingredientes.`;
  if (input.mode === "link") {
    const platform = parseSource(input.url)?.platform ?? "site";
    const where = platform === "site" ? "de site" : `do ${PLATFORM_LABEL[platform]}`;
    icon = "link-outline";
    // O servidor lê sozinho só YouTube (descrição) e TikTok (legenda); os outros precisam do texto.
    text =
      platform === "youtube" || platform === "tiktok"
        ? `Link ${where}: a IA monta ${the} a partir do post. Se faltar algo, cole o texto junto.`
        : `Link ${where}: cole também o texto d${the}${platform === "site" ? "" : " (a legenda do post)"}. Só pelo link não dá para ler.`;
  }
  return (
    <View style={[styles.row, { alignItems: "flex-start" }]}>
      <Ionicons name={icon} size={18} color={tint.color} style={{ marginTop: 1 }} />
      <Text style={[styles.muted, { flex: 1 }]}>{text}</Text>
    </View>
  );
}

/**
 * "Ingredientes" numa linha só: a própria busca (no catálogo e nos preparos da pessoa),
 * com o "+" e o nome da seção no lugar do rótulo. O que é escolhido vira chip embaixo.
 */
function IngredientField({
  catalog,
  ingredients,
  onIngredients,
  preps,
  selectedPreps,
  onPreps,
}: IngredientProps) {
  const tint = useTint();
  const inputRef = useRef<TextInputInstance>(null);
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  // Onde o campo está na tela e onde a busca termina, para ancorar a lista.
  const [fieldY, setFieldY] = useState<number | null>(null);
  const [searchBottom, setSearchBottom] = useState(0);
  const q = normalizeSearch(query);
  const chosen = useMemo(
    () => new Set(ingredients.map(normalizeSearch)),
    [ingredients],
  );
  const full = ingredients.length >= MAX_PANTRY;
  const prepsFull = selectedPreps.length >= MAX_PREPS;

  // Tudo o que dá para escolher (preparos salvos e catálogo), já em ordem alfabética.
  const options = useMemo(
    () =>
      [
        ...preps.map((p) => ({ type: "prep" as const, id: p.id, name: p.name })),
        ...catalog.map((i) => ({
          type: "ingredient" as const,
          id: i.id,
          name: i.name,
        })),
      ]
        .map((o) => ({ ...o, search: normalizeSearch(o.name) }))
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    [preps, catalog],
  );

  // Ao tocar na caixa a lista já aparece inteira; digitar filtra.
  const suggestions = useMemo(
    (): Suggestion[] =>
      options.filter((o) =>
        o.type === "prep"
          ? !prepsFull && !selectedPreps.includes(o.id) && o.search.includes(q)
          : !full && !chosen.has(o.search) && o.search.includes(q),
      ),
    [options, q, prepsFull, selectedPreps, full, chosen],
  );
  const showList = focused || !!q;

  const add = (item: Suggestion | undefined) => {
    setQuery("");
    if (!item) return;
    if (item.type === "prep") onPreps([...selectedPreps, item.id]);
    else onIngredients([...ingredients, item.name]);
  };

  const chosenPreps = preps.filter((p) => selectedPreps.includes(p.id));
  const hasPreps = preps.length > 0;
  const limit = full && (prepsFull || !hasPreps);
  const placeholder = limit
    ? "Limite atingido"
    : hasPreps
      ? "Ingredientes ou preparos (opcional)"
      : "Ingredientes (opcional)";

  return (
    <>
      {/* onLayout: posição do campo na tela, para a lista abrir logo abaixo da busca. */}
      <View
        style={{ gap: spacing.xs }}
        onLayout={(e) => setFieldY(e.nativeEvent.layout.y)}
      >
        {/* O "+" e o nome da seção ficam dentro da própria busca. */}
        <View
          style={[styles.input, s.search, limit && { opacity: 0.6 }]}
          onLayout={(e) =>
            setSearchBottom(e.nativeEvent.layout.y + e.nativeEvent.layout.height)
          }
        >
          <Pressable
            onPress={() => inputRef.current?.focus()}
            disabled={limit}
            hitSlop={8}
            accessible={false}
            style={[s.addIcon, { backgroundColor: tint.background }]}
          >
            <Ionicons name="add" size={18} color={tint.color} />
          </Pressable>
          <TextInput
            ref={inputRef}
            value={query}
            onChangeText={setQuery}
            placeholder={placeholder}
            placeholderTextColor={colors.muted}
            accessibilityLabel={placeholder}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            returnKeyType="done"
            // Com texto, "OK" adiciona o primeiro e continua; vazio, fecha a lista.
            submitBehavior={q ? "submit" : "blurAndSubmit"}
            onSubmitEditing={() => q && add(suggestions[0])}
            editable={!limit}
            maxLength={60}
            {...NO_AUTOFILL}
            style={s.searchInput}
          />
        </View>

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
      </View>

      {/*
        Lista numa camada por cima do resto, logo abaixo da busca. Fica fora do campo (irmã dele
        na tela), porque no Android o que sai dos limites do pai não recebe toques.
      */}
      {showList && fieldY != null && (suggestions.length > 0 || !!q) && (
        <View style={[s.dropdown, { top: fieldY + searchBottom + spacing.xs }]}>
          <ScrollView
            style={s.suggestions}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
          >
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
                  Nada encontrado. Descreva no campo acima.
                </Text>
              </View>
            )}
          </ScrollView>
        </View>
      )}
    </>
  );
}

/** Item da busca de ingredientes: ingrediente do catálogo ou preparo da pessoa. */
type Suggestion = { type: "ingredient" | "prep"; id: string; name: string };

/** Escolha única em chips (Tempo, Dificuldade). */
function ChoiceChips<T extends string | null>({
  options,
  value,
  onChange,
  label,
}: {
  options: Choice<T>[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  const tint = useTint();
  return (
    <View style={s.chips} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => (
        <Chip
          key={o.value ?? "none"}
          label={o.label}
          selected={o.value === value}
          onPress={() => onChange(o.value)}
          tint={tint.color}
          accessibilityRole="radio"
        />
      ))}
    </View>
  );
}

/** Preferências (marca quantas quiser): primeiro as dietas, depois as práticas. */
function PreferenceChips({
  diets,
  onDiets,
  extras,
  onExtras,
}: {
  diets: AiDiet[];
  onDiets: (v: AiDiet[]) => void;
  extras: AiExtra[];
  onExtras: (v: AiExtra[]) => void;
}) {
  const tint = useTint();
  const toggleDiet = (d: AiDiet) => {
    if (diets.includes(d)) return onDiets(diets.filter((x) => x !== d));
    // Vegano já é vegetariano: não precisa marcar os dois.
    const next =
      d === "vegan"
        ? diets.filter((x) => x !== "vegetarian")
        : d === "vegetarian"
          ? diets.filter((x) => x !== "vegan")
          : diets;
    onDiets([...next, d]);
  };
  const toggleExtra = (e: AiExtra) =>
    onExtras(extras.includes(e) ? extras.filter((x) => x !== e) : [...extras, e]);
  return (
    <View style={s.chips}>
      {DIETS.map((d) => (
        <Chip
          key={d.value}
          label={d.label}
          selected={diets.includes(d.value)}
          onPress={() => toggleDiet(d.value)}
          tint={tint.color}
        />
      ))}
      {EXTRAS.map((e) => (
        <Chip
          key={e.value}
          label={e.label}
          selected={extras.includes(e.value)}
          onPress={() => toggleExtra(e.value)}
          tint={tint.color}
        />
      ))}
    </View>
  );
}

/** "Pensando": brilhinho que pulsa e balança devagar (parado com "Reduzir movimento"). */
function Thinking({ color }: { color: string }) {
  const reducedMotion = useReducedMotion();
  const [value] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reducedMotion) return;
    const half = (toValue: number) =>
      Animated.timing(value, {
        toValue,
        duration: 650,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver,
      });
    const loop = Animated.loop(Animated.sequence([half(1), half(0)]));
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, value]);
  return (
    <Animated.View
      style={{
        opacity: value.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }),
        transform: [
          { scale: value.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.12] }) },
          { rotate: value.interpolate({ inputRange: [0, 1], outputRange: ["-8deg", "8deg"] }) },
        ],
      }}
    >
      <Ionicons name="sparkles" size={22} color={color} />
    </Animated.View>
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
          <Thinking color={tint.color} />
          <Text style={styles.muted}>Pensando em ideias...</Text>
        </View>
      ) : (
        ideas.map((idea, i) => (
          <ChoiceCard
            key={idea.name}
            icon={KIND[kind].icon}
            title={idea.name}
            text={`${idea.description} · ~${idea.minutes} min`}
            selected={selected === idea.name}
            onPress={() => !generating && onSelect(idea)}
            order={i}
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
  addIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  // Caixa da busca de ingredientes: o visual do campo, com o "+" dentro.
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: 0,
    paddingLeft: spacing.sm,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.text,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  // Camada da lista de ingredientes: por cima do resto da tela, com sombra.
  dropdown: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 20,
    elevation: 8,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    shadowColor: "#3D342E",
    shadowOpacity: 0.16,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  suggestions: {
    // Rola dentro da caixa (cerca de 6 itens à vista) em vez de esticar a tela.
    maxHeight: 264,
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
