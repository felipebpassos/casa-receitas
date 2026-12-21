import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';
import { haptic } from '@/lib/haptics';
import { EmptyNotebookArt } from './EmptyNotebookArt';
import { EmptyPantryArt } from './EmptyPantryArt';
import { AiArt, WeekArt } from './OnboardingArt';
import { colors, fonts, radius, spacing } from './theme';
import { Button } from './ui';

const useNativeDriver = Platform.OS !== 'web';

type Slide = { key: string; art: (width: number) => ReactNode; title: string; text: string };

/** O que dá para fazer no app, uma ideia por tela. */
const SLIDES: Slide[] = [
  {
    key: 'notebook',
    art: (w) => <EmptyNotebookArt width={w} />,
    title: 'Seu caderno de receitas',
    text: 'Suas receitas favoritas num só lugar, sempre à mão na hora de cozinhar.',
  },
  {
    key: 'ai',
    art: (w) => <AiArt width={w} />,
    title: 'Crie com a IA',
    text: 'Peça uma receita, receba ideias ou importe do YouTube, TikTok e Instagram.',
  },
  {
    key: 'week',
    art: (w) => <WeekArt width={w} />,
    title: 'Planeje a semana',
    text: 'Coloque as receitas nos dias e gere a lista de compras com tudo o que vai precisar.',
  },
  {
    key: 'pantry',
    art: (w) => <EmptyPantryArt width={w} />,
    title: 'Use o que tem em casa',
    text: 'Marque o que tem na despensa: a lista de compras já desconta, e a IA sugere receitas com o que você tem.',
  },
];

/**
 * Onboarding de quem acabou de instalar: cartão por cima da tela (não ocupa tudo), uma ideia por
 * página, para deslizar ou ir pelos botões. Voltar e "Pular" no alto; bolinhas e "Próximo" / "Começar" embaixo.
 * Pular, terminar ou tocar fora chamam `onDone`; o voltar do Android volta uma página (na primeira, fecha).
 */
export function Onboarding({ visible, onDone }: { visible: boolean; onDone: () => void }) {
  if (!visible) return null;
  return <Card onDone={onDone} />;
}

function Card({ onDone }: { onDone: () => void }) {
  const [anim] = useState(() => new Animated.Value(0));
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [index, setIndex] = useState(0);
  // Largura de uma página: a do cartão (medida ao abrir).
  const [pageWidth, setPageWidth] = useState(0);
  const first = index === 0;
  const last = index === SLIDES.length - 1;

  useEffect(() => {
    Animated.spring(anim, { toValue: 1, useNativeDriver, friction: 8, tension: 80 }).start();
  }, [anim]);

  const goTo = (page: number) => scrollRef.current?.scrollTo({ x: page * pageWidth, animated: true });

  // Acompanha a página enquanto desliza (também na web, onde não há fim de "momentum").
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!pageWidth) return;
    const page = Math.round(e.nativeEvent.contentOffset.x / pageWidth);
    if (page !== index && page >= 0 && page < SLIDES.length) {
      setIndex(page);
      haptic.tap();
    }
  };

  const next = () => {
    if (!last) return goTo(index + 1);
    haptic.success();
    onDone();
  };
  const back = () => (first ? onDone() : goTo(index - 1));

  return (
    <Modal visible transparent animationType="fade" onRequestClose={back} statusBarTranslucent>
      <View style={s.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onDone} accessibilityLabel="Fechar" />
        <Animated.View
          accessibilityViewIsModal
          onLayout={(e) => setPageWidth(e.nativeEvent.layout.width)}
          style={[s.card, { opacity: anim, transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] }]}
        >
          {/* Voltar (a partir da segunda página) e "Pular" (até a penúltima) */}
          <View style={s.top}>
            {!first ? (
              <Pressable
                onPress={back}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Voltar"
                style={({ pressed }) => [s.backButton, pressed && { backgroundColor: colors.primaryLight }]}
              >
                <Ionicons name="arrow-back" size={20} color={colors.text} />
              </Pressable>
            ) : (
              <View />
            )}
            {!last && (
              <Pressable onPress={onDone} hitSlop={12} accessibilityRole="button" style={({ pressed }) => pressed && { opacity: 0.5 }}>
                <Text style={s.skip}>Pular</Text>
              </Pressable>
            )}
          </View>

          <ScrollView
            ref={scrollRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={onScroll}
            scrollEventThrottle={32}
          >
            {pageWidth > 0 &&
              SLIDES.map((slide) => (
                <View key={slide.key} style={[s.page, { width: pageWidth }]}>
                  <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                    {slide.art(Math.min(220, pageWidth - spacing.xl * 2))}
                  </View>
                  <Text style={s.title} accessibilityRole="header">
                    {slide.title}
                  </Text>
                  <Text style={s.text}>{slide.text}</Text>
                </View>
              ))}
          </ScrollView>

          <View style={s.bottom}>
            {/* Bolinhas: a da página atual é mais comprida */}
            <View style={s.dots} accessibilityLabel={`Página ${index + 1} de ${SLIDES.length}`} accessible>
              {SLIDES.map((slide, i) => (
                <View key={slide.key} style={[s.dot, i === index && s.dotActive]} />
              ))}
            </View>
            <Button title={last ? 'Começar' : 'Próximo'} icon={last ? 'checkmark' : 'arrow-forward'} onPress={next} />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(61,52,46,0.45)', alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    paddingTop: spacing.md,
    shadowColor: '#3D342E',
    shadowOpacity: 0.2,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
    overflow: 'hidden',
  },
  top: { height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md },
  backButton: { width: 36, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  skip: { fontSize: 15, fontWeight: '600', color: colors.muted, paddingHorizontal: spacing.sm },
  // Altura mínima igual em todas as páginas: o cartão não pula de tamanho ao trocar.
  page: { alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xl, minHeight: 330 },
  title: { fontFamily: fonts.serifSemiBold, fontSize: 22, color: colors.text, textAlign: 'center', marginTop: spacing.sm },
  text: { fontSize: 15, lineHeight: 22, color: colors.muted, textAlign: 'center' },
  bottom: { gap: spacing.lg, padding: spacing.lg, paddingTop: spacing.md },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: radius.pill, backgroundColor: colors.border },
  dotActive: { width: 22, backgroundColor: colors.primary },
});
