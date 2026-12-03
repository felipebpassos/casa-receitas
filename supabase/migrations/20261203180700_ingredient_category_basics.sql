-- Nova categoria 'basics' (Básico na despensa): o que quase toda casa tem sempre (água, sal, açúcar, óleo).
-- Mesma lista de src/lib/categories.ts e de scripts/build-catalog.mjs.
-- Os itens são movidos pela migration de mudanças gerada pelo build-catalog.
alter table public.ingredients drop constraint ingredients_category_check;
alter table public.ingredients
  add constraint ingredients_category_check
  check (category in ('produce', 'proteins', 'grains', 'dairy', 'sauces', 'sweets', 'nuts', 'spices', 'drinks', 'other', 'basics'));
