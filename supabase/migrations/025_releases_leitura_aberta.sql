-- =============================================================================
-- RiseOS — Migration 025: Projetos e releases do departamento + leitura aberta
--
-- 1) departamentos.leitura_aberta: quando ligado, TODA a empresa vê a página
--    do departamento em modo leitura (tarefas de visibilidade "departamento",
--    comentários, OKRs e key results). Só gestores/membros da área e admins
--    editam. Tarefas pessoais continuam só de quem criou. Produto começa aberto.
-- 2) departamento_projetos: projetos do departamento (espelho dos projetos do
--    Hous3 Track). Produto começa com os 6 projetos ativos do Track.
-- 3) departamento_releases: release de um projeto, com número/versão (único
--    no projeto), módulo, marca P0, OKR ligado, andamento e datas.
-- =============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Leitura aberta
-- ---------------------------------------------------------------------------
alter table public.departamentos
  add column if not exists leitura_aberta boolean not null default false;

update public.departamentos set leitura_aberta = true where id = 'produto';

create or replace function public.pode_ler_departamento(p_usuario uuid, p_departamento text)
returns boolean language sql stable security definer set search_path = public as $$
  select p_usuario is not null and (
    has_dept_access(p_usuario, p_departamento)
    or exists (select 1 from departamentos where id = p_departamento and leitura_aberta));
$$;
revoke all on function public.pode_ler_departamento(uuid, text) from public, anon;
grant execute on function public.pode_ler_departamento(uuid, text) to authenticated;

drop policy if exists "tarefas: leitura por visibilidade" on public.tarefas;
create policy "tarefas: leitura por visibilidade" on public.tarefas
  for select to authenticated
  using ((not deletado) and (
    visibilidade = 'publica'
    or (visibilidade = 'departamento' and pode_ler_departamento(auth.uid(), departamento_id))
    or (visibilidade = 'pessoal' and criado_por = auth.uid())
    or is_admin(auth.uid())));

drop policy if exists "comentarios: leitura por acesso à tarefa" on public.comentarios;
create policy "comentarios: leitura por acesso à tarefa" on public.comentarios
  for select to authenticated
  using ((not deletado) and exists (
    select 1 from tarefas t
     where t.id = comentarios.tarefa_id and not t.deletado and (
       t.visibilidade = 'publica'
       or (t.visibilidade = 'departamento' and pode_ler_departamento(auth.uid(), t.departamento_id))
       or (t.visibilidade = 'pessoal' and t.criado_por = auth.uid())
       or is_admin(auth.uid()))));

drop policy if exists "okrs: leitura por visibilidade" on public.okrs;
create policy "okrs: leitura por visibilidade" on public.okrs
  for select to authenticated
  using ((not deletado) and (
    visibilidade = 'publica'
    or pode_ler_departamento(auth.uid(), departamento_id)
    or is_admin(auth.uid())));

drop policy if exists "key_results: leitura por acesso ao OKR pai" on public.key_results;
create policy "key_results: leitura por acesso ao OKR pai" on public.key_results
  for select to authenticated
  using (exists (
    select 1 from okrs o
     where o.id = key_results.okr_id and not o.deletado and (
       o.visibilidade = 'publica'
       or pode_ler_departamento(auth.uid(), o.departamento_id)
       or is_admin(auth.uid()))));

-- ---------------------------------------------------------------------------
-- 2. Projetos
-- ---------------------------------------------------------------------------
create table if not exists public.departamento_projetos (
  id              uuid primary key default gen_random_uuid(),
  departamento_id text not null default 'produto' references public.departamentos(id),
  nome            text not null,
  descricao       text,
  cor             text not null default '#4ACEAD',
  ordem           integer not null default 0,
  ativo           boolean not null default true,
  criado_por      uuid references public.profiles(id) on delete set null default auth.uid(),
  criado_em       timestamptz not null default now(),
  constraint departamento_projetos_nome_check      check (char_length(btrim(nome)) between 2 and 80),
  constraint departamento_projetos_descricao_check check (descricao is null or char_length(descricao) <= 300),
  constraint departamento_projetos_cor_check       check (cor ~ '^#[0-9A-Fa-f]{6}$')
);
create unique index if not exists departamento_projetos_nome_uk
  on public.departamento_projetos (departamento_id, lower(btrim(nome)));

create or replace function public.fn_departamento_projetos_regras()
returns trigger language plpgsql as $$
begin
  new.nome := btrim(new.nome);
  new.descricao := nullif(btrim(coalesce(new.descricao, '')), '');
  if tg_op = 'UPDATE' then
    new.id := old.id;
    new.departamento_id := old.departamento_id;
    new.criado_por := old.criado_por;
    new.criado_em := old.criado_em;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_departamento_projetos_regras on public.departamento_projetos;
create trigger trg_departamento_projetos_regras before insert or update on public.departamento_projetos
  for each row execute function public.fn_departamento_projetos_regras();

drop trigger if exists trg_departamento_projetos_auditoria on public.departamento_projetos;
create trigger trg_departamento_projetos_auditoria after insert or update or delete on public.departamento_projetos
  for each row execute function public.fn_auditar();

alter table public.departamento_projetos enable row level security;

drop policy if exists "projetos: leitura" on public.departamento_projetos;
create policy "projetos: leitura" on public.departamento_projetos
  for select to authenticated using (pode_ler_departamento(auth.uid(), departamento_id));
drop policy if exists "projetos: criação" on public.departamento_projetos;
create policy "projetos: criação" on public.departamento_projetos
  for insert to authenticated with check (pode_editar_departamento(auth.uid(), departamento_id));
