-- =============================================================================
-- RiseOS — Migration 028: Roadmap
--
-- A página Roadmap cruza os projetos do Track (departamento_projetos) com
-- horizontes trimestrais calculados no app (trimestre atual, os 2 seguintes e
-- "Horizonte"). As releases com data (departamento_releases) entram sozinhas;
-- esta tabela guarda o que NÃO é release: temas, apostas e marcos.
--
-- trimestre: 'AAAA-Q1'..'AAAA-Q4', ou null = "Horizonte" (sem trimestre).
-- compromisso: comprometido | planejado | aposta.
-- Acesso: toda a empresa vê; equipe do Produto (gestor/membro) e admins editam.
-- =============================================================================

begin;

create table if not exists public.roadmap_itens (
  id            uuid primary key default gen_random_uuid(),
  projeto_id    uuid not null references public.departamento_projetos(id),
  titulo        text not null,
  descricao     text,
  modulo        text,
  trimestre     text,
  compromisso   text not null default 'planejado',
  situacao      text not null default 'aberto',
  p0            boolean not null default false,
  okr_id        uuid references public.okrs(id) on delete set null,
  ordem         integer not null default 0,
  criado_por    uuid references public.profiles(id) on delete set null default auth.uid(),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint roadmap_itens_titulo_check      check (char_length(btrim(titulo)) between 2 and 160),
  constraint roadmap_itens_descricao_check   check (descricao is null or char_length(descricao) <= 4000),
  constraint roadmap_itens_modulo_check      check (modulo is null or char_length(modulo) <= 60),
  constraint roadmap_itens_trimestre_check   check (trimestre is null or trimestre ~ '^20[0-9]{2}-Q[1-4]$'),
  constraint roadmap_itens_compromisso_check check (compromisso in ('comprometido', 'planejado', 'aposta')),
  constraint roadmap_itens_situacao_check    check (situacao in ('aberto', 'concluido', 'descartado'))
);
create index if not exists roadmap_itens_projeto_idx on public.roadmap_itens (projeto_id, trimestre);

create or replace function public.fn_roadmap_itens_regras()
returns trigger language plpgsql as $$
begin
  new.titulo := btrim(new.titulo);
  new.descricao := nullif(btrim(coalesce(new.descricao, '')), '');
  new.modulo := nullif(btrim(coalesce(new.modulo, '')), '');
  if not exists (select 1 from departamento_projetos where id = new.projeto_id and departamento_id = 'produto') then
    raise exception 'Escolha um projeto do Produto' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' then
    new.id := old.id;
    new.criado_por := old.criado_por;
    new.criado_em := old.criado_em;
  end if;
  new.atualizado_em := now();
  return new;
end;
$$;
drop trigger if exists trg_roadmap_itens_regras on public.roadmap_itens;
create trigger trg_roadmap_itens_regras before insert or update on public.roadmap_itens
  for each row execute function public.fn_roadmap_itens_regras();

drop trigger if exists trg_roadmap_itens_auditoria on public.roadmap_itens;
create trigger trg_roadmap_itens_auditoria after insert or update or delete on public.roadmap_itens
  for each row execute function public.fn_auditar();

alter table public.roadmap_itens enable row level security;

drop policy if exists "roadmap_itens: leitura" on public.roadmap_itens;
create policy "roadmap_itens: leitura" on public.roadmap_itens
  for select to authenticated using (true);
drop policy if exists "roadmap_itens: criação" on public.roadmap_itens;
create policy "roadmap_itens: criação" on public.roadmap_itens
  for insert to authenticated with check (pode_editar_departamento(auth.uid(), 'produto'));
drop policy if exists "roadmap_itens: edição" on public.roadmap_itens;
create policy "roadmap_itens: edição" on public.roadmap_itens
  for update to authenticated
  using (pode_editar_departamento(auth.uid(), 'produto'))
  with check (pode_editar_departamento(auth.uid(), 'produto'));
drop policy if exists "roadmap_itens: exclusão" on public.roadmap_itens;
create policy "roadmap_itens: exclusão" on public.roadmap_itens
  for delete to authenticated using (pode_editar_departamento(auth.uid(), 'produto'));

commit;
