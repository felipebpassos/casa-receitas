import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Animated, BackHandler, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import type { RecipeKind } from '@/lib/types';
import { KIND } from './RecipeKind';
import { colors, fonts, radius, spacing } from './theme';

const useNativeDriver = Platform.OS !== 'web';

/** O que a IA está fazendo: montar a receita/preparo, sugerir ideias ou ler um post. */
export type AiLoadingVariant = 'create' | 'ideas' | 'import';

/** Tempo de cada frase na tela. */
const MESSAGE_MS = 2200;

// Frases da cozinha: a primeira abre, as outras se revezam (embaralhadas a cada vez).
const MESSAGES: Record<AiLoadingVariant, Record<RecipeKind, string[]>> = {
  create: {
    RECIPE: [
      'Preparando...',
      'Separando os ingredientes...',
      'Lavando as panelas...',
      'Afiando as facas...',
      'Picando a cebola (sem chorar)...',
      'Medindo tudo direitinho...',
      'Aquecendo o forno...',
      'Acertando o tempero...',
      'Provando o caldo...',
      'No forno...',
      'Dando o ponto...',
      'Caprichando na finalização...',
      'Empratando com carinho...',
    ],
    PREP: [
      'Preparando...',
      'Separando os ingredientes...',
      'Peneirando a farinha...',
      'Picando bem miudinho...',
      'Mexendo sem parar...',
      'Reduzindo em fogo baixo...',
      'Acertando a textura...',
      'Provando o tempero...',
      'Deixando descansar...',
      'Guardando no potinho...',
    ],
  },
  ideas: {
    RECIPE: [
      'Abrindo a geladeira...',
      'Folheando o caderno da vó...',
      'Espiando a despensa...',
      'Pensando no cardápio...',
      'Juntando sabores que combinam...',
      'Lembrando aquele prato de domingo...',
      'Separando as melhores ideias...',
    ],
    PREP: [
      'Abrindo a geladeira...',
      'Folheando o caderno da vó...',
      'Espiando a despensa...',
      'Pensando em molhos e bases...',
      'Juntando sabores que combinam...',
      'Separando as melhores ideias...',
    ],
  },
  import: {
    RECIPE: [
      'Preparando...',
      'Assistindo ao vídeo...',
      'Lendo a legenda...',
      'Anotando os ingredientes...',
      'Conferindo as medidas...',
      'Entendendo o modo de preparo...',
      'Passando a limpo no caderno...',
    ],
    PREP: [
      'Preparando...',
      'Assistindo ao vídeo...',
      'Lendo a legenda...',
      'Anotando os ingredientes...',
      'Conferindo as medidas...',
      'Passando a limpo no caderno...',
    ],
  },
};

/** Linha fixa embaixo da frase: o que está acontecendo, em poucas palavras. Sem tipo: a IA ainda vai decidir. */
const HINT: Record<AiLoadingVariant, (kind: RecipeKind | null) => string> = {
  create: (kind) => (kind ? `Estamos montando ${KIND[kind].the}. Leva alguns segundos.` : 'A IA está montando tudo. Leva alguns segundos.'),
  ideas: () => 'A IA está pensando em ideias. Leva alguns segundos.',
  import: (kind) => (kind ? `A IA está lendo ${KIND[kind].the} do post. Leva alguns segundos.` : 'A IA está lendo o post. Leva alguns segundos.'),
};

function shuffled<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Carregando da IA em tela cheia, opaca (bloqueia toques e o voltar do Android):
 * garfo e faca que giram de tempos em tempos, na cor do tipo, e frases que se revezam.
 * Não é um Modal nativo: ao terminar, a folha fecha e abre o formulário, e um Modal aberto
 * nessa hora atrapalha a navegação no iOS.
 */