drop policy if exists "projetos: edição" on public.departamento_projetos;
create policy "projetos: edição" on public.departamento_projetos
  for update to authenticated
  using (pode_editar_departamento(auth.uid(), departamento_id))
  with check (pode_editar_departamento(auth.uid(), departamento_id));
-- Sem exclusão: projeto é arquivado (ativo = false) para não perder o histórico.

insert into public.departamento_projetos (departamento_id, nome, descricao, cor, ordem, criado_por)
select 'produto', p.nome, p.descricao, p.cor, p.ordem, null
  from (values
    ('Apex',                       'Administração · Distribuição de fundos',               '#D97706', 1),
    ('Apex: Duplicata Escritural', 'Piloto Rise + Apex + B3',                              '#0D9488', 2),
    ('Cockpit V1',                 'Assessores · Operação B2B',                            '#7C3AED', 3),
    ('Rise Private',               'App do Investidor · Catálogo · Plataforma/V2 · Segurança', '#2563EB', 4),
    ('Rise: Módulo de Gestão',     'Gestão · DeFi · Estrutura de fundos',                  '#16A34A', 5),
    ('Pagamentos/rBRL',            'Stablecoin própria · Liquidação · Swap',               '#DB2777', 6)
  ) as p(nome, descricao, cor, ordem)
 where not exists (select 1 from public.departamento_projetos where departamento_id = 'produto');

-- ---------------------------------------------------------------------------
-- 3. Releases
-- ---------------------------------------------------------------------------
create table if not exists public.departamento_releases (
  id               uuid primary key default gen_random_uuid(),
  departamento_id  text not null default 'produto' references public.departamentos(id),
  projeto_id       uuid not null references public.departamento_projetos(id),
  versao           text,
  nome             text not null,
  modulo           text,
  descricao        text,
  p0               boolean not null default false,
  okr_id           uuid references public.okrs(id) on delete set null,
  inicio           date,
  entrega_prevista date not null,
  entrega_real     date,
  status           text not null default 'planejada',
  criado_por       uuid references public.profiles(id) on delete set null default auth.uid(),
  criado_em        timestamptz not null default now(),
  atualizado_em    timestamptz not null default now(),
  constraint departamento_releases_nome_check      check (char_length(btrim(nome)) between 2 and 160),
  constraint departamento_releases_versao_check    check (versao is null or char_length(versao) <= 20),
  constraint departamento_releases_modulo_check    check (modulo is null or char_length(modulo) <= 60),
  constraint departamento_releases_descricao_check check (descricao is null or char_length(descricao) <= 4000),
  constraint departamento_releases_status_check    check (status in ('planejada', 'em_desenvolvimento', 'entregue', 'adiada')),
  constraint departamento_releases_datas_check     check (inicio is null or inicio <= entrega_prevista),
  constraint departamento_releases_real_check      check (entrega_real is null or inicio is null or entrega_real >= inicio),
  constraint departamento_releases_entregue_check  check ((status = 'entregue') = (entrega_real is not null))
);
create index if not exists departamento_releases_idx
  on public.departamento_releases (departamento_id, entrega_prevista);
create index if not exists departamento_releases_projeto_idx
  on public.departamento_releases (projeto_id, entrega_prevista);
create unique index if not exists departamento_releases_versao_uk
  on public.departamento_releases (projeto_id, versao) where versao is not null;

create or replace function public.fn_departamento_releases_regras()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.nome := btrim(new.nome);
  new.versao := nullif(btrim(coalesce(new.versao, '')), '');
  new.modulo := nullif(btrim(coalesce(new.modulo, '')), '');
  new.descricao := nullif(btrim(coalesce(new.descricao, '')), '');
  if tg_op = 'UPDATE' then
    new.id := old.id;
    new.departamento_id := old.departamento_id;
    new.criado_por := old.criado_por;
    new.criado_em := old.criado_em;
  end if;
  -- o projeto precisa ser do mesmo departamento
  if not exists (select 1 from departamento_projetos
                  where id = new.projeto_id and departamento_id = new.departamento_id) then
    raise exception 'Projeto não pertence a este departamento' using errcode = '23514';
  end if;
  new.atualizado_em := now();
  return new;
end;
$$;
drop trigger if exists trg_departamento_releases_regras on public.departamento_releases;
create trigger trg_departamento_releases_regras before insert or update on public.departamento_releases
  for each row execute function public.fn_departamento_releases_regras();

drop trigger if exists trg_departamento_releases_auditoria on public.departamento_releases;
create trigger trg_departamento_releases_auditoria after insert or update or delete on public.departamento_releases
  for each row execute function public.fn_auditar();

alter table public.departamento_releases enable row level security;

drop policy if exists "releases: leitura" on public.departamento_releases;
create policy "releases: leitura" on public.departamento_releases
  for select to authenticated using (pode_ler_departamento(auth.uid(), departamento_id));
drop policy if exists "releases: criação" on public.departamento_releases;
create policy "releases: criação" on public.departamento_releases
  for insert to authenticated with check (pode_editar_departamento(auth.uid(), departamento_id));
drop policy if exists "releases: edição" on public.departamento_releases;
create policy "releases: edição" on public.departamento_releases
  for update to authenticated
  using (pode_editar_departamento(auth.uid(), departamento_id))
  with check (pode_editar_departamento(auth.uid(), departamento_id));
drop policy if exists "releases: exclusão" on public.departamento_releases;
create policy "releases: exclusão" on public.departamento_releases
  for delete to authenticated using (pode_editar_departamento(auth.uid(), departamento_id));

commit;
