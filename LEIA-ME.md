# App Cariri Geradores — como colocar no ar

App web (funciona como aplicativo no celular) para ordens de serviço, frota, manutenção,
termo de entrega com assinatura, relatórios e controle de acesso proprietário/operador.
Funciona sem internet na obra e envia tudo quando o sinal volta.

**Custo: zero.** Usa os planos grátis do Supabase (banco de dados), da Vercel (hospedagem)
e do GitHub (código e backup diário). Para 3 usuários sobra espaço.

Leva uns 40 minutos, uma vez só. Você vai precisar de um computador.

---

## 1. Criar as contas (grátis)

1. **GitHub**: https://github.com/signup
2. **Supabase**: https://supabase.com — entre com a conta do GitHub.
3. **Vercel**: https://vercel.com — entre com a conta do GitHub.

## 2. Subir o código para o GitHub

1. No GitHub, clique em **New repository**. Nome: `cariri-geradores`. Marque **Private**. Crie.
2. Na página do repositório vazio, clique em **uploading an existing file**.
3. Descompacte o arquivo `.zip` no computador e arraste **todo o conteúdo da pasta** para a página
   (inclusive a pasta `.github`; se ela não aparecer, mostre os arquivos ocultos).
4. Clique em **Commit changes**.

## 3. Criar o banco de dados (Supabase)

1. No Supabase, **New project**. Nome: `cariri-geradores`. Região: **South America (São Paulo)**.
   Crie uma senha do banco e **guarde** (vai usar no passo 6).
2. Quando o projeto abrir, vá em **SQL Editor** → **New query**.
3. Abra o arquivo `supabase/schema.sql`, copie tudo, cole e clique em **Run**. Deve aparecer "Success".
4. Vá em **Authentication → Sign In / Providers → Email** e **desligue "Confirm email"**. Salve.
   (Assim a conta do proprietário já entra direto. Os operadores não usam e-mail.)

### Publicar a função de usuários
Ela permite ao proprietário criar login de operador, gerar senha provisória e bloquear acesso.

1. No Supabase, **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Nome da função: `admin-usuarios` (exatamente assim).
3. Apague o código de exemplo, cole o conteúdo de `supabase/functions/admin-usuarios/index.ts` e clique em **Deploy**.

### Pegar as chaves
Em **Project Settings → API** (ou no botão **Connect**), copie:
- **Project URL** (algo como `https://abcd.supabase.co`)
- **anon public key** (uma chave longa)

## 4. Colocar o app no ar (Vercel)

1. Na Vercel, **Add New → Project** → escolha o repositório `cariri-geradores` → **Import**.
2. Em **Environment Variables**, adicione as duas:
   - `VITE_SUPABASE_URL` = a Project URL
   - `VITE_SUPABASE_ANON_KEY` = a anon public key
3. Clique em **Deploy**. Em 1 ou 2 minutos sai o link, tipo `https://cariri-geradores.vercel.app`.
4. Volte no Supabase em **Authentication → URL Configuration** e coloque esse link em **Site URL**.
   (É para onde o e-mail de recuperação de senha leva.)

## 5. Primeiro acesso

1. Abra o link no celular do proprietário. Vai aparecer **Primeiro acesso**: crie a conta do proprietário
   com nome, **e-mail de verdade** (para recuperar a senha) e senha.
2. Em **Painel → Configurações**: preencha razão social, CNPJ e endereço da empresa (saem no termo),
   revise as cláusulas do termo, os intervalos de manutenção e o preço do diesel.
3. Em **Geradores → Novo**: cadastre a frota com o horímetro atual e o da última troca de óleo.
4. Em **Painel → Usuários e permissões**: crie os operadores com nome e celular. O app gera uma
   senha provisória e já tem o botão para mandar pelo WhatsApp. No primeiro acesso eles criam a senha deles.

### Instalar como aplicativo
- **Android (Chrome)**: abra o link → menu ⋮ → **Adicionar à tela inicial** / **Instalar app**.
- **iPhone (Safari)**: abra o link → botão compartilhar → **Adicionar à Tela de Início**.

Aparece o ícone da Cariri e abre em tela cheia, como um app normal.

## 6. Backup diário automático (grátis)

O arquivo `.github/workflows/backup.yml` faz uma cópia do banco todo dia às 2h e guarda por 30 dias.
Só falta dar a ele o endereço do banco:

1. No Supabase, clique em **Connect** → aba **Connection string** → escolha **Session pooler** e copie o endereço.
   Troque `[YOUR-PASSWORD]` pela senha do banco que você guardou no passo 3.
2. No GitHub, no repositório: **Settings → Secrets and variables → Actions → New repository secret**.
   Nome: `SUPABASE_DB_URL`. Valor: o endereço do item 1. Salve.
3. Para testar agora: aba **Actions** → **Backup diario** → **Run workflow**. Em uns 2 minutos aparece verde,
   e o arquivo fica para baixar dentro da execução, em **Artifacts**.

Isso também mantém o projeto ativo: o plano grátis do Supabase pausa projetos parados por 7 dias.

Além disso, o proprietário pode baixar tudo a qualquer hora em **Painel → Backup e segurança**
(arquivo completo e planilhas), e guardar no Google Drive.

## Agenda

Cada um marca data, hora (opcional) e descrição, ligada a um cliente ou livre. Só quem criou vê, a
menos que ligue "Mostrar para a equipe". O banco precisa do arquivo `supabase/agenda.sql`
(SQL Editor → colar → Run); em instalação nova, ele já vem dentro do `schema.sql`.
No backup por Google Apps Script, inclua `agendamentos` na lista de tabelas.

## Atualizações

Qualquer mudança enviada ao GitHub vai para o ar sozinha pela Vercel. Os celulares pegam a versão nova
na próxima vez que abrirem o app. Não precisa reinstalar nada.

## Quem vê o quê

| | Proprietário | Operador |
|---|---|---|
| Abrir OS, visita, devolução, termo, manutenção | ✓ | ✓ (pode ser desligado por pessoa) |
| Cadastrar clientes | ✓ | ✓ (pode ser desligado) |
| Cadastrar geradores, cancelar OS, mudar intervalos | ✓ | só se liberado |
| Valores, diárias, faturamento, custos, painel, relatório | ✓ | nunca |
| Usuários, senhas, bloqueio, backup | ✓ | nunca |

A trava do financeiro está **no banco de dados**, não só na tela: mesmo que alguém tente, o servidor não
entrega valores para quem é operador.

## Limites do plano grátis (para ficar de olho)

- **Fotos**: 1 GB. As fotos são reduzidas para ~200 KB antes de subir, então cabem umas 4.500.
  A tela de Backup mostra quanto já foi usado.
- **Banco de dados**: 500 MB. Texto ocupa pouco; dá para muitos anos de OS.
- Se um dia encher, o plano pago do Supabase custa US$ 25 por mês.

## Para quem for mexer no código

```
npm install
cp .env.example .env   # preencha com URL e chave do Supabase
npm run dev            # abre em http://localhost:5173
npm run build          # gera a pasta dist
```

Tecnologias: React + TypeScript + Vite, PWA (vite-plugin-pwa), Supabase (Postgres com RLS, Auth,
Storage e Edge Function). Consulta de CNPJ pela BrasilAPI e de CEP pelo ViaCEP, ambas gratuitas.
