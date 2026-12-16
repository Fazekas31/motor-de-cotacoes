-- Veloce Protecao Veicular - Schema inicial e RLS

create extension if not exists pgcrypto;

create table if not exists public.regionais (
  id text primary key,
  nome text not null,
  ufs text[] not null default '{}'
);

create table if not exists public.bases (
  id text primary key,
  nome text not null,
  publico text not null default 'interno',
  regionais text[] not null default '{}'
);

create table if not exists public.categorias (
  id text primary key,
  nome text not null,
  tipo_veiculo text not null,
  desempate int not null
);

create table if not exists public.servicos (
  id text primary key,
  nome text not null,
  tipo text not null,
  descricao text
);

create table if not exists public.adicionais (
  id text primary key,
  nome text not null,
  preco_centavos int not null check (preco_centavos >= 0),
  conflita_com text[] not null default '{}'
);

create table if not exists public.planos (
  id text primary key,
  nome text not null,
  descricao text not null default '',
  tipo_veiculo text not null,
  ordem int not null default 10,
  regionais text[] not null default '{}',
  composicao jsonb not null default '{}'::jsonb
);

create table if not exists public.tabelas_preco (
  id text primary key,
  regional text not null references public.regionais(id) on delete restrict,
  nome text not null,
  vigente_de date not null,
  vigente_ate date,
  adesao_padrao_centavos int not null check (adesao_padrao_centavos >= 0),
  lista_de_veiculos text not null,
  teto_centavos jsonb not null default '{}'::jsonb,
  faixas jsonb not null default '[]'::jsonb
);

create table if not exists public.listas_veiculos (
  lista_id text not null,
  categoria text not null,
  marca text not null,
  ano_minimo int,
  familias text[] not null default '{}',
  versoes text[] not null default '{}',
  primary key (lista_id, categoria, marca)
);

create index if not exists idx_listas_veiculos_lista_id on public.listas_veiculos (lista_id);

