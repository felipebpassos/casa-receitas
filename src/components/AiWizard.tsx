import Ionicons from "@expo/vector-icons/Ionicons";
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
  Animated,
  Easing,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewInstance,
} from "react-native";
import {
  prefersReducedMotion,
  useReducedMotion,
} from "@/hooks/useReducedMotion";
import type { AiBudget, AiDiet, AiDifficulty, AiExtra, AiTime, RecipeIdea } from "@/lib/aiImport";
import { haptic } from "@/lib/haptics";
import { classifyDishInput, MAX_ADJUSTMENT, type DishInput } from "@/lib/aiInput";
import { PLATFORM_LABEL, parseSource } from "@/lib/source";
import type { RecipeKind } from "@/lib/types";
import { KIND } from "./RecipeKind";
import { useSheetScroll } from "./Sheet";
import { colors, fonts, radius, spacing } from "./theme";
import { Button, Chip, Field, Input, styles } from "./ui";

// Perguntas guiadas do "Com IA", dentro da folha de /recipe/import.

type IconName = ComponentProps<typeof Ionicons>["name"];

/** Por onde a pessoa começa (escolhido no "+"): uma receita específica ("dish") ou ideias ("suggest"). */
export type Goal = "dish" | "suggest";
export type WizardStep = "details" | "ideas";

/** Sequência de telas de cada caminho: texto, tempo, dificuldade, orçamento e preferências ficam numa tela só. */
export function stepsFor(goal: Goal): WizardStep[] {
  return goal === "suggest" ? ["details", "ideas"] : ["details"];
}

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

/** Escala de 5 níveis, do mínimo ao máximo; o padrão é o meio (Média). */
export const DIFFICULTIES: Choice<AiDifficulty>[] = [
  { value: "beginner", label: "Iniciante", hint: "Poucos ingredientes e passos bem simples, para quem está começando." },
  { value: "easy", label: "Fácil", hint: "Técnicas simples e poucos passos, para quem cozinha pouco." },
  { value: "medium", label: "Média", hint: "Técnicas do dia a dia de quem já cozinha." },
  { value: "advanced", label: "Difícil", hint: "Técnicas mais elaboradas, para quem já cozinha bem." },
  { value: "chef", label: "Chef", hint: "Técnicas de chef, explicadas em cada passo." },
];

/** Escala de 5 níveis, do mínimo ao máximo; o padrão é o meio (Normal). */
export const BUDGETS: Choice<AiBudget>[] = [
  { value: "very_low", label: "Bem econômico", hint: "O mais barato possível: ingredientes básicos, de despensa, que rendem bem." },
  { value: "low", label: "Econômico", hint: "Ingredientes baratos e fáceis de achar." },
  { value: "normal", label: "Normal", hint: "Ingredientes comuns de supermercado." },
  { value: "high", label: "Especial", hint: "Pode ter um ou dois ingredientes especiais para caprichar." },
  { value: "very_high", label: "Sem limite", hint: "Vale usar ingredientes nobres, como cortes especiais, frutos do mar e queijos finos." },
];

export const DIETS: { value: AiDiet; label: string }[] = [
  { value: "vegetarian", label: "Vegetariano" },
  { value: "vegan", label: "Vegano" },
  { value: "gluten_free", label: "Sem glúten" },
  { value: "lactose_free", label: "Sem lactose" },
];

