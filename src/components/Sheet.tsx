import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type GestureResponderEvent,
  type ScrollViewInstance,
  type ViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import type { RecipeKind } from '@/lib/types';
import { KIND, KindIcon } from './RecipeKind';
import { colors, fonts, radius, spacing } from './theme';

const useNativeDriver = Platform.OS !== 'web';

/**
 * Animação de entrada/saída da folha: sobe ao montar; `close(depois)` desce e então chama `depois`.
 * `dismiss()` desce e sai da tela (volta, ou vai para o início se não houver para onde voltar).
 * `settle()` volta a folha para cima (ex.: arrastada para fechar, mas o fechamento pede confirmação).
 */
export type SheetControls = ReturnType<typeof useSheet>;

export function useSheet() {
  const [anim] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.spring(anim, { toValue: 1, useNativeDriver, friction: 10, tension: 70 }).start();
  }, [anim]);
  const close = (then?: () => void) =>
    Animated.timing(anim, { toValue: 0, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver }).start(() => then?.());
  return {
    anim,
    close,
    settle: () => Animated.spring(anim, { toValue: 1, useNativeDriver, friction: 10, tension: 70 }).start(),
    dismiss: () => close(() => (router.canGoBack() ? router.back() : router.replace('/'))),
  };
}

/**
 * Rolagem do conteúdo da folha, para algo "grudar" no topo ao rolar (ex.: barra de formatação).
 * `contentRef` é a referência para medir posições (`measureLayout`) no mesmo sistema de `scrollY`;
 * `contentHeight` muda quando o conteúdo muda de tamanho (hora de medir de novo).
 * `reveal(alvo)` rola o mínimo para o alvo (algo dentro do conteúdo) ficar inteiro à vista
 * (ex.: card que acabou de expandir perto do rodapé).
 */
type SheetScroll = {
  scrollY: Animated.Value;
  contentRef: RefObject<ViewInstance | null>;
  contentHeight: number;
  reveal: (target: ViewInstance) => void;
};
const SheetScrollContext = createContext<SheetScroll | null>(null);
export const useSheetScroll = () => useContext(SheetScrollContext);

/** Botão redondo do cabeçalho da folha (mesmo visual do fechar). */
export function SheetButton({
  icon,
  label,
  onPress,
  active,
  disabled,
  children,
}: {
  icon?: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: (e: GestureResponderEvent) => void;
  active?: boolean;
  disabled?: boolean;
  /** Conteúdo no lugar do ícone (ex.: carregando). */
  children?: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active, disabled: !!disabled }}
      style={({ pressed }) => [
        s.round,
        active && { backgroundColor: colors.primaryLight, borderColor: colors.primaryLight },
        pressed && { transform: [{ scale: 0.92 }], backgroundColor: colors.surface },
      ]}
    >
      {children ?? (icon ? <Ionicons name={icon} size={20} color={active ? colors.primary : colors.text} /> : null)}
    </Pressable>
  );
}

/**
 * Folha que sobe de baixo, com cabeçalho próprio (ícone do tipo, título, ações e fechar).
 * Extras opcionais para o cadastro em etapas: ícone que "pula" ao abrir, transição entre
 * etapas e um "tremidinho" quando algo precisa ser corrigido.
 */
