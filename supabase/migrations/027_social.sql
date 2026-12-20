-- =============================================================================
-- RiseOS — Migration 027: Social (calendário de conteúdo)
--
-- Conteúdos das redes da Rise: campanha, data, canais, formato, objetivo,
-- andamento (roteirizando → design → design ok → agendado → publicado),
-- responsável, copy, orientações para o design, legenda e links.
--
-- Acesso: toda a empresa vê; gestores/membros do Marketing (mkt) e admins
-- criam, editam e excluem. Canais, formatos e objetivos são listas
-- configuráveis pelo Marketing (social_opcoes).
-- Métricas das redes (Metricool) ficam para uma etapa própria.
-- =============================================================================

begin;

-- ---------------------------------------------------------------------------
-- Opções configuráveis
-- ---------------------------------------------------------------------------
create table if not exists public.social_opcoes (
  id        uuid primary key default gen_random_uuid(),
  tipo      text not null,
  rotulo    text not null,
  cor       text not null default '#4ACEAD',
  ordem     integer not null default 0,
  ativo     boolean not null default true,
  criado_em timestamptz not null default now(),
  constraint social_opcoes_tipo_check   check (tipo in ('canal', 'formato', 'objetivo')),
  constraint social_opcoes_rotulo_check check (char_length(btrim(rotulo)) between 1 and 40),
  constraint social_opcoes_cor_check    check (cor ~ '^#[0-9A-Fa-f]{6}$')
);
create unique index if not exists social_opcoes_uk on public.social_opcoes (tipo, lower(btrim(rotulo)));

insert into public.social_opcoes (tipo, rotulo, cor, ordem)
select o.tipo, o.rotulo, o.cor, o.ordem
  from (values
    ('canal', 'Instagram', '#E1306C', 1), ('canal', 'LinkedIn', '#0A66C2', 2), ('canal', 'X', '#64748B', 3),
    ('canal', 'Threads', '#94A3B8', 4), ('canal', 'Comunidade', '#25D366', 5), ('canal', 'E-mail', '#60A5FA', 6),
    ('formato', 'Carrossel', '#A78BFA', 1), ('formato', 'Estático', '#60A5FA', 2),
    ('formato', 'Stories', '#E879F9', 3), ('formato', 'Reels', '#EF4444', 4),
    ('objetivo', 'Educar', '#60A5FA', 1), ('objetivo', 'Awareness', '#F59E0B', 2), ('objetivo', 'Conversão', '#16A34A', 3),
    ('objetivo', 'Engajamento', '#E879F9', 4), ('objetivo', 'Lançamento', '#EF4444', 5), ('objetivo', 'Tráfego', '#FB923C', 6)
  ) as o(tipo, rotulo, cor, ordem)
 where not exists (select 1 from public.social_opcoes);

-- ---------------------------------------------------------------------------
-- Conteúdos
-- ---------------------------------------------------------------------------
create table if not exists public.social_conteudos (
  id              uuid primary key default gen_random_uuid(),
  titulo          text not null,
  data            date not null,
  hora            time,
  canais          uuid[] not null default '{}',
  formato_id      uuid references public.social_opcoes(id) on delete set null,
  objetivo_id     uuid references public.social_opcoes(id) on delete set null,
  status          text not null default 'roteirizando',
  responsavel_id  uuid references public.profiles(id) on delete set null,
  copy            text,
  orientacoes     text,
  legenda         text,
  link_arte       text,
  link_publicacao text,
  criado_por      uuid references public.profiles(id) on delete set null default auth.uid(),
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now(),
  constraint social_conteudos_titulo_check  check (char_length(btrim(titulo)) between 2 and 160),
  constraint social_conteudos_status_check  check (status in ('roteirizando', 'design', 'design_ok', 'agendado', 'publicado')),
  constraint social_conteudos_textos_check  check (
    coalesce(char_length(copy), 0) <= 8000 and coalesce(char_length(orientacoes), 0) <= 4000
    and coalesce(char_length(legenda), 0) <= 4000),
  constraint social_conteudos_links_check   check (
    (link_arte is null or (char_length(link_arte) <= 1000 and link_arte ~* '^https?://'))
    and (link_publicacao is null or (char_length(link_publicacao) <= 1000 and link_publicacao ~* '^https?://')))
);
create index if not exists social_conteudos_data_idx on public.social_conteudos (data);

