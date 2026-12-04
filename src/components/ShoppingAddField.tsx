import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useData } from '@/context/DataProvider';
import { normalizeSearch, searchByName } from '@/lib/shopping';
import type { Ingredient } from '@/lib/types';
import { Highlighted } from './Highlighted';
import { colors, radius, spacing } from './theme';
import { IconButton, Input, styles } from './ui';

/** Situação de um ingrediente do catálogo em relação à lista desta semana. */
export type CatalogStatus = 'listed' | 'removed' | 'home' | null;

const MAX_SUGGESTIONS = 5;

const TAG: Record<Exclude<CatalogStatus, null>, string> = { listed: 'Na lista', removed: 'Tirado da lista', home: 'Em casa' };

type Option =
  | { type: 'free'; key: string; name: string; disabled: boolean }
  | { type: 'ingredient'; key: string; ingredient: Ingredient; status: CatalogStatus; disabled: boolean };

/**
 * Primeira linha do "Falta comprar": adiciona um item à lista. Ao digitar, sugere ingredientes do
 * catálogo logo abaixo (dentro do card, para não ficar atrás do teclado). A primeira sugestão é o que
 * o Enter faz: o nome digitado como item livre, ou o ingrediente de nome igual, se houver.
 * Ingrediente que já está na lista aparece desativado; o tirado pela lixeira volta ao tocar.
 * Depois de adicionar, o campo limpa e o teclado continua aberto para o próximo.
 */
export function ShoppingAddField({
  statusOf,
  hasItemNamed,
  onAddFree,
  onAddIngredient,
  onRestore,
}: {
  statusOf: (ingredientId: string) => CatalogStatus;
  /** Já existe item livre com esse nome (evita duplicar). */
  hasItemNamed: (name: string) => boolean;
  onAddFree: (name: string) => void;
  onAddIngredient: (ingredient: Ingredient) => void;
  /** Devolve à lista um ingrediente das receitas tirado pela lixeira. */
  onRestore: (ingredientId: string) => void;
}) {
  const { catalog } = useData();
  const [text, setText] = useState('');
  const name = text.trim();
  const q = normalizeSearch(name);

  const matches = searchByName(catalog, name, MAX_SUGGESTIONS);
  const exact = matches.some((i) => normalizeSearch(i.name) === q);
  const options: Option[] = [
    // Sem ingrediente de nome igual, o nome digitado vem primeiro: é o que o Enter adiciona.
    // Nome livre começa com maiúscula, como os do catálogo.
    ...(name && !exact ? [{ type: 'free' as const, key: 'free', name: capitalize(name), disabled: hasItemNamed(name) }] : []),
    ...matches.map((ingredient) => {
      const status = statusOf(ingredient.id);
      return { type: 'ingredient' as const, key: ingredient.id, ingredient, status, disabled: status === 'listed' };
    }),
  ];
  const primary = options[0];

  const pick = (option: Option) => {
    if (option.disabled) return;
    if (option.type === 'free') onAddFree(option.name);
    else if (option.status === 'removed') onRestore(option.ingredient.id);
    else onAddIngredient(option.ingredient);
    setText('');
  };
  const submit = () => {
    if (primary) pick(primary);
  };

  return (
    <View style={s.root}>
      <View style={{ justifyContent: 'center' }}>
        <Input
          value={text}
          onChangeText={setText}
          placeholder="Adicionar item (ex.: detergente)"
          accessibilityLabel="Adicionar item à lista"
          accessibilityHint="Digite para ver sugestões do catálogo de ingredientes"
          style={options.length > 0 && { paddingRight: 44 }}
          onSubmitEditing={submit}
          // Continua digitando o próximo item sem o teclado fechar.
          submitBehavior="submit"
          returnKeyType="done"
          autoCorrect={false}
          autoCapitalize="sentences"
          maxLength={80}
        />
        {/* Com as sugestões abertas, o "x" limpa o texto e fecha a lista. */}
        {options.length > 0 && (
          <View style={s.clear}>
            <IconButton name="close-circle" label="Limpar" size={20} color={colors.muted} onPress={() => setText('')} />
          </View>
        )}
      </View>

      {options.length > 0 && (
        <View style={s.suggestions} accessibilityRole="list" accessibilityLabel="Sugestões">
          {options.map((option) => (
            <SuggestionRow key={option.key} option={option} query={name} onPress={() => pick(option)} />
          ))}
        </View>
      )}
    </View>
  );
}

function SuggestionRow({ option, query, onPress }: { option: Option; query: string; onPress: () => void }) {
  const { disabled } = option;
  const label = option.type === 'free' ? option.name : option.ingredient.name;
  const tag = option.type === 'ingredient' ? (option.status ? TAG[option.status] : null) : disabled ? TAG.listed : null;
  const a11y =
    option.type === 'free'
      ? `Adicionar ${label} como item livre`
      : option.status === 'removed'
        ? `Voltar ${label} para a lista`
        : option.status === 'listed'
          ? `${label}, já está na lista`
          : `Adicionar ${label}${option.status === 'home' ? ', você tem em casa' : ''}`;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled }}
      // Já na lista: bem apagado, para não competir com o que dá para adicionar.
      style={({ pressed }) => [s.option, disabled && s.optionDisabled, pressed && { backgroundColor: colors.primaryLight }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={styles.body} numberOfLines={1}>
          {option.type === 'free' ? label : <Highlighted text={label} query={query} />}
        </Text>      </View>
      {tag ? <Text style={[s.tag, option.type === 'ingredient' && option.status === 'home' && { color: colors.olive }]}>{tag}</Text> : null}
      {!disabled && <Ionicons name={option.type === 'ingredient' && option.status === 'removed' ? 'refresh' : 'add'} size={20} color={colors.primary} />}
    </Pressable>
  );
}

/** "detergente" → "Detergente" (o resto fica como foi digitado). */
const capitalize = (value: string) => value.charAt(0).toLocaleUpperCase('pt-BR') + value.slice(1);

const s = StyleSheet.create({
  root: { gap: spacing.sm, padding: spacing.md },
  suggestions: { gap: 2 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
  },
  optionDisabled: { opacity: 0.35 },
  tag: { fontSize: 12, fontWeight: '600', color: colors.muted },
  clear: { position: 'absolute', right: spacing.xs },
});
