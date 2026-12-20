import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Animated, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing } from './theme';
import { IconButton } from './ui';

type IconName = ComponentProps<typeof Ionicons>['name'];

const useNativeDriver = Platform.OS !== 'web';

/**
 * Só o iPhone avisa quando um modal terminou de sair (`onDismiss`); nos outros, ele sai na hora.
 * Para abrir outro modal depois de fechar um diálogo, espere esse aviso no iPhone: lá um modal não
 * abre enquanto outro ainda está saindo.
 */
export const waitsForDismiss = Platform.OS === 'ios';

/**
 * Diálogo no centro da tela, por cima de um fundo escurecido: ícone, título, mensagem, conteúdo
 * opcional (ex.: campos) e os botões em `actions`. Entra com uma mola a cada abertura. Tocar fora ou
 * o voltar do Android chamam `onCancel`; `onDismiss` roda quando terminou de sair (só no iPhone).
 * `closeButton`: "x" no canto superior direito, que também chama `onCancel` (para quando não há
 * um botão de cancelar).
 */
export function Dialog({
  visible,
  icon,
  destructive,
  title,
  message,
  cancelLabel = 'Cancelar',
  closeButton,
  onCancel,
  onDismiss,
  children,
  actions,
}: {
  visible: boolean;
  icon: IconName;
  /** Ação perigosa: ícone em vermelho. */
  destructive?: boolean;
  title: string;
  message?: string;
  /** Rótulo do toque fora (e do "x"), para o leitor de tela. */
  cancelLabel?: string;
  closeButton?: boolean;
  onCancel: () => void;
  onDismiss?: () => void;
  children?: ReactNode;
  actions: ReactNode;
}) {
  const [anim] = useState(() => new Animated.Value(0));
  const fg = destructive ? colors.danger : colors.primary;
  const bg = destructive ? colors.dangerLight : colors.primaryLight;

  useEffect(() => {
    if (!visible) return;
    anim.setValue(0);
    Animated.spring(anim, { toValue: 1, useNativeDriver, friction: 8, tension: 90 }).start();
  }, [anim, visible]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} onDismiss={onDismiss} statusBarTranslucent>
      {/* Com campos, o teclado empurra o cartão para cima (no Android o próprio modal já se ajusta). */}
      <KeyboardAvoidingView style={s.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessibilityLabel={cancelLabel} />
        <Animated.View
          accessibilityViewIsModal
          accessibilityRole="alert"
          style={[s.card, { opacity: anim, transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] }]}
        >
          {closeButton && (
            <View style={s.close}>
              <IconButton name="close" label={cancelLabel} color={colors.text} onPress={onCancel} />
            </View>
          )}
          <View style={[s.icon, { backgroundColor: bg }]}>
            <Ionicons name={icon} size={26} color={fg} />
          </View>
          <Text style={s.title}>{title}</Text>
          {message ? <Text style={s.message}>{message}</Text> : null}
          {children ? <View style={s.content}>{children}</View> : null}
          <View style={s.actions}>{actions}</View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Estilo de cada botão em `actions` (dividem a largura). */
export const dialogActionStyle = { flex: 1 } as const;

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(61,52,46,0.45)', alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
    shadowColor: '#3D342E',
    shadowOpacity: 0.2,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  close: { position: 'absolute', top: spacing.lg, right: spacing.lg, zIndex: 1 },
  icon: { width: 52, height: 52, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  title: { fontFamily: fonts.serifSemiBold, fontSize: 20, color: colors.text, textAlign: 'center' },
  message: { fontSize: 15, lineHeight: 21, color: colors.muted, textAlign: 'center' },
  content: { alignSelf: 'stretch', marginTop: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm, alignSelf: 'stretch', marginTop: spacing.md },
});