/** Preferências práticas: não repetem tempo, dificuldade nem orçamento. */
export const EXTRAS: { value: AiExtra; label: string }[] = [
  { value: "no_oven", label: "Sem forno" },
  { value: "air_fryer", label: "Airfryer" },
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

/** Tempo aproximado de uma ideia: "~40 min", "~1 h", "~1 h 30 min". */
function approxTime(minutes: number): string {
  if (minutes < 60) return `~${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `~${h} h ${m} min` : `~${h} h`;
}

/** Duração do animateNextLayout (o card terminando de abrir), antes de rolar até ele. */
const LAYOUT_MS = 320;

/**
 * Ideia num card que expande: fechado, só o nome e o tempo (os preparos com o nome do tipo);
 * tocando, abre a descrição e o botão de gerar (`children`). Aberto perto do rodapé, a folha
 * rola até ele caber inteiro.
 */
function IdeaCard({
  idea,
  expanded,
  onToggle,
  order,
  children,
}: {
  idea: RecipeIdea;
  expanded: boolean;
  onToggle: () => void;
  /** Posição na entrada em cascata. */
  order: number;
  children: ReactNode;
}) {
  const tint = useTint();
  // Espera a folha (ou a troca de tela) assentar, para a cascata ficar visível.
  const enter = useEntrance(order, { wait: 160 });
  const press = usePressScale();
  const pop = usePop(expanded);
  const reveal = useSheetScroll()?.reveal;
  const ref = useRef<ViewInstance>(null);
  const kind = idea.kind ?? "RECIPE";
  const meta = `${kind === "PREP" ? `${KIND.PREP.label} · ` : ""}${approxTime(idea.minutes)}`;

  useEffect(() => {
    if (!expanded || !reveal) return;
    const timer = setTimeout(
      () => ref.current && reveal(ref.current),
      prefersReducedMotion() ? 0 : LAYOUT_MS,
    );
    return () => clearTimeout(timer);
  }, [expanded, reveal]);

  return (
    <Animated.View
      ref={ref}
      style={[
        s.choice,
        expanded && {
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
        onPress={onToggle}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${idea.name}. ${meta}`}
        style={s.choiceHead}
      >
        <Animated.View
          style={[
            s.choiceIcon,
            { backgroundColor: tint.background },
            expanded && { backgroundColor: tint.color },
            { transform: [{ scale: pop }] },
          ]}
        >
          <Ionicons
            name={KIND[kind].icon}
            size={20}
            color={expanded ? colors.onPrimary : tint.color}
          />
        </Animated.View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={s.choiceTitle}>{idea.name}</Text>
          <Text style={s.choiceMeta}>{meta}</Text>
        </View>
        <Ionicons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={20}
          color={expanded ? tint.color : colors.muted}
        />
      </Pressable>
      {expanded && (
        <Rise>
          <View style={s.ideaBody}>{children}</View>
        </Rise>
      )}
    </Animated.View>
  );
}

