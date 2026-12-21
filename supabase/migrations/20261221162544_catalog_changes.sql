-- Gerado por scripts/build-catalog.mjs — não edite à mão.

-- Ingredientes adicionados ao catálogo global (mesmos IDs embutidos no app).
-- "do nothing": em bancos novos o seed já inseriu estas linhas; em bancos antigos,
-- um nome já aprovado via sugestão é mantido.
insert into public.ingredients (id, name, default_unit) values
  ('bfc40b0c-1e11-4a6f-ac71-cef1ef4a2d89', 'Pinoli', 'g')
on conflict do nothing;

-- Categorias (seções da despensa).
update public.ingredients set category = 'nuts' where id in (
  'bfc40b0c-1e11-4a6f-ac71-cef1ef4a2d89'  -- Pinoli
);
