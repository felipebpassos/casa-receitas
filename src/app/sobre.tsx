import Constants from 'expo-constants';
import { Image, ScrollView, StyleSheet, Text } from 'react-native';
import { colors, fonts, spacing } from '@/components/theme';
import { styles } from '@/components/ui';

/** Sobre o app: logo, o que é e a versão. */
export default function AboutScreen() {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={s.content}>
      <Image source={require('../../assets/logo.png')} style={s.logo} resizeMode="contain" accessibilityLabel="Receitas de Casa" />
      <Text style={s.title}>Receitas de Casa</Text>
      <Text style={s.text}>
        Seu caderno de receitas de casa: anote receitas e preparos, planeje a semana, gere a lista de compras e compartilhe o que você
        cozinha.
      </Text>
      <Text style={styles.muted}>Versão {Constants.expoConfig?.version ?? '—'}</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  content: { alignItems: 'center', gap: spacing.lg, padding: spacing.xl },
  logo: { width: 180, height: 175 },
  title: { fontFamily: fonts.serifSemiBold, fontSize: 22, color: colors.text },
  text: { fontSize: 15, lineHeight: 22, color: colors.text, textAlign: 'center', maxWidth: 420 },
});