create table if not exists public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null,
  email text not null unique,
  whatsapp text not null default '',
  role text not null check (role in ('administrador', 'vendedor')),
  base_id text references public.bases(id),
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.negociacoes (
  id uuid primary key default gen_random_uuid(),
  etapa text not null default 'novo_lead' check (etapa in ('novo_lead', 'cotacao', 'em_negociacao', 'venda', 'perdida')),
  cliente_nome text not null,
  cliente_celular text not null,
  cliente_email text not null default '',
  veiculo_placa text not null default '',
  veiculo_tipo text not null check (veiculo_tipo in ('carro', 'moto', 'caminhao')),
  veiculo_marca text not null,
  veiculo_modelo text not null,
  veiculo_ano int,
  veiculo_fipe_centavos int not null check (veiculo_fipe_centavos >= 0),
  veiculo_uf text not null default '',
  vendedor_id uuid references public.perfis(id),
  base_id text references public.bases(id),
  observacoes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_negociacoes_etapa on public.negociacoes (etapa);

create table if not exists public.cotacoes (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  codigo_publico text not null unique,
  negociacao_id uuid references public.negociacoes(id) on delete cascade,
  vendedor_id uuid references public.perfis(id),
  status text not null check (status in ('ok', 'fora_da_tabela')),
  data_cotacao date not null,
  valida_ate date,
  regional_id text,
  tabela_id text,
  categoria_id text,
  motivo_fora_tabela text,
  plano_escolhido text,
  mensalidade_final_centavos int,
  adesao_original_centavos int,
  adesao_final_centavos int,
  participacao_centavos int,
  retrato jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_cotacoes_negociacao_id on public.cotacoes (negociacao_id);
create index if not exists idx_cotacoes_codigo_publico on public.cotacoes (codigo_publico);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_negociacoes_updated_at on public.negociacoes;
create trigger trg_negociacoes_updated_at
before update on public.negociacoes
for each row
execute function public.set_updated_at();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.perfis
    where id = auth.uid()
      and role = 'administrador'
      and ativo = true
  );
$$;

-- Habilita RLS em todas as tabelas (anonimo nao acessa nada diretamente)
alter table public.regionais enable row level security;
alter table public.bases enable row level security;
alter table public.categorias enable row level security;
alter table public.servicos enable row level security;
alter table public.adicionais enable row level security;
alter table public.planos enable row level security;
alter table public.tabelas_preco enable row level security;
alter table public.listas_veiculos enable row level security;
alter table public.perfis enable row level security;
alter table public.negociacoes enable row level security;
alter table public.cotacoes enable row level security;

-- Catalogo: leitura para autenticados, escrita apenas administrador
drop policy if exists regionais_select_auth on public.regionais;
create policy regionais_select_auth on public.regionais for select to authenticated using (true);
drop policy if exists regionais_admin_all on public.regionais;
create policy regionais_admin_all on public.regionais for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists bases_select_auth on public.bases;
create policy bases_select_auth on public.bases for select to authenticated using (true);
drop policy if exists bases_admin_all on public.bases;
create policy bases_admin_all on public.bases for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists categorias_select_auth on public.categorias;
create policy categorias_select_auth on public.categorias for select to authenticated using (true);
drop policy if exists categorias_admin_all on public.categorias;
create policy categorias_admin_all on public.categorias for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists servicos_select_auth on public.servicos;
create policy servicos_select_auth on public.servicos for select to authenticated using (true);
drop policy if exists servicos_admin_all on public.servicos;
create policy servicos_admin_all on public.servicos for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists adicionais_select_auth on public.adicionais;
create policy adicionais_select_auth on public.adicionais for select to authenticated using (true);
drop policy if exists adicionais_admin_all on public.adicionais;
create policy adicionais_admin_all on public.adicionais for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists planos_select_auth on public.planos;
create policy planos_select_auth on public.planos for select to authenticated using (true);
drop policy if exists planos_admin_all on public.planos;
create policy planos_admin_all on public.planos for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists tabelas_preco_select_auth on public.tabelas_preco;
create policy tabelas_preco_select_auth on public.tabelas_preco for select to authenticated using (true);
drop policy if exists tabelas_preco_admin_all on public.tabelas_preco;
create policy tabelas_preco_admin_all on public.tabelas_preco for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists listas_veiculos_select_auth on public.listas_veiculos;
create policy listas_veiculos_select_auth on public.listas_veiculos for select to authenticated using (true);
drop policy if exists listas_veiculos_admin_all on public.listas_veiculos;
create policy listas_veiculos_admin_all on public.listas_veiculos for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Perfis: leitura para autenticados, escrita apenas administrador
drop policy if exists perfis_select_auth on public.perfis;
create policy perfis_select_auth on public.perfis for select to authenticated using (true);
drop policy if exists perfis_admin_all on public.perfis;
create policy perfis_admin_all on public.perfis for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Negociacoes: leitura/insercao/atualizacao para autenticados, exclusao apenas administrador
drop policy if exists negociacoes_select_auth on public.negociacoes;
create policy negociacoes_select_auth on public.negociacoes for select to authenticated using (true);
drop policy if exists negociacoes_insert_auth on public.negociacoes;
create policy negociacoes_insert_auth on public.negociacoes for insert to authenticated with check (true);
drop policy if exists negociacoes_update_auth on public.negociacoes;
create policy negociacoes_update_auth on public.negociacoes for update to authenticated using (true) with check (true);
drop policy if exists negociacoes_delete_admin on public.negociacoes;
create policy negociacoes_delete_admin on public.negociacoes for delete to authenticated using (public.is_admin());

-- Cotacoes: leitura/insercao/atualizacao para autenticados
drop policy if exists cotacoes_select_auth on public.cotacoes;
create policy cotacoes_select_auth on public.cotacoes for select to authenticated using (true);
drop policy if exists cotacoes_insert_auth on public.cotacoes;
create policy cotacoes_insert_auth on public.cotacoes for insert to authenticated with check (true);
drop policy if exists cotacoes_update_auth on public.cotacoes;
create policy cotacoes_update_auth on public.cotacoes for update to authenticated using (true) with check (true);
