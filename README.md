# Receitas de Casa

App Android (React Native + Expo + Supabase) para **escolher as receitas da semana e saber o que comprar**.

## Abas

| Aba | O que faz |
| --- | --- |
| **Receitas** | **Meu caderno** (criadas por você + cópias salvas de outras pessoas) e **Explorar** (biblioteca pública, só receitas aprovadas). |
| **Despensa** | O que você tem em casa (ingredientes e preparos prontos), por categoria. |
| **Semana** | Plano da semana (várias receitas por dia, qualquer semana) e, abaixo dos dias, o botão **Gerar lista de compras** (ingredientes da semana sem quantidade, para riscar o que já tem, ver onde cada um é usado, adicionar itens avulsos e compartilhar). |

## Como funciona

- **Login é opcional.** Sem conta, tudo fica salvo no celular. Ao entrar, tudo o que já estava no celular vai para a conta automaticamente.
- **Catálogo fechado de ingredientes.** As receitas só usam ingredientes do catálogo global (tabela `ingredients`). Não existe ingrediente personalizado. Quem não encontrar o que precisa pode **sugerir** um ingrediente (`ingredient_suggestions`), que passa por aprovação.
- **Subreceitas.** Uma receita pode usar outra como ingrediente: a lasanha usa a receita de molho bolonhesa. Funciona em qualquer nível, e o app impede ciclos.
- **Lista de compras só com ingredientes.** Cada ingrediente necessário na semana aparece uma vez, em ordem alfabética e **sem quantidade**: o preparo entra inteiro mesmo quando a receita usa só uma parte, então somar quantidades enganaria.
  - Toque num ingrediente para ver **onde ele é usado**: as receitas e os preparos da semana que o levam, e em que dias.
- **Riscar é marcar na despensa.** Toque no quadrado ao lado do ingrediente para riscá-lo (já tenho / já peguei), ou use o botão no detalhe dele. O risco vale para todas as semanas: o ingrediente fica na **despensa**, e na lista da semana seguinte já aparece riscado. Os riscados vão para o fim da lista.
- **Despensa.** Mostra só o que você tem em casa (ingredientes e preparos prontos, sem quantidade), em chips agrupados pela categoria do catálogo, nesta ordem: Hortifruti, Carnes, peixes e ovos, Grãos e massas, Laticínios, Óleos, molhos e conservas, Doces e confeitaria, Castanhas, sementes e frutas secas, Temperos e especiarias, Bebidas, Outros e **Básico** (água, água quente, sal, açúcar e óleo). Nada sai dela sozinho: toque no chip do que acabou para tirá-lo (com **Desfazer**). Um ponto laranja marca o que entra nas receitas desta semana.
  - **Adicionar à despensa:** o campo fica abaixo das abas. Tocar nele troca a estante pelo catálogo, logo abaixo do campo: as categorias fechadas, cada uma com "+" para abrir os itens; digitando, o que bate pelo nome, de qualquer categoria, numa lista só. Cada item tem "+" para adicionar e ✓ no que já tem. O "x" ao lado do campo, tocar fora dos itens ou o voltar do Android saem desse modo.
  - Com a despensa vazia, **Começar com o básico** marca de uma vez uns 15 itens comuns (lista em `src/lib/pantry.ts`).
  - **Preparo pronto** (ex.: molho no congelador): se uma receita da semana usa o preparo, os ingredientes dele saem da lista e ele aparece riscado no lugar. Desmarcá-lo na lista tira ele da despensa e devolve os ingredientes (com **Desfazer**). Preparo planejado direto num dia continua trazendo os ingredientes, porque vai ser feito.
  - Despensa e itens avulsos ficam só no celular, separados por conta. Os itens avulsos são de cada semana; os de semanas passadas são apagados.