// --- Etapas ---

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
 * texto, tempo, dificuldade, orçamento e preferências.
 * A pergunta do texto fica no topo da folha (veja detailsQuestion).
 * - "Tenho em mente": o texto é o prato (nome e, se quiser, detalhes) e é obrigatório.
 * - "Quero ideias": o texto é o que a pessoa procura; tudo é opcional.
 * Tempo, dificuldade e orçamento são independentes e já vêm em "Sem pressa" (sem limite de tempo),
 * "Média" e "Normal" (o meio das escalas).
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
  budget,
  onBudget,
  diets,
  onDiets,
  extras,
  onExtras,
  pantry,
}: {
  goal: "dish" | "suggest";
  kind: RecipeKind;
  text: string;
  onText: (v: string) => void;
  /** Com algo na despensa: a tag "Usar o que tenho em casa" (a IA usa o que tem). */
  pantry?: HomeOption | null;
  time: AiTime | null;
  onTime: (v: AiTime | null) => void;
  difficulty: AiDifficulty;
  onDifficulty: (v: AiDifficulty) => void;
  budget: AiBudget;
  onBudget: (v: AiBudget) => void;
  diets: AiDiet[];
  onDiets: (v: AiDiet[]) => void;
  extras: AiExtra[];
  onExtras: (v: AiExtra[]) => void;
}) {
  const dish = goal === "dish";
  // Receita colada ou link: as opções continuam valendo, mas o texto prevalece (a IA fica fiel a ele).
  const dishInput = dish ? classifyDishInput(text) : null;
  return (
    <>
      <Input
        value={text}
        onChangeText={onText}
        placeholder={TEXT_EXAMPLE[goal][kind]}
        accessibilityLabel={detailsQuestion(goal).title}
        multiline
        // Sem foco automático: o teclado abrindo enquanto a folha ainda sobe desloca a tela
        // (softwareKeyboardLayoutMode "pan") e o campo fica escondido sob o cabeçalho.
        maxLength={dish ? MAX_DISH_TEXT : MAX_NOTES}
        // Sobe sobre o espaço do topo do conteúdo: fica perto da pergunta, no cabeçalho.
        style={{ minHeight: dish ? 96 : 80, marginTop: -spacing.lg }}
        textAlignVertical="top"
      />
      {dishInput && dishInput.mode !== "request" && (
        <DishInputHint input={dishInput} kind={kind} />
      )}
      <Field label="Tempo">
        <ChoiceChips options={TIMES} value={time} onChange={onTime} label="Tempo" />
      </Field>

      <View style={styles.separator} />
      <Field label="Dificuldade">
        <ScaleSlider options={DIFFICULTIES} value={difficulty} onChange={onDifficulty} label="Dificuldade" />
      </Field>

      <View style={styles.separator} />
      <Field label="Orçamento">
        <ScaleSlider options={BUDGETS} value={budget} onChange={onBudget} label="Orçamento" />
      </Field>

      <View style={styles.separator} />
      <Field label="Preferências" optional>
        <PreferenceChips
          diets={diets}
          onDiets={onDiets}
          extras={extras}
          onExtras={onExtras}
          home={pantry}
        />
      </Field>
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
  let text = `Texto colado: a IA mantém ${the} o mais fiel possível ao texto.`;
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

/** Bolinha da escala e marcas das opções no trilho. */
const THUMB = 26;
const STOP = 8;
/** Altura da área de toque da escala (a bolinha fica no meio). */
const SCALE_HEIGHT = 40;
/** Balão da explicação: largura máxima, ponta e distância até a bolinha. */
const TIP_MAX = 240;
const TIP_ARROW = 6;
const TIP_BOTTOM = SCALE_HEIGHT - (SCALE_HEIGHT - THUMB) / 2 + TIP_ARROW + 2;
/** Nome do nível embaixo da bolinha: sobe sobre a folga da área de toque. */
const VALUE_LINE = 16;
const VALUE_OVERLAP = (SCALE_HEIGHT - THUMB) / 2 - 2;

/**
 * Posição de algo de largura `box` centrado na bolinha (em `pos`), sem passar das pontas da escala.
 * `width`: o trilho útil (entre os centros da bolinha nas duas pontas).
 */
function centeredOnThumb(pos: Animated.Value, width: number, box: number) {
  const total = width + THUMB;
  if (box >= total) return 0;
  const edge = box / 2 - THUMB / 2;
  // Menor que a bolinha: nunca encosta nas pontas.
  if (edge <= 0) return Animated.add(pos, -edge);
  return pos.interpolate({
    inputRange: [0, edge, width - edge, width],
    outputRange: [0, 0, total - box, total - box],
  });
}

/**
 * Escala de escolha única (Dificuldade, Orçamento): do mínimo, à esquerda, ao máximo, à direita.
 * Dá para arrastar a bolinha (para na opção mais perto ao soltar) ou tocar no trilho.
 * Logo abaixo da bolinha, o nome da opção (acompanha o arraste). Segurando a bolinha, um balão
 * em cima dela explica a opção sob o dedo.
 */
function ScaleSlider<T extends string>({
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
  const last = options.length - 1;
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  // Largura útil do trilho (entre os centros da bolinha nas duas pontas).
  const [width, setWidth] = useState(0);
  const [pos] = useState(() => new Animated.Value(0));
  // Opção sob o dedo enquanto arrasta (só vira escolha ao soltar). Null: parado.
  const [preview, setPreview] = useState<number | null>(null);
  const shown = preview ?? index;

  // Parado, a bolinha vai (com mola) para a opção escolhida.
  useEffect(() => {
    if (preview != null || !width) return;
    Animated.spring(pos, {
      toValue: last > 0 ? (index / last) * width : 0,
      friction: 7,
      tension: 140,
      useNativeDriver: false,
    }).start();
  }, [index, width, preview, last, pos]);

  const select = (i: number) => {
    if (i === index) return;
    haptic.tap();
    onChange(options[i].value);
  };

  // Recriado só quando a escolha, a largura ou as opções mudam: nada disso muda no meio do arraste.
  const pan = useMemo(() => {
    const drag = { startX: 0, index };
    /** Posição do dedo no trilho → a bolinha acompanha e a opção mais perto fica em destaque. */
    const follow = (x: number) => {
      if (!width) return;
      const clamped = Math.min(width, Math.max(0, x));
      pos.setValue(clamped);
      const i = Math.round((clamped / width) * last);
      if (i !== drag.index) {
        drag.index = i;
        haptic.tap();
        setPreview(i);
      }
    };
    const end = (commit: boolean) => {
      setPreview(null);
      if (commit && drag.index !== index) onChange(options[drag.index].value);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      // Não deixa a rolagem nem o arrastar da folha roubarem o gesto.
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        pos.stopAnimation();
        drag.index = index;
        setPreview(index);
        // A área de toque tem meia bolinha de folga de cada lado.
        drag.startX = e.nativeEvent.locationX - THUMB / 2;
        follow(drag.startX);
      },
      onPanResponderMove: (_, g) => follow(drag.startX + g.dx),
      onPanResponderRelease: () => end(true),
      onPanResponderTerminate: () => end(false),
    });
  }, [index, width, last, options, onChange, pos]);

  const hint = options[shown]?.hint;

  // Balão e nome do nível centrados na bolinha, sem passar das pontas da escala.
  const tipWidth = Math.min(TIP_MAX, width + THUMB);
  const tipX = centeredOnThumb(pos, width, tipWidth);
  const arrowX = Animated.add(pos, THUMB / 2 - TIP_ARROW);
  // Largura do nome, medida a cada troca (até medir, fica invisível para não pular).
  const [valueWidth, setValueWidth] = useState(0);
  const valueX = centeredOnThumb(pos, width, valueWidth);

  return (
    <View>
      <View
        {...pan.panHandlers}
        onLayout={(e) => setWidth(Math.max(0, e.nativeEvent.layout.width - THUMB))}
        style={s.scale}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: options[shown]?.label }}
        accessibilityHint={hint}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === "increment") select(Math.min(last, index + 1));
          if (e.nativeEvent.actionName === "decrement") select(Math.max(0, index - 1));
        }}
      >
        {/* Filhos sem toque: o locationX vem sempre da área inteira. */}
        <View style={s.scaleTrack} pointerEvents="none">
          <Animated.View style={[s.scaleFill, { width: pos, backgroundColor: tint.color }]} />
        </View>
        {options.map((o, i) => {
          // A marca do meio (o "normal") é um pouco maior.
          const size = i * 2 === last ? STOP + 4 : STOP;
          return (
            <View
              key={o.value}
              pointerEvents="none"
              style={[
                s.scaleStop,
                {
                  left: THUMB / 2 + (last > 0 ? (i / last) * width : 0) - size / 2,
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                },
                i <= shown && { backgroundColor: tint.color },
              ]}
            />
          );
        })}
        <Animated.View
          pointerEvents="none"
          style={[s.scaleThumb, { borderColor: tint.color, transform: [{ translateX: pos }] }]}
        />
        {/* Segurando a bolinha: a explicação da opção sob o dedo, num balão em cima dela. */}
        {preview != null && !!hint && (
          <>
            <Animated.View
              pointerEvents="none"
              style={[styles.tip, s.scaleTip, { width: tipWidth, transform: [{ translateX: tipX }] }]}
            >
              <Text style={styles.tipText}>
                <Text style={{ fontWeight: "700" }}>{options[shown]?.label}</Text>
                {`: ${hint}`}
              </Text>
            </Animated.View>
            <Animated.View pointerEvents="none" style={[s.scaleTipArrow, { transform: [{ translateX: arrowX }] }]} />
          </>
        )}
      </View>
      {/* Logo abaixo da bolinha, o nome do nível (a explicação fica no balão). */}
      <View style={s.scaleValueRow} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Animated.Text
          onLayout={(e) => setValueWidth(Math.ceil(e.nativeEvent.layout.width))}
          style={[s.scaleValue, { color: tint.color, opacity: valueWidth ? 1 : 0, transform: [{ translateX: valueX }] }]}
          numberOfLines={1}
        >
          {options[shown]?.label}
        </Animated.Text>
      </View>
    </View>
  );
}

