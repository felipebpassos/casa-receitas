import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { useState } from 'react';
import { Image, LayoutAnimation, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing } from '@/components/theme';
import { styles } from '@/components/ui';

/** Dúvidas frequentes: pergunta + resposta curta, no tom do app. */
const FAQ: { question: string; answer: string }[] = [
  {
    question: 'Como criar uma receita?',
    answer:
      'Na aba Receitas, toque no botão + e escolha Receita ou Preparo. Depois escolha "Criar manualmente" para preencher nome, ingredientes e modo de preparo, ou "Criar com IA" para a IA montar tudo a partir do prato que você tem em mente (ou sugerir ideias). Você revisa tudo antes de salvar.',
  },
  {
    question: 'Como importar receita das redes sociais?',
    answer:
      'A importação começa na rede social. No YouTube ou no TikTok, abra o vídeo, toque em Compartilhar e escolha Receitas de Casa: a IA lê a descrição ou a legenda e monta a receita. No Instagram, copie a legenda do post antes, compartilhe com o app e toque em "Colar legenda", porque o Instagram envia só o link.',
  },
  {
    question: 'Como planejar a semana e gerar a lista de compras?',
    answer:
      'Na aba Semana, toque no + ao lado de cada dia para escolher uma receita (ou use "Adicionar à semana" na página da receita). Com os dias preenchidos, toque em "Gerar lista de compras": os ingredientes de todas as receitas da semana são juntados em uma lista só.',
  },
  {
    question: 'Como salvar receitas de outras pessoas?',
    answer:
      'Na aba Explorar, busque receitas publicadas por outras pessoas e toque em "Salvar no caderno". Elas aparecem junto com as suas na aba Receitas.',
  },
];

/** Sobre o app: logo, o que é, dúvidas frequentes e a versão (no rodapé). */
export default function AboutScreen() {
  const [open, setOpen] = useState<number | null>(null);

  const toggle = (i: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpen((current) => (current === i ? null : i));
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={s.content}>
      <Image source={require('../../assets/logo.png')} style={s.logo} resizeMode="contain" accessibilityLabel="Receitas de Casa" />
      <Text style={s.text}>
        Seu caderno de receitas de casa: anote receitas e preparos, planeje a semana, gere a lista de compras e compartilhe o que você
        cozinha.
      </Text>

      <View style={s.faq}>
        <View style={[styles.card, s.faqCard]}>
          {FAQ.map((item, i) => {
            const expanded = open === i;
            return (
              <View key={item.question}>
                {i > 0 && <View style={styles.separator} />}
                <Pressable
                  onPress={() => toggle(i)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  style={({ pressed }) => [s.question, pressed && { backgroundColor: colors.surface }]}
                >
                  <Text style={s.questionText}>{item.question}</Text>
                  <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
                </Pressable>
                {expanded && <Text style={s.answer}>{item.answer}</Text>}
              </View>
            );
          })}
        </View>
      </View>

      {/* Empurra a versão para o rodapé quando o conteúdo é menor que a tela. */}
      <View style={s.spacer} />
      <Text style={styles.muted}>Versão {Constants.expoConfig?.version ?? '—'}</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  content: { flexGrow: 1, alignItems: 'center', gap: spacing.lg, padding: spacing.xl },
  logo: { width: 180, height: 175 },
  title: { fontFamily: fonts.serifSemiBold, fontSize: 20, color: colors.text },
  text: { fontSize: 15, lineHeight: 22, color: colors.text, textAlign: 'center', maxWidth: 420 },
  faq: { alignSelf: 'stretch', maxWidth: 560, width: '100%', marginHorizontal: 'auto', gap: spacing.md, marginTop: spacing.sm },
  faqCard: { padding: 0, overflow: 'hidden', borderRadius: radius.lg },
  question: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  questionText: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.text },
  answer: { fontSize: 14, lineHeight: 21, color: colors.muted, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  spacer: { flex: 1 },
});
