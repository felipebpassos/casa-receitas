import Constants from 'expo-constants';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FaqList, type FaqItem } from '@/components/FaqList';
import { ModalScreen } from '@/components/ModalScreen';
import { colors, spacing } from '@/components/theme';
import { styles } from '@/components/ui';

/** Dúvidas principais: as que aparecem direto na tela. */
const MAIN_FAQ: FaqItem[] = [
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
      'Na aba Semana, toque no + ao lado de cada dia para escolher uma receita (ou use "Adicionar à semana" na página da receita). Com os dias preenchidos, toque em "Nova lista de compras" e confira o período (já vem de hoje até domingo): os ingredientes das receitas desses dias são juntados em uma lista só, e o que já está na sua despensa aparece riscado. A lista fica em andamento (o botão "Continuar lista", na aba Semana, abre ela de novo) até você tocar em "Concluir lista".',
  },
  {
    question: 'Como salvar receitas de outras pessoas?',
    answer:
      'Na aba Explorar, busque receitas publicadas por outras pessoas e toque em "Salvar no caderno". Elas aparecem junto com as suas na aba Receitas.',
  },
];

/** Dúvidas que só aparecem em "Ver mais", depois das principais. */
const MORE_FAQ: FaqItem[] = [
  {
    question: 'Para que serve a Despensa?',
    answer:
      'A aba Despensa guarda o que você tem em casa, separado por categoria (Hortifruti, Laticínios, Básico...). Ela se liga à lista de compras: o que está na despensa já aparece riscado na lista, e riscar um item na lista marca ele na despensa para as próximas semanas. Na aba Preparos, marque o que você tem pronto (ex.: um molho no congelador): os ingredientes dele não entram na lista.',
  },
  {
    question: 'Como adicionar ou tirar itens da Despensa?',
    answer:
      'Toque em "Adicionar à despensa": abra uma categoria no + ou digite o nome do item, e toque nele para marcar. Com a despensa vazia, "Começar com o básico" marca de uma vez o que quase toda cozinha tem. Quando algo acabar, toque no item para tirá-lo (dá para desfazer logo em seguida).',
  },
];

/** Sobre o app: logo, o que é, dúvidas frequentes e a versão (no rodapé). */
export default function AboutScreen() {
  const [allOpen, setAllOpen] = useState(false);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={s.content}>
      <Image source={require('../../assets/logo.png')} style={s.logo} resizeMode="contain" accessibilityLabel="Receitas de Casa" />
      <Text style={s.text}>
        Seu caderno de receitas de casa: anote receitas e preparos, planeje a semana, gere a lista de compras e compartilhe o que você 
        cozinha.
      </Text>

      <View style={s.faq}>
        <FaqList items={MAIN_FAQ} />
        <Pressable onPress={() => setAllOpen(true)} accessibilityRole="button" hitSlop={8} style={({ pressed }) => [s.more, pressed && { opacity: 0.6 }]}>
          <Text style={s.moreText}>Ver mais</Text>
        </Pressable>
      </View>

      {/* Empurra a versão para o rodapé quando o conteúdo é menor que a tela. */}
      <View style={s.spacer} />
      <Text style={styles.muted}>Versão {Constants.expoConfig?.version ?? '—'}</Text>

      <ModalScreen visible={allOpen} title="Dúvidas frequentes" onClose={() => setAllOpen(false)}>
        <ScrollView contentContainerStyle={s.allContent}>
          <View style={s.faq}>
            <FaqList items={[...MAIN_FAQ, ...MORE_FAQ]} />
          </View>
        </ScrollView>
      </ModalScreen>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  content: { flexGrow: 1, alignItems: 'center', gap: spacing.lg, padding: spacing.xl },
  logo: { width: 180, height: 175 },
  text: { fontSize: 15, lineHeight: 22, color: colors.text, textAlign: 'center', maxWidth: 420 },
  faq: { alignSelf: 'stretch', maxWidth: 560, width: '100%', marginHorizontal: 'auto', gap: spacing.md, marginTop: spacing.sm },
  more: { alignSelf: 'center', paddingVertical: spacing.xs },
  moreText: { fontSize: 15, fontWeight: '700', color: colors.primary },
  allContent: { padding: spacing.lg, paddingBottom: spacing.xl },
  spacer: { flex: 1 },
});
