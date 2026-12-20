import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Animated, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useData } from '@/context/DataProvider';
import { getAiQuota, quotaText, type AiQuota } from '@/lib/aiImport';
import type { RecipeKind } from '@/lib/types';
import type { Goal } from './AiWizard';
import { KIND, KindIcon } from './RecipeKind';
import { colors, fonts, radius, spacing } from './theme';
import { Button } from './ui';

const useNativeDriver = Platform.OS !== 'web';

/**
 * O que foi escolhido no "+":
 * - manual: o tipo (Receita ou Preparo) é escolhido aqui.
 * - ai: receita específica ou ideias; a IA decide se é receita ou preparo (dá para trocar no resumo).
 * - social: importar de rede social (a IA também decide o tipo).
 */
export type NewRecipeChoice = { method: 'manual'; kind: RecipeKind } | { method: 'ai'; goal: Goal } | { method: 'social' };

type Step = 'method' | 'ai' | 'manual';

/**
 * "+" do caderno, em etapas no mesmo card:
 * 1. Como criar: com IA, importando das redes ou manualmente.
 * 2. Com IA: receita específica ou ideias. Manualmente: Receita ou Preparo. Importar já segue direto.
 */
export function NewRecipeDialog({
  visible,
  onClose,
  onSelect,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (choice: NewRecipeChoice) => void;
}) {
  if (!visible) return null;
  return <DialogCard onClose={onClose} onSelect={onSelect} />;
}

/** Cor da marca (a mesma da Receita) nas opções que ainda não têm tipo. */
const BRAND = { color: KIND.RECIPE.color, background: KIND.RECIPE.background };

function DialogCard({ onClose, onSelect }: { onClose: () => void; onSelect: (choice: NewRecipeChoice) => void }) {
  const { isGuest } = useData();
  const [anim] = useState(() => new Animated.Value(0));
  const [stepAnim] = useState(() => new Animated.Value(1));
  const [step, setStep] = useState<Step>('method');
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

  const goTo = (next: Step) => {
    stepAnim.setValue(0);
    setStep(next);
    Animated.timing(stepAnim, { toValue: 1, duration: 200, useNativeDriver }).start();
  };

  const loginNote = 'Entre na sua conta para usar.';
  const aiNote = isGuest ? loginNote : quota ? quotaText(quota) : null;
  const back = step === 'method' ? onClose : () => goTo('method');
  // Sem conta, IA e importação levam direto para entrar (a tela que abre cuida disso).
  const chooseAi = () => (isGuest ? onSelect({ method: 'ai', goal: 'dish' }) : goTo('ai'));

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
              transform: [{ translateX: stepAnim.interpolate({ inputRange: [0, 1], outputRange: [step === 'method' ? -24 : 24, 0] }) }],
            }}
          >
            {step === 'method' && (
              <>
                {/* Sem título: as próprias opções já dizem o que fazer. */}
                <Option
                  icon={<MethodIcon name="sparkles" {...BRAND} />}
                  title="Criar com IA"
                  text="Peça uma receita específica ou ideias, e a IA monta para você revisar."
                  extra={aiNote}
                  {...BRAND}
                  onPress={chooseAi}
                />
                <Option
                  icon={<MethodIcon name="create-outline" {...BRAND} />}
                  title="Criar manualmente"
                  text="Preencha você mesmo os ingredientes e o modo de preparo."
                  {...BRAND}
                  onPress={() => goTo('manual')}
                />
                <Option
                  icon={<MethodIcon name="share-social" {...BRAND} />}
                  title="Importar das redes"
                  text="Compartilhe uma receita do YouTube, TikTok ou Instagram."
                  extra={isGuest ? loginNote : 'Usa a cota da IA.'}
                  {...BRAND}
                  onPress={() => onSelect({ method: 'social' })}
                />
                <Button title="Cancelar" variant="ghost" onPress={onClose} />
              </>
            )}
            {step === 'ai' && (
              <>
                <Option
                  icon={<MethodIcon name={KIND.RECIPE.icon} {...BRAND} />}
                  title="Quero uma receita específica"
                  text="Você diz qual, e a IA cria pra você."
                  {...BRAND}
                  onPress={() => onSelect({ method: 'ai', goal: 'dish' })}
                />
                <Option
                  icon={<MethodIcon name="bulb-outline" {...BRAND} />}
                  title="Quero ideias"
                  text="À procura de inspiração? A IA sugere 3 opções."
                  {...BRAND}
                  onPress={() => onSelect({ method: 'ai', goal: 'suggest' })}
                />
                {!!aiNote && <Text style={[s.note, { color: BRAND.color }]}>{aiNote}</Text>}
                <Button title="Voltar" icon="arrow-back" variant="ghost" onPress={() => goTo('method')} />
              </>
            )}
            {step === 'manual' && (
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
                    onPress={() => onSelect({ method: 'manual', kind: k })}
                  />
                ))}
                <Button title="Voltar" icon="arrow-back" variant="ghost" onPress={() => goTo('method')} />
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
  note: { fontSize: 13, fontWeight: '600', textAlign: 'center' },
});
