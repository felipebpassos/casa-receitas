-- Gerado por scripts/build-catalog.mjs — não edite à mão.

-- Categorias (seções da despensa).
update public.ingredients set category = 'basics' where id in (
  '886539a9-58f2-4376-87d5-01d1aecf7d62', -- Água
  '86848169-283e-42cb-921c-efe72c0e01d3', -- Água quente
  '0af00cd4-f4ec-46fd-b033-9e431af611fb', -- Sal
  '74a506ee-7a58-46e8-9520-d6980cbba132', -- Açúcar
  'a1d5e691-d889-4942-9072-25c70db126d2'  -- Óleo
);
