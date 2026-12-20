import { useShoppingList } from '@/context/ShoppingListProvider';
import { rangeLabel } from '@/lib/dates';
import { Button } from './ui';

/**
 * "Continuar lista · 20/12 a 21/12": aparece enquanto há uma lista de compras em andamento (não
 * concluída). Tocar abre a lista. Sem lista, não mostra nada.
 */
export function ContinueListButton({ onPress }: { onPress: () => void }) {
  const { list } = useShoppingList();
  if (!list) return null;
  // Contorno: o botão cheio é o de "Nova lista de compras", logo acima.
  return <Button title={`Continuar lista · ${rangeLabel(list.start, list.end)}`} icon="cart" variant="secondary" onPress={onPress} />;
}
