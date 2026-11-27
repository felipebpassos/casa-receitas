import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useData } from '@/context/DataProvider';
import { parseRichText } from '@/lib/richText';
import { formatQuantity } from '@/lib/shopping';
import { PLATFORM_ICON, PLATFORM_LABEL, platformOf } from '@/lib/source';
import type { Recipe } from '@/lib/types';
import { KIND, KindIcon } from './RecipeKind';
import { RichText } from './RichText';
import { colors, fonts, spacing } from './theme';
import { styles } from './ui';

/** Parte da prévia que dá para editar: nome e descrição, ingredientes ou modo de preparo. */
export type PreviewSection = 'details' | 'ingredients' | 'preparation';

/**
 * Prévia (somente leitura) de uma receita antes de cadastrar.
 * Os ingredientes (e preparos) aparecem na ordem da lista, como na tela da receita.
 * Com `onEdit`, cada parte ganha um atalho "Editar".
 */
export function RecipePreview({
  recipe,
  subRecipeName,
  onEdit,
}: {
  recipe: Recipe;
  subRecipeName: (id: string) => string;
  onEdit?: (section: PreviewSection) => void;
}) {
  const data = useData();
  const hasPreparation = parseRichText(recipe.preparation).length > 0;
  const platform = recipe.sourceUrl ? platformOf(recipe.sourcePlatform) : null;

  return (
    <View style={{ gap: spacing.lg }}>
      <View style={[styles.row, { gap: spacing.md }]}>
        <KindIcon kind={recipe.kind} size={40} />
        <View style={{ flex: 1 }}>
          <Text style={local.name}>{recipe.name}</Text>
          <Text style={styles.muted}>{KIND[recipe.kind].label}</Text>
        </View>
        {onEdit && <EditLink label="Editar nome e descrição" onPress={() => onEdit('details')} />}
      </View>
      {recipe.description ? <Text style={styles.body}>{recipe.description}</Text> : null}

      <View style={{ gap: spacing.sm }}>
        <View style={styles.row}>
          <Text style={[styles.subtitle, { flex: 1 }]}>Ingredientes</Text>
          {onEdit && <EditLink label="Editar ingredientes" onPress={() => onEdit('ingredients')} />}
        </View>
        <View style={[styles.card, { padding: 0 }]}>
          {recipe.items.length === 0 && <Text style={[styles.muted, local.line]}>Nenhum ingrediente.</Text>}
          {recipe.items.map((item, idx) => {
            // Entre dois ingredientes, a linha começa recuada; perto de um preparo, vai de ponta a ponta.
            const prev = recipe.items[idx - 1];
            const inset = !!prev && !prev.subRecipeId && !item.subRecipeId;
            return (
              <View key={item.id}>
                {idx > 0 && <View style={[styles.separator, inset && { marginLeft: spacing.md }]} />}
                {item.subRecipeId ? (
                  <View style={[styles.row, local.line, { gap: spacing.md }]}>
                    <KindIcon kind="PREP" size={32} />
                    <Text style={[styles.body, { flex: 1, fontWeight: '600' }]} numberOfLines={1}>
                      {subRecipeName(item.subRecipeId)}
                    </Text>
                    <Text style={local.qty}>{formatQuantity(item.quantity, item.unit)}</Text>
                  </View>
                ) : (
                  <View style={[styles.row, local.line]}>
                    <View style={local.dot} />
                    <Text style={[styles.body, { flex: 1 }]}>{data.ingredientName(item.ingredientId!)}</Text>
                    <Text style={local.qty}>{formatQuantity(item.quantity, item.unit)}</Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </View>

      {(hasPreparation || onEdit) && (
        <View style={{ gap: spacing.sm }}>
          <View style={styles.row}>
            <Text style={[styles.subtitle, { flex: 1 }]}>Modo de preparo</Text>
            {onEdit && (
              <EditLink
                label={hasPreparation ? 'Editar modo de preparo' : 'Adicionar modo de preparo'}
                text={hasPreparation ? 'Editar' : 'Adicionar'}
                onPress={() => onEdit('preparation')}
              />
            )}
          </View>
          <View style={styles.card}>
            {hasPreparation ? <RichText value={recipe.preparation} /> : <Text style={styles.muted}>Sem modo de preparo.</Text>}
          </View>
        </View>
      )}

      {platform && (
        <View style={[styles.row, { gap: spacing.xs }]}>
          <Ionicons name={PLATFORM_ICON[platform]} size={16} color={colors.muted} />
          <Text style={styles.muted}>Receita original: {PLATFORM_LABEL[platform]}</Text>
        </View>
      )}
    </View>
  );
}

/** Atalho "Editar" (lápis + texto) ao lado do título de uma parte. */
function EditLink({ label, text = 'Editar', onPress }: { label: string; text?: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.row, { gap: 4 }, pressed && { opacity: 0.6 }]}
    >
      <Ionicons name="create-outline" size={16} color={colors.primary} />
      <Text style={local.edit}>{text}</Text>
    </Pressable>
  );
}

const local = StyleSheet.create({
  name: { fontSize: 21, fontFamily: fonts.serifSemiBold, color: colors.text },
  line: { paddingHorizontal: spacing.md, paddingVertical: spacing.md },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent },
  qty: { fontSize: 14, color: colors.muted, fontWeight: '600' },
  edit: { fontSize: 14, fontWeight: '600', color: colors.primary },
});