/** Escolha única em chips (Tempo). */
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

/** "Usar o que tenho em casa" (com algo na despensa): a IA usa o que tem. */
export type HomeOption = { checked: boolean; onChange: (v: boolean) => void };

/** Preferências (marca quantas quiser): "Usar o que tenho em casa" (se houver), depois as dietas e as práticas. */
function PreferenceChips({
  diets,
  onDiets,
  extras,
  onExtras,
  home,
}: {
  diets: AiDiet[];
  onDiets: (v: AiDiet[]) => void;
  extras: AiExtra[];
  onExtras: (v: AiExtra[]) => void;
  home?: HomeOption | null;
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
      {home && (
        <Chip
          label="Usar o que tenho em casa"
          selected={home.checked}
          onPress={() => home.onChange(!home.checked)}
          tint={tint.color}
        />
      )}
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

/**
 * "Quer ajustar algo?": frase curta que vai junto do pedido quando a IA gera de novo.
 * O mesmo campo nas ideias e no resumo da receita gerada.
 */
export function AdjustField({
  value,
  onChange,
  placeholder,
  editable = true,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  editable?: boolean;
}) {
  return (
    <Field label="Quer ajustar algo?" optional>
      <Input
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        accessibilityLabel="Quer ajustar algo?"
        multiline
        maxLength={MAX_ADJUSTMENT}
        editable={editable}
        textAlignVertical="top"
      />
    </Field>
  );
}

/**
 * As ideias (a pergunta "Escolha uma ideia" fica no topo da folha). Cada uma vem com o tipo que a IA
 * escolheu: os preparos aparecem com o ícone e o nome do tipo (a receita gerada sai desse tipo, e dá
 * para trocar no resumo). Tocar numa ideia abre a descrição e o botão de gerar; uma aberta por vez.
 */
export function IdeasStep({
  ideas,
  loading,
  expanded,
  generating,
  onToggle,
  onGenerate,
  quotaNote,
  outOfQuota,
}: {
  ideas: RecipeIdea[];
  loading: boolean;
  /** Nome da ideia aberta. */
  expanded: string | null;
  /** Gerando a ideia aberta (o botão dela mostra o carregando). */
  generating: boolean;
  onToggle: (idea: RecipeIdea) => void;
  onGenerate: (idea: RecipeIdea) => void;
  /** Usos restantes do mês, embaixo do "Gerar receita" (a receita gasta a cota; as ideias não). */
  quotaNote: string | null;
  outOfQuota: boolean;
}) {
  const tint = useTint();
  if (loading && !ideas.length) {
    return (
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
    );
  }
  return (
    <View style={{ gap: spacing.sm }}>
      {ideas.map((idea, i) => {
        const open = expanded === idea.name;
        const kind = KIND[idea.kind ?? "RECIPE"];
        return (
          <IdeaCard
            key={idea.name}
            idea={idea}
            expanded={open}
            onToggle={() => !generating && onToggle(idea)}
            order={i}
          >
            <Text style={s.ideaDescription}>{idea.description}</Text>
            <Button
              tint={tint.color}
              title={generating && open ? `Montando ${kind.the}...` : `Gerar ${kind.noun}`}
              icon="sparkles"
              loading={generating && open}
              subtitle={quotaNote}
              disabled={loading || outOfQuota}
              onPress={() => onGenerate(idea)}
            />
          </IdeaCard>
        );
      })}
    </View>
  );
}

/**
 * Rodapé das ideias: "Quer ajustar algo?" logo acima de "Gerar novas ideias". O ajuste vai nas
 * próximas ideias e na receita da ideia escolhida. Com o teclado aberto o botão fica embaixo dele:
 * o "enviar" do teclado já pede as novas ideias.
 */
export function IdeasFooter({
  adjustment,
  onAdjustment,
  onMore,
  loading,
  disabled,
}: {
  adjustment: string;
  onAdjustment: (v: string) => void;
  onMore: () => void;
  /** Pedindo as novas ideias. */
  loading: boolean;
  /** Gerando a receita ou sem cota. */
  disabled: boolean;
}) {
  const tint = useTint();
  return (
    <View style={{ gap: spacing.xs }}>
      <Input
        value={adjustment}
        onChangeText={onAdjustment}
        placeholder="Quer ajustar algo? Ex.: sem carne"
        accessibilityLabel="Quer ajustar algo? (opcional)"
        maxLength={MAX_ADJUSTMENT}
        editable={!loading && !disabled}
        returnKeyType="send"
        onSubmitEditing={() => {
          if (adjustment.trim() && !loading && !disabled) onMore();
        }}
      />
      <Button
        tint={tint.color}
        title="Gerar novas ideias"
        icon="refresh"
        variant="ghost"
        loading={loading}
        disabled={disabled}
        onPress={onMore}
      />
    </View>
  );
}

const s = StyleSheet.create({
  choice: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  choiceHead: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  choiceIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryLight,
  },
  choiceTitle: {
    fontFamily: fonts.serifSemiBold,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
  },
  choiceMeta: { fontSize: 13, lineHeight: 18, color: colors.muted },
  // Card aberto: descrição e botão de gerar, alinhados com o card inteiro.
  ideaBody: { paddingTop: spacing.md, gap: spacing.md },
  ideaDescription: { fontSize: 14, lineHeight: 20, color: colors.text },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  // Escala (Dificuldade, Orçamento): área de toque alta, trilho fino no meio.
  scale: { height: SCALE_HEIGHT, justifyContent: "center" },
  // Linha do nome do nível: sobe sobre a folga de baixo da área de toque.
  scaleValueRow: { height: VALUE_LINE, marginTop: -VALUE_OVERLAP },
  scaleValue: { position: "absolute", left: 0, top: 0, fontSize: 13, lineHeight: VALUE_LINE, fontWeight: "700" },
  // Balão em cima da bolinha; desenhado por cima do que vem antes (o rótulo do campo).
  scaleTip: { left: 0, bottom: TIP_BOTTOM, zIndex: 2 },
  // Ponta do balão (triângulo para baixo), na cor dele.
  scaleTipArrow: {
    position: "absolute",
    left: 0,
    bottom: TIP_BOTTOM - TIP_ARROW,
    width: 0,
    height: 0,
    borderLeftWidth: TIP_ARROW,
    borderRightWidth: TIP_ARROW,
    borderTopWidth: TIP_ARROW,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderTopColor: colors.text,
    zIndex: 2,
    elevation: 8,
  },
  scaleTrack: {
    position: "absolute",
    left: THUMB / 2,
    right: THUMB / 2,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    overflow: "hidden",
  },
  scaleFill: { height: 4 },
  scaleStop: { position: "absolute", backgroundColor: colors.border },
  scaleThumb: {
    position: "absolute",
    left: 0,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    borderWidth: 3,
    backgroundColor: colors.card,
    shadowColor: "#3D342E",
    shadowOpacity: 0.18,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
});
