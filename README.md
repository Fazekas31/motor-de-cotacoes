# Veloce Proteção Veicular — Motor de Cotações

Sistema web completo de cotação, proposta pública e gestão comercial de proteção veicular, construído sob a marca fictícia **Veloce Proteção Veicular** em Next.js (App Router), TypeScript, Tailwind CSS e Supabase.

- **Aplicação publicada (produção):** https://motor-de-cotacoes-one.vercel.app
- **Manual ilustrado de como cotar:** [docs/MANUAL.md](./docs/MANUAL.md)
- **Especificação e regras do motor:** [docs/playbook.md](./docs/playbook.md)
- **Proposta pública de exemplo (sem login):** https://motor-de-cotacoes-one.vercel.app/proposta/0ce12a1b39b8

---

## Acessos de teste (ambiente publicado e seed local)

| Perfil | E-mail | Senha | Permissões |
| --- | --- | --- | --- |
| **Vendedor** | `vendedor@veloceprotecao.com.br` | `VeloceVendas2026!` | Início, Funil, Nova negociação, Cotações e Propostas (sem acesso a `/configuracao`) |
| **Administrador** | `admin@veloceprotecao.com.br` | `VeloceAdmin2026!` | Acesso completo + CRUD administrativo em `/configuracao` (Regionais, Bases, Serviços, Adicionais, Planos, Tabelas de preços, Usuários e consulta de Veículos) |

---

## Principais funcionalidades

1. **Motor de cálculo puro (Regras R1–R26):**
   - Enquadramento por base, UF de circulação, regional, vigência histórica da tabela, categoria (com desempate, normalização de acentos e ano mínimo), faixa FIPE (bordas inclusivas) e teto.
   - Cálculo de mensalidades por plano, serviços e adicionais por regional, bloqueio de adicionais conflitantes (`conflita_com`), cupom de `5%`, `10%` ou `15%` aplicado apenas na mensalidade com arredondamento **meio centavo pra cima** via `BigInt` (`dividirMeioPraCima`), adesão combinada por plano e participação fixa ou percentual.
   - **100% dos 10 casos de conferência (`P01`–`P10`) validados ao centavo**, tanto em testes unitários locais quanto diretamente contra o catálogo carregado no Supabase.
2. **Fluxo comercial completo (`/negociacoes/nova`):**
   - Consulta integrada à tabela FIPE (`https://fipe.parallelum.com.br/api/v2`) via `/api/fipe` com **entrada manual sempre disponível** (sem travar em limite de taxa HTTP 429).
   - Simulação ao vivo dos planos lado a lado, gravação com número sequencial e **retrato imutável (R26)** em `jsonb` — incluindo veículos **fora da tabela** com motivo explícito.
3. **Proposta pública em formato de documento (`/proposta/[codigo]`):**
   - Abre em aba anônima sem login, responsiva de `375px` a `1200px` e pronta para impressão/PDF (`@media print`).
   - Botões reais de **WhatsApp** (mensagem pré-preenchida para o vendedor), **Copiar link** e **Imprimir / Salvar PDF**.
4. **Painel Início (`/`), Funil (`/negociacoes`) e Histórico (`/cotacoes`):**
   - Indicadores reais do dia, movimentação persistente entre etapas (`Novo lead`, `Cotação`, `Em negociação`, `Venda`, `Perdida`), cadastro de lead rápido, observações internas e visualizador completo do retrato imutável R26.
5. **Configuração exclusiva do Administrador (`/configuracao`):**
   - Protegida em três camadas: `src/proxy.ts` (autenticação), `exigirAdmin()` na página e em todas as 14 Server Actions, e **Row Level Security (RLS)** no PostgreSQL (`public.is_admin()`).
   - Edição completa de Regionais, Bases, Serviços, Adicionais, Planos, Tabelas de preços e Usuários, mantendo a lista de veículos importados exclusivamente para consulta.