/** `kind` null: ainda não se sabe se é receita ou preparo (a IA decide); visual e frases de receita. */
export function AiLoading({ visible, kind, variant }: { visible: boolean; kind: RecipeKind | null; variant: AiLoadingVariant }) {
  const [fade] = useState(() => new Animated.Value(0));
  // Continua montado durante a saída.
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  // Cada abertura recomeça as frases (na primeira, com nova ordem).
  const [session, setSession] = useState(0);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setSession((n) => n + 1);
  }

  useEffect(() => {
    if (!mounted) return;
    Animated.timing(fade, { toValue: visible ? 1 : 0, duration: visible ? 200 : 160, useNativeDriver }).start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
  }, [visible, mounted, fade]);

  // Voltar do Android não fecha a tela no meio da geração.
  useEffect(() => {
    if (!visible || Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [visible]);

  if (!mounted) return null;
  const look: RecipeKind = kind ?? 'RECIPE';
  const k = KIND[look];

  return (
    <Animated.View style={[StyleSheet.absoluteFill, s.screen, { opacity: fade }]} accessibilityViewIsModal>
      {/* Bolhas decorativas na cor do tipo (as mesmas da folha). */}
      <View pointerEvents="none" style={[s.blob, { backgroundColor: k.background, width: 260, height: 260, top: -90, right: -80 }]} />
      <View pointerEvents="none" style={[s.blob, { backgroundColor: k.background, width: 90, height: 90, top: 150, right: 140, opacity: 0.6 }]} />
      <View pointerEvents="none" style={[s.blob, { backgroundColor: k.background, width: 200, height: 200, bottom: -70, left: -70 }]} />
      <View pointerEvents="none" style={[s.blob, { backgroundColor: k.color, width: 12, height: 12, bottom: 170, left: 150, opacity: 0.3 }]} />

      <View style={s.content}>
        <View style={[s.iconCircle, { backgroundColor: k.background }]}>
          <SpinningCutlery color={k.color} />
        </View>
        <RotatingMessage key={`${session}-${variant}-${look}`} messages={MESSAGES[variant][look]} />
        <Text style={s.hint}>{HINT[variant](kind)}</Text>
      </View>
    </Animated.View>
  );
}

/** Garfo e faca: parados um instante, dão um giro completo (com um leve "pulo") e repetem. */
function SpinningCutlery({ color }: { color: string }) {
  const reducedMotion = useReducedMotion();
  const [spin] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reducedMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(700),
        Animated.timing(spin, { toValue: 1, duration: 750, easing: Easing.inOut(Easing.cubic), useNativeDriver }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
      spin.setValue(0);
    };
  }, [reducedMotion, spin]);
  return (
    <Animated.View
      style={{
        transform: [
          { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) },
          { scale: spin.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.15, 1] }) },
        ],
      }}
    >
      <Ionicons name="restaurant" size={60} color={color} />
    </Animated.View>
  );
}

/** Frase que troca de tempos em tempos, entrando de baixo com um fade. */
function RotatingMessage({ messages }: { messages: string[] }) {
  const reducedMotion = useReducedMotion();
  const [order] = useState(() => [messages[0], ...shuffled(messages.slice(1))]);
  const [index, setIndex] = useState(0);
  const [enter] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const timer = setInterval(() => {
      // Depois da última, volta para a segunda (a primeira é só a abertura).
      setIndex((i) => (i + 1 < order.length ? i + 1 : 1));
    }, MESSAGE_MS);
    return () => clearInterval(timer);
  }, [order.length]);

  useEffect(() => {
    if (index === 0) return;
    enter.setValue(0);
    Animated.timing(enter, { toValue: 1, duration: 280, easing: Easing.out(Easing.quad), useNativeDriver }).start();
  }, [index, enter]);

  return (
    <Animated.Text
      style={[
        s.message,
        {
          opacity: enter,
          transform: reducedMotion ? [] : [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
        },
      ]}
      accessibilityLiveRegion="polite"
      numberOfLines={2}
    >
      {order[index]}
    </Animated.Text>
  );
}

const s = StyleSheet.create({
  screen: { backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  blob: { position: 'absolute', borderRadius: radius.pill },
  content: { width: '100%', maxWidth: 360, alignItems: 'center', gap: spacing.xl, paddingHorizontal: spacing.xl },
  iconCircle: { width: 128, height: 128, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  message: { minHeight: 56, fontFamily: fonts.serifSemiBold, fontSize: 22, lineHeight: 28, color: colors.text, textAlign: 'center' },
  hint: { fontSize: 14, color: colors.muted, textAlign: 'center', marginTop: -spacing.md },
});
