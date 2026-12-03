-- Categoria do ingrediente: as seções da despensa (Hortifruti, Laticínios...).
-- Mesma lista de src/lib/categories.ts e de scripts/build-catalog.mjs.
-- Os valores do catálogo são gravados pela migration de mudanças gerada pelo build-catalog.
-- Ingrediente aprovado pelo painel sem categoria fica em 'other' até alguém escolher.
alter table public.ingredients
  add column category text not null default 'other'
  constraint ingredients_category_check
  check (category in ('produce', 'proteins', 'dairy', 'grains', 'spices', 'sauces', 'sweets', 'nuts', 'drinks', 'other'));
