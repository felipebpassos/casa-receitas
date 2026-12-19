-- Gerado por scripts/build-catalog.mjs — não edite à mão.

-- Ingredientes renomeados (mantêm o ID).
update public.ingredients set name = 'Tortilha de trigo (Rap10)' where id = '35cc4c28-3f4e-4ab5-a87f-9ea2a3f3fcc2'; -- era 'Tortilha'

-- Ingredientes adicionados ao catálogo global (mesmos IDs embutidos no app).
-- "do nothing": em bancos novos o seed já inseriu estas linhas; em bancos antigos,
-- um nome já aprovado via sugestão é mantido.
insert into public.ingredients (id, name, default_unit) values
  ('c9888e78-c017-4a3a-9a5f-da98e83de646', 'Tortilha de milho', 'unidade')
on conflict do nothing;

-- Categorias (seções da despensa).
update public.ingredients set category = 'grains' where id in (
  'c9888e78-c017-4a3a-9a5f-da98e83de646'  -- Tortilha de milho
);