- **Salvar receita de outra pessoa** cria uma **cópia** no seu caderno, com o crédito do autor. As subreceitas vêm junto. Cópias não podem ser enviadas para a biblioteca.
- **Biblioteca pública com moderação.** Ao marcar **Enviar para a biblioteca pública** (exige login), a receita e as subreceitas dela ficam **em análise** (`PENDING`). Você continua podendo usá-las na sua semana. Elas só aparecem em Explorar depois de **aprovadas** (`APPROVED`). Alterar uma receita aprovada a devolve para análise.
- **Origem da receita.** Cada receita guarda o link do vídeo ou da receita original e identifica a plataforma (YouTube, Instagram, TikTok, Facebook, Pinterest ou site).

## Moderação (painel do Supabase)

Status das receitas: `PRIVATE` → `PENDING` → `APPROVED` / `REJECTED`. Pelo app, ninguém consegue aprovar nada (um trigger no banco bloqueia). Pelo painel (Studio / Table Editor), você consegue.

- **Receitas:** em `recipes`, filtre `status = PENDING`.
  - Para aprovar, mude para `APPROVED`. As subreceitas são aprovadas junto.
  - Para recusar, mude para `REJECTED` e preencha `rejection_reason`. A pessoa vê o motivo no app.
  - `reviewed_at` é preenchido automaticamente.
- **Ingredientes sugeridos:** em `ingredient_suggestions`, filtre `status = PENDING`.
  1. Acrescente o ingrediente em [scripts/catalog-source.mjs](scripts/catalog-source.mjs), na lista da categoria dele, e rode `node scripts/build-catalog.mjs`. Isso gera o ID em `src/data/catalog.json` (o catálogo embutido, usado offline) e uma migration `<timestamp>_catalog_changes.sql`.
  2. Insira o ingrediente em `ingredients` **com esse mesmo ID** (`id`, `name`, `default_unit`, `category` e, se quiser limitar as unidades no formulário, `allowed_units`), ou aplique a migration gerada (`npx supabase db push --remote`). Sem categoria, ele fica em `other` (Outros na despensa).
  3. Marque a sugestão como `APPROVED`.
  4. O app baixa o catálogo do servidor ao abrir, então o ingrediente aparece para todo mundo sem precisar de build nova.

## Configuração

Requer Node 20+ (o projeto tem `.nvmrc` com 22) e, para o banco local, Docker Desktop aberto.

### 1. Banco local (Docker)

O Supabase CLI roda Postgres, autenticação e API em containers. As migrations de `supabase/migrations/` são aplicadas automaticamente.

```bash
npm install
npm run db:start       # sobe o Supabase local (1ª vez baixa as imagens)
npm run db:status      # mostra URLs e chaves
```

No `.env`, use o **IP da sua máquina na rede**, não `127.0.0.1`, porque o celular precisa alcançá-lo:

```
EXPO_PUBLIC_SUPABASE_URL=http://SEU-IP:54321
EXPO_PUBLIC_SUPABASE_KEY=<PUBLISHABLE_KEY do db:status>
```

- **Studio** (ver tabelas e dados): <http://127.0.0.1:54323>
- No ambiente local, a confirmação de e-mail fica desligada: cadastrou, entrou.
- `npm run test:db` testa SQL, funções e regras de acesso contra o banco do `.env`. Ele cria usuários de teste, então **rode só no local**.
- `npm run db:reset` recria o banco do zero (apaga os dados). `npm run db:stop` desliga os containers.

### 2. App

```bash
npm start              # escaneie o QR code com o Expo Go no Android (mesma rede Wi-Fi)
```

### Login com Google (opcional)

O login abre o navegador, passa pelo Google e volta para o app (funciona no Expo Go, em builds e na web).