---

## Como rodar o projeto localmente

### Pré-requisitos
- Node.js `>= 20` e npm
- Um projeto no [Supabase](https://supabase.com/) (PostgreSQL + Auth)

### 1. Instalar dependências

```bash
git clone https://github.com/Fazekas31/motor-de-cotacoes.git
cd motor-de-cotacoes
npm install
```

### 2. Configurar variáveis de ambiente

Copie `.env.example` para `.env.local` e preencha com as credenciais do seu projeto Supabase:

```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-chave-anon
SUPABASE_SERVICE_ROLE_KEY=sua-chave-service-role
```

> A chave `SUPABASE_SERVICE_ROLE_KEY` nunca é enviada ao navegador nem versionada no Git (`.env*` é ignorado em `.gitignore`).

### 3. Criar o schema SQL e carregar o catálogo inicial (`seed`)

1. Execute o arquivo [`supabase/migrations/001_initial_schema.sql`](./supabase/migrations/001_initial_schema.sql) no SQL Editor do Supabase (cria as 11 tabelas, índices, trigger de `updated_at` e políticas de RLS).
2. Popule todas as tabelas de `data/dados.json` e os 2 usuários de teste (script idempotente):

```bash
npm run seed
```

### 4. Iniciar a aplicação

```bash
npm run dev
```

Acesse `http://localhost:3000`.

---

## Testes e validações

```bash
# Testes unitários (Motor R1-R26 + casos P01-P10 + Cliente FIPE + Retrato imutável R26)
npm test

# Verificação ao vivo dos 10 casos P01-P10 contra o catálogo real carregado no Supabase
npx tsx scripts/verify-live-catalog.ts

# Lint, checagem estrita de tipos e build de produção
npm run lint
npx tsc --noEmit
npm run build
```

---

## Decisões técnicas e arquitetura

- **Dinheiro sempre em centavos inteiros + `BigInt`:** evita qualquer imprecisão de ponto flutuante; o arredondamento meio centavo pra cima (`R15` e `R22`) é implementado com aritmética inteira exata em `src/domain/cotacao/math.ts`.
- **Domínio puro desacoplado de banco e HTTP (`src/domain/cotacao/`):** a função `cotar(input, catalogo)` recebe o catálogo carregado e devolve uniões discriminadas (`ok` | `fora_da_tabela` | `erro`), permitindo testes determinísticos rápidos e reuso tanto na prévia ao vivo (`/api/cotar`) quanto na gravação autoritativa no servidor (`gerarCotacaoAction`).
- **Imutabilidade por retrato congelado (`R26`):** `src/lib/cotacao/snapshot.ts` congela em `cotacoes.retrato` os textos dos serviços, nomes de regional/tabela/categoria, faixas, participação, adicionais e adesões originais/combinadas no instante da emissão. Edições futuras feitas pelo administrador em `/configuracao` afetam apenas novas cotações.
- **Segurança em camadas e Proposta Pública sem exposição de dados privados:** RLS bloqueia 100% do acesso direto da role `anon`. A rota pública `/proposta/[codigo]` roda exclusivamente no servidor via `createSupabaseAdminClient()`, filtrando estritamente por `codigo_publico` e devolvendo apenas os dados públicos do retrato (ocultando observações internas e e-mails privados).
- **Resiliência da API FIPE:** as consultas passam por `/api/fipe` com validação Zod (`src/lib/fipe/client.ts`) e retorno degradado amigável em caso de HTTP 429 ou falha de rede, mantendo os campos de marca, modelo, ano e valor FIPE editáveis manualmente a qualquer momento.
- **Next.js 16 + Tailwind v4 + Phosphor Icons:** proteção de rotas centralizada em `src/proxy.ts` (convenção do Next.js 16), tipografia `Plus Jakarta Sans` com `tabular-nums` para valores monetários e zero ícones de emoji estruturais.
