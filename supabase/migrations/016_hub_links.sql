-- =============================================================================
-- RiseOS — Migration 016: atalhos do Hub editáveis
--
-- - hub_links: links do Hub saem do código e vão para o banco.
--   departamento_id nulo = link corporativo (só admin edita);
--   com departamento = atalho daquele departamento (admin, gestor ou membro
--   do departamento edita). Todos os usuários logados veem todos os links.
-- - Só aceita endereços http(s), para não virar porta de script malicioso.
-- - Carrega os 7 links que hoje estão fixos no código (só se a tabela estiver vazia).
-- Idempotente.
-- =============================================================================

begin;

create table if not exists public.hub_links (
  id              uuid primary key default gen_random_uuid(),
  nome            text not null check (char_length(btrim(nome)) between 1 and 80),
  descricao       text not null default '' check (char_length(descricao) <= 300),
  url             text check (url is null or (url ~* '^https?://[^\s]+$' and char_length(url) <= 2000)),
  icone           text not null default 'globe' check (icone ~ '^[a-z0-9-]{1,40}$'),
  cor             text not null default '#14E9BC' check (cor ~ '^#[0-9A-Fa-f]{6}$'),
  categoria       text not null default 'Geral' check (char_length(categoria) between 1 and 40),
  departamento_id text references public.departamentos(id) on delete cascade,
  ordem           integer not null default 0,
  criado_por      uuid references public.profiles(id) on delete set null default auth.uid(),
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now()
);

create index if not exists hub_links_ordem_idx on public.hub_links (departamento_id, ordem);

-- Quem pode mexer num link: admin sempre; atalho de departamento também
-- gestor/membro daquele departamento.
create or replace function public.pode_editar_hub_link(p_departamento text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select is_admin(auth.uid())
      or (p_departamento is not null and exists (
            select 1 from permissoes
            where usuario_id = auth.uid()
              and departamento_id = p_departamento
              and tipo in ('manager', 'member')));
$$;
revoke all on function public.pode_editar_hub_link(text) from public, anon;
grant execute on function public.pode_editar_hub_link(text) to authenticated;

create or replace function public.fn_hub_links_atualizado_em()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

drop trigger if exists trg_hub_links_atualizado_em on public.hub_links;
create trigger trg_hub_links_atualizado_em
  before update on public.hub_links
  for each row execute function public.fn_hub_links_atualizado_em();

alter table public.hub_links enable row level security;
revoke all on public.hub_links from anon;
grant select, insert, update, delete on public.hub_links to authenticated;

drop policy if exists hub_links_select on public.hub_links;
create policy hub_links_select on public.hub_links
  for select to authenticated using (true);

drop policy if exists hub_links_insert on public.hub_links;
create policy hub_links_insert on public.hub_links
  for insert to authenticated with check (pode_editar_hub_link(departamento_id));

drop policy if exists hub_links_update on public.hub_links;
create policy hub_links_update on public.hub_links
  for update to authenticated
  using (pode_editar_hub_link(departamento_id))
  with check (pode_editar_hub_link(departamento_id));

drop policy if exists hub_links_delete on public.hub_links;
create policy hub_links_delete on public.hub_links
  for delete to authenticated using (pode_editar_hub_link(departamento_id));

-- Links que hoje estão fixos no código
insert into public.hub_links (nome, descricao, url, icone, cor, categoria, ordem, criado_por)
select v.nome, v.descricao, v.url, v.icone, v.cor, v.categoria, v.ordem, null
from (values
  ('Cockpit', 'Painel de gestão e monitoramento da plataforma Rise Finance.',
   'https://cockpit.risefinance.com.br/', 'monitor', '#14E9BC', 'Operações', 10),
  ('Rise v2', 'Plataforma de produtos e captação de clientes da Rise Finance.',
   'https://v2.risefinance.com.br/?redirect=%2Fprodutos', 'trending-up', '#6B8AFF', 'Comercial', 20),
  ('Rise v1', 'Versão anterior da plataforma Rise Finance (acesso privado).',
   'https://private.risefinance.com.br/login', 'archive', '#f97316', 'Plataforma', 30),
  ('Site Institucional', 'Site oficial da Rise Finance com apresentação da empresa.',
   'https://www.risefinance.com.br/', 'globe', '#28d939', 'Marketing', 40),
  ('Gitbook', 'Documentação técnica, guias e base de conhecimento interna.',
   'https://rise-finance-2.gitbook.io/rise-docs-l-institucional', 'book-open', '#f59e0b', 'Produto', 50),
  ('Cap Table', 'Estrutura de capital, participações e histórico de rodadas.',
   null, 'pie-chart', '#E879F9', 'Financeiro', 60),
  ('Google Drive', 'Repositório central de documentos, apresentações e planilhas.',
   null, 'hard-drive', '#ec5d5e', 'Geral', 70)
) as v(nome, descricao, url, icone, cor, categoria, ordem)
where not exists (select 1 from public.hub_links);

commit;
