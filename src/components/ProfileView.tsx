import { router, useFocusEffect, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { ProfileHero } from '@/components/ProfileHero';
import { RecipeCard } from '@/components/RecipeListItem';
import { colors, fonts, spacing } from '@/components/theme';
import { EmptyState, IconButton, styles as ui } from '@/components/ui';
import { UsernameDialog } from '@/components/UsernameDialog';
import { useAuth } from '@/context/AuthProvider';
import { useData } from '@/context/DataProvider';
import { getFollowStats, type FollowStats } from '@/lib/follows';

/**
 * Perfil da pessoa logada: capa com nome e números e as receitas que ela publicou.
 * `topInset`: a capa vai até o topo da tela (perfil aberto pelo menu "Mais") e deixa esse espaço para a barra de status.
 */
export function ProfileView({ topInset }: { topInset?: number }) {
  const { session, username } = useAuth();
  const { recipes } = useData();
  const [editingUsername, setEditingUsername] = useState(false);
  const user = session?.user;

  const name = username ?? '';
  const avatarUrl = (user?.user_metadata?.avatar_url ?? user?.user_metadata?.picture) as string | undefined;
  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
    : null;

  // Publicações: as próprias receitas públicas (as salvas de outras pessoas não contam).
  const published = useMemo(() => recipes.filter((r) => r.visibility === 'PUBLIC' && !r.originRecipeId), [recipes]);
  const count = published.length;

  // Seguidores/seguindo: recarrega ao voltar para a tela (pode ter seguido alguém).
  const [follows, setFollows] = useState<FollowStats | null>(null);
  const userId = user?.id;
  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let cancelled = false;
      getFollowStats(userId)
        .then((st) => !cancelled && setFollows(st))
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }, [userId]),
  );

  const openFollows = (tab: 'followers' | 'following') => router.push({ pathname: '/follows', params: { tab } });
  const followers = follows?.followers ?? 0;
  const following = follows?.following ?? 0;

  // Com a capa até o topo, a barra de status fica clara sobre o laranja.
  const edgeToEdge = topInset != null;
  const isFocused = useIsFocused();

  return (
    <>
      {edgeToEdge && isFocused && <StatusBar style="light" />}
      <FlatList
        data={published}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ paddingBottom: spacing.xl }}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        ListHeaderComponent={
          <>
            {/* Capa (mesma do perfil público) */}
            <ProfileHero
              name={name}
              avatarUrl={avatarUrl}
              paddingTop={(topInset ?? 0) + spacing.xl}
              nameAccessory={
                username && (
                  <IconButton name="create-outline" label="Editar nome de usuário" size={22} color={colors.onPrimary} onPress={() => setEditingUsername(true)} />
                )
              }
              facts={[
                { value: count, label: count === 1 ? 'publicação' : 'publicações' },
                { value: followers, label: followers === 1 ? 'seguidor' : 'seguidores', onPress: () => openFollows('followers') },
                { value: following, label: 'seguindo', onPress: () => openFollows('following') },
              ]}
            />
            {count > 0 && <Text style={s.sectionTitle}>Receitas publicadas</Text>}
          </>
        }
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: spacing.lg }}>
            <RecipeCard recipe={item} showAuthor={false} />
          </View>
        )}
        ListEmptyComponent={
          <EmptyState
            icon="lock-closed-outline"
            title="Nenhuma receita pública"
            subtitle='Ao cadastrar ou editar, ative "Publicar" para que ela apareça aqui.'
          />
        }
        ListFooterComponent={memberSince ? <Text style={[ui.muted, s.footer]}>Conta criada em {memberSince}</Text> : undefined}
      />

      {editingUsername && username && <UsernameDialog initial={username} onCancel={() => setEditingUsername(false)} />}
    </>
  );
}

const s = StyleSheet.create({
  sectionTitle: {
    fontFamily: fonts.serifSemiBold,
    fontSize: 18,
    color: colors.text,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    marginBottom: spacing.md,
  },
  footer: { textAlign: 'center', marginTop: spacing.xl },
});
