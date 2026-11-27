import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router, usePathname } from 'expo-router';
import { useRef, type ComponentProps } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { confirm } from '@/components/ConfirmDialog';
import { initials } from '@/components/ProfileHero';
import { SideDrawer } from '@/components/SideDrawer';
import { colors, fonts, radius, spacing } from '@/components/theme';
import { toast } from '@/components/Toast';
import { IconButton, styles as ui } from '@/components/ui';
import { useAuth } from '@/context/AuthProvider';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Menu da aba "Mais" (só com conta; sem conta, a aba é "Entrar"): nome com "Ver perfil", Sobre e Sair. */
export function MoreDrawer({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { username, session, signOut } = useAuth();
  const pathname = usePathname();
  const user = session?.user;
  const avatarUrl = (user?.user_metadata?.avatar_url ?? user?.user_metadata?.picture) as string | undefined;
  const name = username ?? '';

  // Fecha o menu e então segue para a opção escolhida.
  const go = (action: () => void) => {
    onClose();
    action();
  };
  // Para abrir outro modal (confirmação), espera o menu terminar de sair.
  const afterHidden = useRef<(() => void) | null>(null);
  const goAfterClose = (action: () => void) => {
    afterHidden.current = action;
    onClose();
  };
  const onHidden = () => {
    const action = afterHidden.current;
    afterHidden.current = null;
    action?.();
  };

  const askSignOut = () =>
    confirm({
      title: 'Sair da conta',
      message: 'Seus dados continuam salvos na conta. Neste celular, o app volta a funcionar sem conta.',
      confirmText: 'Sair',
      destructive: true,
      icon: 'log-out-outline',
      onConfirm: async () => {
        await signOut();
        toast.success('Você saiu da conta', 'Neste celular, o app volta a funcionar sem conta.');
        if (pathname === '/perfil') router.navigate('/');
      },
    });

  return (
    <SideDrawer visible={visible} onClose={onClose} onHidden={onHidden}>
      <View style={s.header}>
        {/* Avatar e nome levam ao perfil ("Ver perfil"). */}
        <Pressable
          onPress={() => go(() => router.navigate('/perfil'))}
          accessibilityRole="link"
          accessibilityLabel={`${name}. Ver perfil`}
          style={({ pressed }) => [s.profile, pressed && { opacity: 0.7 }]}
        >
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={s.avatar} accessibilityIgnoresInvertColors />
          ) : (
            <View style={s.avatar}>
              <Text style={s.avatarText}>{initials(name)}</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={s.title} numberOfLines={1}>
              {name}
            </Text>
            <Text style={s.viewProfile}>Ver perfil</Text>
          </View>
        </Pressable>
        <IconButton name="close" label="Fechar menu" color={colors.text} onPress={onClose} />
      </View>

      <View style={s.menu}>
        <MenuRow icon="information-circle-outline" title="Sobre" onPress={() => go(() => router.push('/sobre'))} />
        <MenuRow icon="log-out-outline" title="Sair" danger onPress={() => goAfterClose(askSignOut)} />
      </View>

      <Text style={[ui.muted, s.version]}>Versão {Constants.expoConfig?.version ?? '—'}</Text>
    </SideDrawer>
  );
}

function MenuRow({ icon, title, onPress, danger }: { icon: IconName; title: string; onPress: () => void; danger?: boolean }) {
  const tint = danger ? colors.danger : colors.primary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [s.row, pressed && { backgroundColor: colors.surface }]}
    >
      <View style={[s.rowIcon, { backgroundColor: danger ? colors.dangerLight : colors.primaryLight }]}>
        <Ionicons name={icon} size={20} color={tint} />
      </View>
      <Text style={[s.rowTitle, danger && { color: colors.danger }]}>{title}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  profile: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  viewProfile: { fontSize: 13, fontWeight: '600', color: colors.primary, marginTop: 2 },
  avatar: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: fonts.serifBold, fontSize: 18, color: colors.primary },
  title: { fontFamily: fonts.serifSemiBold, fontSize: 18, color: colors.text },
  menu: { flex: 1, paddingVertical: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
  rowIcon: { width: 36, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 15, fontWeight: '600', color: colors.text },
  version: { textAlign: 'center', paddingVertical: spacing.lg },
});
