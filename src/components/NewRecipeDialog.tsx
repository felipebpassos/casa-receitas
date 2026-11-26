import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Animated, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useData } from '@/context/DataProvider';
import { getAiQuota, quotaText, type AiQuota } from '@/lib/aiImport';
import type { RecipeKind } from '@/lib/types';
import { KIND, KindIcon } from './RecipeKind';
import { colors, fonts, radius, spacing } from './theme';
import { Button } from './ui';

const useNativeDriver = Platform.OS !== 'web';

/** Como criar: com IA (ideia/texto), importando de rede social ou preenchendo à mão. */
export type CreateMethod = 'ai' | 'social' | 'manual';

/**
 * "+" do caderno, em duas etapas no mesmo card:
 * 1. O que criar (Receita ou Preparo).
 * 2. Como criar (IA, rede social ou manual).
 */
export function NewRecipeDialog({
  visible,
  onClose,
  onSelect,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (kind: RecipeKind, method: CreateMethod) => void;
}) {
  if (!visible) return null;
  return <DialogCard onClose={onClose} onSelect={onSelect} />;
}

function DialogCard({ onClose, onSelect }: { onClose: () => void; onSelect: (kind: RecipeKind, method: CreateMethod) => void }) {
  const { isGuest } = useData();
  const [anim] = useState(() => new Animated.Value(0));
  const [stepAnim] = useState(() => new Animated.Value(1));
  const [kind, setKind] = useState<RecipeKind | null>(null);
  const [quota, setQuota] = useState<AiQuota | null>(null);

  useEffect(() => {
    Animated.spring(anim, { toValue: 1, useNativeDriver, friction: 8, tension: 90 }).start();
  }, [anim]);

  // Uso da IA no mês, para mostrar na opção "Com IA".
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

  const goTo = (next: RecipeKind | null) => {
    stepAnim.setValue(0);
    setKind(next);
    Animated.timing(stepAnim, { toValue: 1, duration: 200, useNativeDriver }).start();
  };

  const aiNote = isGuest ? 'Entre na sua conta para usar.' : quota ? quotaText(quota) : null;
  const back = kind ? () => goTo(null) : onClose;
  // Cores e textos seguem o que foi escolhido na etapa 1.
  const k = kind ? KIND[kind] : KIND.RECIPE;
  const theOne = k.the;
  const one = k.one;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={back} statusBarTranslucent>
      <View style={s.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Fechar" />
        <Animated.View
          accessibilityViewIsModal
          style={[s.card, { opacity: anim, transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] }]}
        >
          <Animated.View
            style={{
              gap: spacing.md,
              opacity: stepAnim,
              transform: [{ translateX: stepAnim.interpolate({ inputRange: [0, 1], outputRange: [kind ? 24 : -24, 0] }) }],
            }}
          >
            {!kind ? (
              <>
                <Text style={s.title}>O que deseja criar?</Text>
                {(['RECIPE', 'PREP'] as const).map((k) => (
                  <Option
                    key={k}
                    icon={<KindIcon kind={k} size={44} />}
                    title={KIND[k].label}
                    text={KIND[k].description}
                    extra={KIND[k].examples}
                    color={KIND[k].color}
                    background={KIND[k].background}
                    onPress={() => goTo(k)}
                  />
                ))}
                <Button title="Cancelar" variant="ghost" onPress={onClose} />
              </>
            ) : (
              <>
                <View style={{ alignItems: 'center', gap: spacing.xs }}>
                  <Text style={s.title}>Como quer criar {theOne}?</Text>
                </View>
                <Option
                  icon={<MethodIcon name="sparkles" color={k.color} background={k.background} />}
                  title="Com IA"
                  text={`Descreva uma ideia ou cole um texto, e a IA monta ${theOne} para você revisar.`}
                  extra={aiNote}
                  color={k.color}
                  background={k.background}
                  onPress={() => onSelect(kind, 'ai')}
                />
                <Option
                  icon={<MethodIcon name="share-social" color={k.color} background={k.background} />}
                  title="Importar de rede social"
                  text={`Compartilhe ${one} do YouTube, TikTok ou Instagram.`}
                  extra={isGuest ? 'Entre na sua conta para usar.' : 'Usa a cota da IA.'}
                  color={k.color}
                  background={k.background}
                  onPress={() => onSelect(kind, 'social')}
                />
                <Option
                  icon={<MethodIcon name="create-outline" color={k.color} background={k.background} />}
                  title="Manual"
                  text={`Preencha você mesmo os ingredientes e o modo de preparo d${k.the}.`}
                  color={k.color}
                  background={k.background}
                  onPress={() => onSelect(kind, 'manual')}
                />
                <Button title="Voltar" icon="arrow-back" variant="ghost" onPress={() => goTo(null)} tint={k.color} />
              </>
            )}
          </Animated.View>
        </Animated.View>
      </View>
    </Modal>
  );
}

function MethodIcon({ name, color, background }: { name: ComponentProps<typeof Ionicons>['name']; color: string; background: string }) {
  return (
    <View style={[s.methodIcon, { backgroundColor: background }]}>
      <Ionicons name={name} size={22} color={color} />
    </View>
  );
}

function Option({
  icon,
  title,
  text,
  extra,
  color,
  background,
  onPress,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  extra?: string | null;
  color: string;
  background: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[title, text, extra].filter(Boolean).join('. ')}
      style={({ pressed }) => [s.option, pressed && { backgroundColor: background, borderColor: color }]}
    >
      {icon}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.optionTitle}>{title}</Text>
        <Text style={s.optionText}>{text}</Text>
        {!!extra && <Text style={[s.optionExamples, { color }]}>{extra}</Text>}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(61,52,46,0.45)', alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    paddingTop: spacing.xl,
    shadowColor: '#3D342E',
    shadowOpacity: 0.2,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
    overflow: 'hidden',
  },
  title: { fontFamily: fonts.serifSemiBold, fontSize: 20, color: colors.text, textAlign: 'center', marginBottom: spacing.xs },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  methodIcon: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  optionTitle: { fontFamily: fonts.serifSemiBold, fontSize: 17, color: colors.text },
  optionText: { fontSize: 13, lineHeight: 18, color: colors.muted },
  optionExamples: { fontSize: 13, fontWeight: '600', marginTop: 2 },
});