1. No [Google Cloud](https://console.cloud.google.com/), em **APIs e serviços → Credenciais**, crie um **ID do cliente OAuth** do tipo **Aplicativo da Web**:
   - URI de redirecionamento autorizado: `http://127.0.0.1:54321/auth/v1/callback` (local) e, na nuvem, `https://<ref-do-projeto>.supabase.co/auth/v1/callback`.
   - Origem JavaScript autorizada (para a web): `http://localhost:8081`.
2. Coloque o Client ID e o secret no `.env` (veja `.env.example`), mude `enabled = true` em `[auth.external.google]` no `supabase/config.toml` e reinicie: `npm run db:stop && npm run db:start`.
3. O Google só aceita `http` em `localhost`, então o retorno passa por `127.0.0.1:54321`. No **emulador Android** (ou celular via USB), redirecione a porta antes de testar:
   ```bash
   adb reverse tcp:54321 tcp:54321
   ```
   No celular pelo Wi-Fi, sem USB, o login com Google só funciona com o Supabase na nuvem.

Os destinos de retorno do app (`receitasdecasa://**`, `exp://**`, `http://localhost:8081/**`) já estão liberados em `additional_redirect_urls`.

### Receitas com IA (opcional)

"Com IA" e "Importar de rede social" (no **+**, depois de escolher Receita ou Preparo) chamam a Edge Function `supabase/functions/import-recipe`. Ela exige login, respeita a cota mensal (`public.ai_quota_*`, 20 usos) e usa provedores com plano gratuito: Gemini primeiro e Groq como reserva quando der limite.

O "Com IA" tem dois caminhos. Nos dois, uma tela só reúne um texto, ingredientes do catálogo e preparos já salvos (na mesma busca), o nível (Rápido / Padrão / Elaborado) e as restrições, separados por divisórias; os preparos usados entram na receita como subreceitas.
- **Receita (ou preparo) específica:** o texto (obrigatório) pode ser um pedido (nome e, se quiser, detalhes; os ingredientes escolhidos entram no prato), uma receita colada (a IA organiza como está) ou um link (YouTube e TikTok são lidos pelo servidor; Instagram e sites precisam do texto colado junto). Com receita colada ou link, ingredientes, nível e restrições saem da tela.
- **Quero ideias:** a IA sugere 3 opções com base nos ingredientes e no "O que procura?", e a pessoa escolhe uma.

Pedir ideias não gasta a cota do mês, mas tem limite diário próprio (`public.ai_suggest_*`, 10 por dia); só a receita completa gasta 1 uso.

1. Crie as chaves: [Google AI Studio](https://aistudio.google.com/) (Gemini), [console.groq.com](https://console.groq.com/) (Groq) e, opcional, uma chave da **YouTube Data API v3** no Google Cloud (sem ela, do YouTube só vem o título).
2. Copie `supabase/functions/.env.example` para `supabase/functions/.env` e preencha.
3. Local: `npm run db:start` e depois `npx supabase functions serve --env-file supabase/functions/.env`.
4. Nuvem: `npx supabase secrets set --env-file supabase/functions/.env` e `npx supabase functions deploy import-recipe`.

A ordem e os modelos ficam em `AI_PROVIDERS` (`provedor:modelo`, separados por vírgula; padrão em `providers.ts`). Confira se os IDs dos modelos ainda existem e continuam no plano gratuito. No plano grátis do Gemini, o texto enviado pode ser usado para treinar os modelos do Google: o app envia só o texto do post ou a ideia, e isso precisa constar na política de privacidade.

**Compartilhar com o app** (YouTube, TikTok e Instagram → Receitas de Casa) usa o `expo-sharing` (experimental) e **não funciona no Expo Go**: gere um development build (`npx eas-cli@latest build -p android --profile development`). No iOS a extensão de compartilhamento está desligada (`ios.enabled: false` no plugin do `app.json`) até o app ter um `ios.bundleIdentifier`.

### 3. Subir para o Supabase na nuvem (depois)

1. Crie um projeto em <https://supabase.com> (plano gratuito).
2. Envie as mesmas migrations:
   ```bash
   npx supabase login
   npx supabase link --project-ref <ref-do-projeto>
   npx supabase db push
   ```
3. Em **Authentication → Sign In / Providers → Email**, decida se exige confirmação de e-mail. Para o Google, ative o provedor **Google** ali com o Client ID e o secret, e em **Authentication → URL Configuration** adicione `receitasdecasa://**` (e `exp://**` se for testar no Expo Go) às Redirect URLs.
4. Troque o `.env` pela URL e chave *publishable* do projeto (botão **Connect**).

Sem o `.env`, o app funciona só no modo local: receitas, semana e lista de compras funcionam; conta e biblioteca pública não.

APK instalável (EAS, plano gratuito): `npx eas-cli@latest build -p android --profile preview`

### Scripts

| Comando | O que faz |
| --- | --- |
| `npm start` | Servidor de desenvolvimento |
| `npm run db:start` / `db:stop` / `db:status` / `db:reset` | Supabase local no Docker |
| `npm run test:db` | Testa banco, funções e RLS (só no local) |
| `npm test` | Testes da lista de compras (ingredientes sem repetir, onde são usados, ciclos), da despensa (categorias, kit inicial) e validações |
| `npm run typecheck` | Checagem de tipos |
| `npx expo lint` | Lint |
| `node scripts/build-catalog.mjs` | Regenera o catálogo de ingredientes (app + seed SQL + migration de mudanças: novos, renomeados e categorias) a partir de [scripts/catalog-source.mjs](scripts/catalog-source.mjs) |

## Estrutura

```
src/
  app/                        rotas (Expo Router)
    (tabs)/index.tsx          Receitas
    (tabs)/despensa.tsx       Despensa (tela em components/PantryView.tsx)
    (tabs)/semana.tsx         Semana
    recipe/[id].tsx           detalhes (da coleção ou da biblioteca pública)
    recipe/form.tsx           cadastro/edição
    account.tsx               entrar / criar conta / sair
  context/
    AuthProvider.tsx          sessão (opcional)
    DataProvider.tsx          estado do app + operações; escolhe celular ou conta
    PantryProvider.tsx        despensa (o que tem em casa), só no celular
  lib/
    shopping.ts               regras puras: lista de compras (ingredientes e onde são usados, preparos prontos), subreceitas, ciclos
    pantry.ts                 regras puras da despensa: seções por categoria e kit inicial
    categories.ts             categorias do catálogo (seções da despensa): ordem, nomes e emoji
    repo/localRepo.ts         dados no celular (AsyncStorage)
    repo/remoteRepo.ts        dados na conta (Supabase)
    repo/migrate.ts           celular → conta no primeiro login
    publicLibrary.ts          biblioteca pública
    catalog.ts                catálogo global (embutido + baixado do servidor) e sugestões
    source.ts                 link/plataforma de origem
  components/                 UI e seletores
supabase/migrations/          SQL do banco (tabelas, RLS, funções)
```

### Decisões técnicas

- **Catálogo embutido + atualizado.** O catálogo global vem dentro do app, com os mesmos IDs do banco, para o modo sem conta funcionar offline. Ao abrir, o app baixa o catálogo do servidor e guarda em cache, para que ingredientes aprovados depois apareçam sem build nova.
- **IDs gerados no app (UUID).** Os dados locais sobem para a conta com os mesmos IDs. A migração pode ser repetida sem duplicar nada.
- **Uma interface, duas implementações.** As telas usam só o `DataProvider`, que fala com uma interface `Repo` implementada pelo celular (`LocalRepo`) e pela conta (`RemoteRepo`).
- **Segurança (RLS + triggers).** Receitas privadas e o plano da semana só são acessíveis pelo dono. A despensa e os itens avulsos da lista de compras não vão para o banco: ficam só no celular. Visitantes sem login só leem receitas `APPROVED`. Ingredientes são somente leitura para o app. O trigger `recipes_guard_status` impede que usuários aprovem receitas e devolve para análise qualquer alteração em receita aprovada. `save_recipe` grava receita e itens numa transação e envia as subreceitas para análise junto.