create or replace function public.fn_social_conteudos_regras()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.titulo := btrim(new.titulo);
  new.copy := nullif(btrim(coalesce(new.copy, '')), '');
  new.orientacoes := nullif(btrim(coalesce(new.orientacoes, '')), '');
  new.legenda := nullif(btrim(coalesce(new.legenda, '')), '');
  new.link_arte := nullif(btrim(coalesce(new.link_arte, '')), '');
  new.link_publicacao := nullif(btrim(coalesce(new.link_publicacao, '')), '');
  new.canais := coalesce(new.canais, '{}');
  if exists (select 1 from unnest(new.canais) c
              where not exists (select 1 from social_opcoes o where o.id = c and o.tipo = 'canal')) then
    raise exception 'Canal inválido' using errcode = '23514';
  end if;
  if new.formato_id is not null and not exists (select 1 from social_opcoes where id = new.formato_id and tipo = 'formato') then
    raise exception 'Formato inválido' using errcode = '23514';
  end if;
  if new.objetivo_id is not null and not exists (select 1 from social_opcoes where id = new.objetivo_id and tipo = 'objetivo') then
    raise exception 'Objetivo inválido' using errcode = '23514';
  end if;
  if new.responsavel_id is not null and (tg_op = 'INSERT' or new.responsavel_id is distinct from old.responsavel_id)
     and not pode_editar_departamento(new.responsavel_id, 'mkt') then
    raise exception 'Essa pessoa não faz parte do Marketing' using errcode = '23514';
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
drop trigger if exists trg_social_conteudos_regras on public.social_conteudos;
create trigger trg_social_conteudos_regras before insert or update on public.social_conteudos
  for each row execute function public.fn_social_conteudos_regras();

-- Aviso ao responsável
create or replace function public.fn_social_conteudos_depois()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.responsavel_id is not null and new.responsavel_id is distinct from auth.uid()
     and (tg_op = 'INSERT' or new.responsavel_id is distinct from old.responsavel_id) then
    insert into notificacoes (usuario_id, tipo, titulo, corpo, entidade_id, entidade_tipo, link_interno)
    values (new.responsavel_id, 'social_atribuido', 'Conteúdo atribuído a você', new.titulo, new.id, 'social',
            '/social?conteudo=' || new.id);
  end if;
  return new;
end;
$$;
drop trigger if exists trg_social_conteudos_depois on public.social_conteudos;
create trigger trg_social_conteudos_depois after insert or update on public.social_conteudos
  for each row execute function public.fn_social_conteudos_depois();

alter table public.notificacoes drop constraint if exists notificacoes_entidade_tipo_check;
alter table public.notificacoes add constraint notificacoes_entidade_tipo_check
  check (entidade_tipo = any (array['tarefa', 'canal', 'aprovacao', 'okr', 'ticket', 'solicitacao', 'formulario', 'lead', 'social']));

-- Auditoria
drop trigger if exists trg_social_conteudos_auditoria on public.social_conteudos;
create trigger trg_social_conteudos_auditoria after insert or update or delete on public.social_conteudos
  for each row execute function public.fn_auditar();
drop trigger if exists trg_social_opcoes_auditoria on public.social_opcoes;
create trigger trg_social_opcoes_auditoria after insert or update or delete on public.social_opcoes
  for each row execute function public.fn_auditar();

-- ---------------------------------------------------------------------------
-- Acesso
-- ---------------------------------------------------------------------------
alter table public.social_opcoes enable row level security;
alter table public.social_conteudos enable row level security;

drop policy if exists "social_opcoes: leitura" on public.social_opcoes;
create policy "social_opcoes: leitura" on public.social_opcoes
  for select to authenticated using (true);
drop policy if exists "social_opcoes: criação" on public.social_opcoes;
create policy "social_opcoes: criação" on public.social_opcoes
  for insert to authenticated with check (pode_editar_departamento(auth.uid(), 'mkt'));
drop policy if exists "social_opcoes: edição" on public.social_opcoes;
create policy "social_opcoes: edição" on public.social_opcoes
  for update to authenticated
  using (pode_editar_departamento(auth.uid(), 'mkt'))
  with check (pode_editar_departamento(auth.uid(), 'mkt'));
-- Opções não são excluídas: arquivar (ativo = false) mantém os conteúdos antigos.

drop policy if exists "social_conteudos: leitura" on public.social_conteudos;
create policy "social_conteudos: leitura" on public.social_conteudos
  for select to authenticated using (true);
drop policy if exists "social_conteudos: criação" on public.social_conteudos;
create policy "social_conteudos: criação" on public.social_conteudos
  for insert to authenticated with check (pode_editar_departamento(auth.uid(), 'mkt'));
drop policy if exists "social_conteudos: edição" on public.social_conteudos;
create policy "social_conteudos: edição" on public.social_conteudos
  for update to authenticated
  using (pode_editar_departamento(auth.uid(), 'mkt'))
  with check (pode_editar_departamento(auth.uid(), 'mkt'));
drop policy if exists "social_conteudos: exclusão" on public.social_conteudos;
create policy "social_conteudos: exclusão" on public.social_conteudos
  for delete to authenticated using (pode_editar_departamento(auth.uid(), 'mkt'));

commit;