export function Sheet({
  anim,
  kind,
  title,
  titleNote,
  subtitle,
  onClose,
  onBack,
  closeButton = true,
  swipeToClose = true,
  headerRight,
  footer,
  overlay,
  scrollRef,
  scrollEnabled = true,
  icon,
  animateIcon,
  iconTwinkle,
  step = 0,
  direction = 1,
  shakeSignal = 0,
  children,
}: {
  anim: Animated.Value;
  /** Tipo da receita: ícone do cabeçalho e cor das bolhas. Sem tipo, sem ícone. */
  kind?: RecipeKind;
  title: string;
  /** Complemento ao lado do título, menor e mais claro (ex.: "(opcional)"). */
  titleNote?: string;
  /** Linha menor logo embaixo do título, ao lado do ícone (ex.: autoria e data). */
  subtitle?: ReactNode;
  onClose: () => void;
  /** Mostra a seta de voltar no lugar do ícone do tipo. */
  onBack?: () => void;
  /** Mostra o botão de fechar (X) no cabeçalho. */
  closeButton?: boolean;
  /** Arrastar o topo da folha (alça e cabeçalho) para baixo fecha. */
  swipeToClose?: boolean;
  /** Ações à direita, antes do fechar. */
  headerRight?: ReactNode;
  footer?: ReactNode;
  /** Camada por cima de tudo (ex.: comemoração ao salvar). */
  overlay?: ReactNode;
  scrollRef?: Ref<ScrollViewInstance>;
  /** Desligue para travar a rolagem (ex.: enquanto arrasta um item para reordenar). */
  scrollEnabled?: boolean;
  /** Ícone do cabeçalho no lugar do ícone do tipo (ex.: sparkles no "Criar com IA"), na cor do tipo. */
  icon?: ComponentProps<typeof Ionicons>['name'];
  /** Ícone do cabeçalho "pula" e balança ao abrir. */
  animateIcon?: boolean;
  /** Ícone do cabeçalho dá uma piscadinha de tempos em tempos (parado com "Reduzir movimento"). */
  iconTwinkle?: boolean;
  /** Muda a cada etapa: dispara a transição do conteúdo. */
  step?: number;
  /** 1 = avançando (entra pela direita), -1 = voltando. */
  direction?: 1 | -1;
  /** Incrementar para sacudir o conteúdo (erro de validação). */
  shakeSignal?: number;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const k = kind ? KIND[kind] : null;
  const [stepAnim] = useState(() => new Animated.Value(1));
  const [shake] = useState(() => new Animated.Value(0));
  // Valores guardados: ao voltar para a etapa 1 o ícone remonta, mas não anima de novo.
  const [iconPop] = useState(() => new Animated.Value(animateIcon ? 0 : 1));
  const [iconWiggle] = useState(() => new Animated.Value(0));
  const [twinkle] = useState(() => new Animated.Value(0));
  const reducedMotion = useReducedMotion();
  const showIcon = !onBack && (!!icon || !!kind);
  const [scrollY] = useState(() => new Animated.Value(0));
  const contentRef = useRef<ViewInstance>(null);
  const [contentHeight, setContentHeight] = useState(0);
  // A rolagem também fica aqui (para o reveal); quem passa scrollRef recebe a mesma.
  const scrollView = useRef<ScrollViewInstance>(null);
  useImperativeHandle(scrollRef, () => scrollView.current as ScrollViewInstance);
  /** Altura da área visível da rolagem. */
  const viewportHeight = useRef(0);
  const reveal = useCallback(
    (target: ViewInstance) => {
      const content = contentRef.current;
      if (!content) return;
      // Onde a rolagem está agora (scrollY anda no nativo: pede o valor de lá).
      scrollY.stopAnimation((offset) =>
        target.measureLayout(
          content,
          (_x, y, _w, h) => {
            const visible = viewportHeight.current;
            const margin = spacing.md;
            let next = offset;
            // Passou do fim da área visível: sobe só o necessário...
            if (y + h + margin > offset + visible) next = y + h + margin - visible;
            // ...sem esconder o começo (acima da área ou maior que ela: mostra o começo).
            if (y - margin < next) next = Math.max(0, y - margin);
            if (next !== offset) scrollView.current?.scrollTo({ y: next, animated: true });
          },
          () => undefined,
        ),
      );
    },
    [scrollY],
  );
  const scroll = useMemo(() => ({ scrollY, contentRef, contentHeight, reveal }), [scrollY, contentHeight, reveal]);
  const onScroll = useMemo(() => Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver }), [scrollY]);

  // Piscadinha: cresce e gira um pouco, volta com um balanço, espera e repete.
  useEffect(() => {
    if (!iconTwinkle || !showIcon || reducedMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(2800),
        Animated.timing(twinkle, { toValue: 1, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver }),
        Animated.spring(twinkle, { toValue: 0, friction: 4, tension: 120, useNativeDriver }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
      twinkle.setValue(0);
    };
  }, [iconTwinkle, showIcon, reducedMotion, twinkle]);

  useEffect(() => {
    if (!animateIcon) return;
    Animated.sequence([
      Animated.spring(iconPop, { toValue: 1, friction: 5, tension: 110, delay: 220, useNativeDriver }),
      Animated.sequence([1, -1, 0.5, 0].map((v) => Animated.timing(iconWiggle, { toValue: v, duration: 90, useNativeDriver }))),
    ]).start();
    // Só ao abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A folha pode trocar no meio da subida (ex.: "carregando" → receita pública carregada).
  // A nova não acompanha a animação que já estava rodando e congela onde estava (baixa demais,
  // cortando o rodapé, ou alta demais no quique final). Retoma a subida a partir dali.
  useEffect(() => {
    anim.stopAnimation((v) => {
      if (v > 0 && v !== 1) Animated.spring(anim, { toValue: 1, useNativeDriver, friction: 10, tension: 70 }).start();
    });
  }, [anim]);

  useEffect(() => {
    if (!step) return;
    stepAnim.setValue(0);
    Animated.spring(stepAnim, { toValue: 1, useNativeDriver, friction: 9, tension: 80 }).start();
  }, [step, stepAnim]);

  useEffect(() => {
    if (!shakeSignal) return;
    shake.setValue(0);
    Animated.sequence(
      [1, -1, 0.7, -0.7, 0.3, 0].map((v) => Animated.timing(shake, { toValue: v, duration: 55, easing: Easing.linear, useNativeDriver })),
    ).start();
  }, [shakeSignal, shake]);

  const sheetHeight = height - insets.top - spacing.xl;
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [sheetHeight, 0] });

  // Arrastar para fechar: move a própria animação de entrada (anim), assim o fundo escurecido
  // acompanha o dedo e, ao soltar, o fechamento continua de onde a folha parou.
  // (Durante o arrasto não há re-render, então recriar a cada render não interrompe o gesto.)
  const pan = useMemo(() => {
    const settle = () => Animated.spring(anim, { toValue: 1, useNativeDriver, friction: 10, tension: 70 }).start();
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => swipeToClose && g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderGrant: () => anim.stopAnimation(),
      onPanResponderMove: (_, g) => anim.setValue(1 - Math.max(0, g.dy) / sheetHeight),
      onPanResponderRelease: (_, g) => {
        // onClose precisa animar a folha até o fim (sheet.close/dismiss) ou de volta (sheet.settle,
        // ex.: ao pedir confirmação); senão, desligue swipeToClose.
        if (g.dy > Math.min(140, sheetHeight * 0.25) || g.vy > 1.2) onClose();
        else settle();
      },
      onPanResponderTerminate: settle,
    });
  }, [anim, onClose, swipeToClose, sheetHeight]);
  const stepStyle = {
    opacity: stepAnim,
    transform: [
      { translateX: stepAnim.interpolate({ inputRange: [0, 1], outputRange: [direction * 32, 0] }) },
      { translateX: shake.interpolate({ inputRange: [-1, 1], outputRange: [-10, 10] }) },
    ],
  };
  const titleStyle = {
    opacity: stepAnim,
    transform: [{ translateY: stepAnim.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }],
  };
  const blobLight = k?.background ?? colors.surface;
  const blobDark = k?.color ?? colors.muted;

  return (
    <View style={s.root}>
      <Animated.View style={[StyleSheet.absoluteFill, s.backdrop, { opacity: anim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Fechar" />
      </Animated.View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.kav} pointerEvents="box-none">
        {/* Gesto de "voltar" do leitor de tela fecha (útil quando não há o X). */}
        <Animated.View
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
          style={[s.sheet, { height: sheetHeight, transform: [{ translateY }] }]}
        >
          {/* Bolhas decorativas na cor do tipo */}
          <View pointerEvents="none" style={[s.blob, { backgroundColor: blobLight, width: 180, height: 180, top: -90, right: -50 }]} />
          <View pointerEvents="none" style={[s.blob, { backgroundColor: blobLight, width: 70, height: 70, top: 28, right: 110, opacity: 0.6 }]} />
          <View pointerEvents="none" style={[s.blob, { backgroundColor: blobDark, width: 10, height: 10, top: 22, right: 86, opacity: 0.35 }]} />

          {/* Área de arrasto: alça + cabeçalho (os botões continuam recebendo toques). */}
          <View {...pan.panHandlers}>
          <View style={s.handleArea}>
            <View style={s.handle} />
          </View>
          <View style={s.header}>
            {onBack ? (
              <SheetButton icon="arrow-back" label="Voltar" onPress={onBack} />
            ) : showIcon ? (
              <Animated.View
                style={{
                  transform: [
                    { scale: iconPop },
                    { scale: twinkle.interpolate({ inputRange: [0, 1], outputRange: [1, 1.15] }) },
                    { rotate: iconWiggle.interpolate({ inputRange: [-1, 1], outputRange: ['-12deg', '12deg'] }) },
                    { rotate: twinkle.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-14deg'] }) },
                  ],
                }}
              >
                {icon ? (
                  <View style={[s.headerIcon, { backgroundColor: k?.background ?? colors.primaryLight }]}>
                    <Ionicons name={icon} size={20} color={k?.color ?? colors.primary} />
                  </View>
                ) : kind ? (
                  <KindIcon kind={kind} size={40} />
                ) : null}
              </Animated.View>
            ) : null}
            <Animated.View style={[{ flex: 1 }, titleStyle]}>
              <Text style={s.title} numberOfLines={2}>
                {title}
                {titleNote ? <Text style={s.titleNote}> {titleNote}</Text> : null}
              </Text>
              {subtitle ? <View style={s.subtitle}>{subtitle}</View> : null}
            </Animated.View>
            {headerRight}
            {closeButton && <SheetButton icon="close" label="Fechar" onPress={onClose} />}
          </View>
          </View>

          <Animated.ScrollView
            ref={scrollView}
            scrollEnabled={scrollEnabled}
            style={{ flex: 1 }}
            contentContainerStyle={{ flexGrow: 1 }}
            keyboardShouldPersistTaps="handled"
            onLayout={(e) => {
              viewportHeight.current = e.nativeEvent.layout.height;
            }}
            onScroll={onScroll}
            scrollEventThrottle={16}
            onContentSizeChange={(_, h) => setContentHeight(h)}
          >
            <View ref={contentRef} style={{ flexGrow: 1, padding: spacing.lg, paddingBottom: spacing.xl }}>
              <SheetScrollContext.Provider value={scroll}>
                <Animated.View style={[{ flexGrow: 1, gap: spacing.lg }, stepStyle]}>{children}</Animated.View>
              </SheetScrollContext.Provider>
            </View>
          </Animated.ScrollView>

          {footer ? <View style={[s.footer, { paddingBottom: insets.bottom + spacing.md }]}>{footer}</View> : null}
          {overlay}
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  kav: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { backgroundColor: 'rgba(61,52,46,0.5)' },
  sheet: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    backgroundColor: colors.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
    shadowColor: '#3D342E',
    shadowOpacity: 0.25,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -6 },
    elevation: 24,
  },
  blob: { position: 'absolute', borderRadius: radius.pill },
  handleArea: { alignItems: 'center', paddingTop: spacing.sm },
  handle: { width: 40, height: 5, borderRadius: radius.pill, backgroundColor: colors.border },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  title: { fontFamily: fonts.serifSemiBold, fontSize: 21, color: colors.text, marginLeft: spacing.xs },
  titleNote: { fontFamily: fonts.serif, fontSize: 15, color: colors.muted },
  subtitle: { marginLeft: spacing.xs, marginTop: 2 },
  headerIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  round: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  footer: {
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
});
