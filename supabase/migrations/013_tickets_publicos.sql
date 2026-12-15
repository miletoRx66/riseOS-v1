-- =============================================================================
-- RiseOS — Migration 013: Solicitações públicas de tickets
--
-- Permite que pessoas sem conta no RiseOS (ex.: time comercial) abram
-- tickets por um link público gerado por um administrador.
--
--   tickets_links_publicos  → links com código secreto, revogáveis
--   tickets (novas colunas) → origem, solicitante, protocolo, link usado
--   tickets_anexos          → prints/PDFs enviados (bucket privado)
--   tickets_envios_publicos → registro para limitar abuso (rate limit)
--
-- O envio público é feito pela Edge Function ticket-publico (service role).
-- Nenhuma política dá acesso ao papel anon: o público não lê nada.
-- Idempotente.
-- =============================================================================

begin;

-- ─── Links públicos ─────────────────────────────────────────────────────────
create table if not exists public.tickets_links_publicos (
  id              uuid primary key default gen_random_uuid(),
  codigo          text not null unique check (length(codigo) >= 20),
  nome            text not null check (length(trim(nome)) between 1 and 80),
  departamento_id text references public.departamentos(id) on delete set null,
  ativo           boolean not null default true,
  total_envios    integer not null default 0,
  ultimo_envio_em timestamptz,
  criado_por      uuid references public.profiles(id) on delete set null,
  criado_em       timestamptz not null default now()
);

alter table public.tickets_links_publicos enable row level security;

drop policy if exists "links_publicos: admin lê"      on public.tickets_links_publicos;
drop policy if exists "links_publicos: admin cria"    on public.tickets_links_publicos;
drop policy if exists "links_publicos: admin altera"  on public.tickets_links_publicos;
drop policy if exists "links_publicos: admin exclui"  on public.tickets_links_publicos;
create policy "links_publicos: admin lê"     on public.tickets_links_publicos for select to authenticated using (is_admin(auth.uid()));
create policy "links_publicos: admin cria"   on public.tickets_links_publicos for insert to authenticated with check (is_admin(auth.uid()) and criado_por = auth.uid());
create policy "links_publicos: admin altera" on public.tickets_links_publicos for update to authenticated using (is_admin(auth.uid()));
create policy "links_publicos: admin exclui" on public.tickets_links_publicos for delete to authenticated using (is_admin(auth.uid()));

-- ─── Tickets: origem e solicitante externo ──────────────────────────────────
alter table public.tickets add column if not exists origem text not null default 'interno';
alter table public.tickets add column if not exists solicitante_nome text;
alter table public.tickets add column if not exists solicitante_email text;
alter table public.tickets add column if not exists protocolo text;
alter table public.tickets add column if not exists link_publico_id uuid
  references public.tickets_links_publicos(id) on delete set null;

alter table public.tickets drop constraint if exists tickets_origem_check;
alter table public.tickets add constraint tickets_origem_check check (origem in ('interno', 'publico'));

create unique index if not exists tickets_protocolo_key on public.tickets (protocolo) where protocolo is not null;

-- ─── Anexos ─────────────────────────────────────────────────────────────────
create table if not exists public.tickets_anexos (
  id            uuid primary key default gen_random_uuid(),
  ticket_id     uuid not null references public.tickets(id) on delete cascade,
  storage_path  text not null,
  nome          text not null,
  tipo_mime     text not null,
  tamanho_bytes integer not null,
  criado_em     timestamptz not null default now()
);
create index if not exists idx_tickets_anexos_ticket on public.tickets_anexos (ticket_id);

alter table public.tickets_anexos enable row level security;
drop policy if exists "tickets_anexos: leitura autenticada" on public.tickets_anexos;
create policy "tickets_anexos: leitura autenticada" on public.tickets_anexos
  for select to authenticated using (exists (select 1 from public.tickets t where t.id = ticket_id));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tickets-anexos', 'tickets-anexos', false, 5242880,
        array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "tickets-anexos: leitura autenticada" on storage.objects;
create policy "tickets-anexos: leitura autenticada" on storage.objects
  for select to authenticated using (bucket_id = 'tickets-anexos');

-- ─── Controle de abuso ──────────────────────────────────────────────────────
-- Só a Edge Function (service role) lê e grava; sem políticas = sem acesso
-- pela API para anon e authenticated.
create table if not exists public.tickets_envios_publicos (
  id        bigint generated always as identity primary key,
  link_id   uuid not null references public.tickets_links_publicos(id) on delete cascade,
  ip_hash   text not null,
  criado_em timestamptz not null default now()
);
create index if not exists idx_envios_publicos_ip on public.tickets_envios_publicos (ip_hash, criado_em desc);
create index if not exists idx_envios_publicos_link on public.tickets_envios_publicos (link_id, criado_em desc);
alter table public.tickets_envios_publicos enable row level security;
comment on table public.tickets_envios_publicos is
  'Rate limit do formulário público de tickets. Acesso apenas via service role (Edge Function ticket-publico).';

-- ─── Notificação de novo ticket externo ─────────────────────────────────────
create or replace function public.fn_notificar_ticket_publico()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.origem <> 'publico' then
    return new;
  end if;
  insert into notificacoes (usuario_id, tipo, titulo, corpo, entidade_id, entidade_tipo, link_interno)
  select distinct p.usuario_id,
         'ticket_publico',
         'Nova solicitação externa' || coalesce(' · ' || new.protocolo, ''),
         new.titulo || coalesce(' — ' || new.solicitante_nome, ''),
         new.id, 'ticket', '/tickets'
  from permissoes p
  where (p.tipo = 'admin' and p.departamento_id is null)
     or (new.departamento_id is not null and p.departamento_id = new.departamento_id);
  return new;
end;
$$;

drop trigger if exists trg_notificar_ticket_publico on public.tickets;
create trigger trg_notificar_ticket_publico
  after insert on public.tickets
  for each row execute function public.fn_notificar_ticket_publico();

revoke execute on function public.fn_notificar_ticket_publico() from public, anon, authenticated;

commit;
