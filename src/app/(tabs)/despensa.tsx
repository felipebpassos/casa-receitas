import { PantryView } from '@/components/PantryView';
import { useShoppingList } from '@/context/ShoppingListProvider';
import { useShoppingItems } from '@/hooks/useShoppingItems';

/** Aba Despensa: o que tem em casa. Recebe os ingredientes da lista de compras em andamento para o aviso de Desfazer. */
export default function PantryScreen() {
  const { list } = useShoppingList();
  const { items } = useShoppingItems(list);
  return <PantryView items={items} />;
}
