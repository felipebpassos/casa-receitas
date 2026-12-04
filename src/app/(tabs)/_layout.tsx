import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Tabs, usePathname } from 'expo-router';
import { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MoreDrawer } from '@/components/MoreDrawer';
import { PantryIcon } from '@/components/PantryIcon';
import { colors } from '@/components/theme';
import { useAuth } from '@/context/AuthProvider';

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { userId } = useAuth();
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  // Com conta, o perfil sai da barra e abre pelo menu "Mais", que fica marcado nele.
  const onMoreScreen = !!userId && pathname === '/perfil';

  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
          tabBarLabelStyle: { fontWeight: '600' },
          // Sem cabeçalho, o conteúdo começa abaixo da barra de status.
          sceneStyle: { backgroundColor: colors.background, paddingTop: insets.top },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Receitas',
            tabBarIcon: ({ color, size }) => <Ionicons name="book-outline" size={size} color={color as string} />,
          }}
        />
        <Tabs.Screen
          name="explorar"
          options={{
            title: 'Explorar',
            tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'search' : 'search-outline'} size={size} color={color as string} />,
          }}
        />
        <Tabs.Screen
          name="despensa"
          options={{
            title: 'Despensa',
            tabBarIcon: ({ color, size }) => <PantryIcon size={size} color={color as string} />,
          }}
        />
        <Tabs.Screen
          name="semana"
          options={{
            title: 'Semana',
            tabBarIcon: ({ color, size }) => <Ionicons name="calendar-outline" size={size} color={color as string} />,
          }}
        />
        {/* Só com conta. Não é uma tela: o toque abre o menu lateral. */}
        <Tabs.Screen
          name="mais"
          options={{
            href: userId ? undefined : null,
            title: 'Mais',
            tabBarAccessibilityLabel: 'Mais opções',
            tabBarInactiveTintColor: onMoreScreen ? colors.primary : colors.muted,
            // Barras do Material: traço mais grosso que o do Ionicons, para não parecer mais leve que os outros ícones.
            tabBarIcon: ({ color, size }) => <MaterialIcons name="menu" size={size + 4} color={color as string} />,
          }}
          listeners={{
            tabPress: (e) => {
              e.preventDefault();
              setMoreOpen(true);
            },
          }}
        />
        {/* Sem conta, é a aba "Entrar" (login). Com conta, é o perfil: sai da barra e abre pelo menu "Mais".
            Também é o destino do login com Google na web. */}
        <Tabs.Screen
          name="perfil"
          options={{
            // Com conta, só o botão some da barra. Não usar `href: null`: a aba ficaria "hidden" e o
            // expo-router redireciona para Receitas quem tenta abri-la.
            tabBarItemStyle: userId ? { display: 'none' } : undefined,
            title: userId ? 'Perfil' : 'Entrar',
            // Com conta, a capa laranja do perfil ocupa a área da barra de status.
            sceneStyle: { backgroundColor: colors.background, paddingTop: userId ? 0 : insets.top },
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? 'person-circle' : 'person-circle-outline'} size={size} color={color as string} />
            ),
          }}
        />
      </Tabs>
      <MoreDrawer visible={moreOpen} onClose={() => setMoreOpen(false)} />
    </>
  );
}
