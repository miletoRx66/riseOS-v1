-- =============================================================================
-- RiseOS — Migration 018: etapas próprias por departamento
--
-- Os 4 status gerais (planejamento, em andamento, pausado, concluído)
-- continuam sendo a base de todas as tarefas. Cada departamento pode criar
-- etapas próprias (ex.: Briefing, Revisão, QA); cada etapa pertence a um
-- status geral. Escolher a etapa ajusta o status geral automaticamente,
-- então painéis, relatórios e atrasos continuam funcionando igual.
-- Nenhuma tarefa existente é alterada (etapa começa vazia).
--
-- Quem gerencia as etapas de um departamento: admin ou gestor (manager)
-- daquele departamento. Os 4 status gerais não podem ser alterados pelo app.
-- Idempotente.
-- =============================================================================

begin;

-- ---------------------------------------------------------------------------
-- Etapa → status geral
-- ---------------------------------------------------------------------------
alter table public.status_config
  add column if not exists status_base text;

update public.status_config set status_base = case
    when eh_final then 'concluido'
    when departamento_id is null and label ilike 'planejamento' then 'planejamento'
    when departamento_id is null and label ilike 'pausado' then 'pausado'
    when label ilike any (array['briefing', 'backlog']) then 'planejamento'
    else 'em-andamento'
  end
where status_base is null;

alter table public.status_config alter column status_base set not null;

alter table public.status_config drop constraint if exists status_config_status_base_check;
alter table public.status_config add constraint status_config_status_base_check
  check (status_base in ('planejamento', 'em-andamento', 'pausado', 'concluido'));

alter table public.status_config drop constraint if exists status_config_label_check;
alter table public.status_config add constraint status_config_label_check
  check (char_length(btrim(label)) between 1 and 40);

alter table public.status_config drop constraint if exists status_config_cor_check;
alter table public.status_config add constraint status_config_cor_check
  check (cor ~ '^#[0-9A-Fa-f]{6}$');

-- ---------------------------------------------------------------------------
-- Tarefa → etapa (opcional)
-- ---------------------------------------------------------------------------
alter table public.tarefas
  add column if not exists etapa_id uuid references public.status_config(id) on delete set null;

create index if not exists tarefas_etapa_idx on public.tarefas (etapa_id) where etapa_id is not null;

-- Mantém etapa e status geral sempre coerentes
create or replace function public.fn_tarefas_etapa()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_etapa status_config%rowtype;
begin
  if new.etapa_id is null then return new; end if;

  select * into v_etapa from status_config where id = new.etapa_id;

  -- Etapa precisa ser do departamento da tarefa
  if not found or v_etapa.departamento_id is null
     or v_etapa.departamento_id is distinct from new.departamento_id then
    if tg_op = 'UPDATE' and new.etapa_id is not distinct from old.etapa_id then
      new.etapa_id := null;            -- tarefa mudou de departamento: limpa a etapa
      return new;
    end if;
    raise exception 'Esta etapa não pertence ao departamento da tarefa' using errcode = '23514';
  end if;

  if tg_op = 'INSERT' or new.etapa_id is distinct from old.etapa_id then
    new.status := v_etapa.status_base;   -- escolheu a etapa: status geral acompanha
  elsif new.status is distinct from old.status and new.status <> v_etapa.status_base then
    new.etapa_id := null;                -- mudou o status geral por fora: etapa deixa de valer
  end if;

  return new;
end;
$$;

-- Nome começa com "0" para rodar antes dos outros gatilhos (concluído em, etc.)
drop trigger if exists trg_tarefas_0_etapa on public.tarefas;
create trigger trg_tarefas_0_etapa
  before insert or update of etapa_id, status, departamento_id on public.tarefas
  for each row execute function public.fn_tarefas_etapa();

-- Se a etapa passar a pertencer a outro status geral, as tarefas nela acompanham
create or replace function public.fn_status_config_sincronizar()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status_base is distinct from old.status_base then
    update tarefas set status = new.status_base
     where etapa_id = new.id and status is distinct from new.status_base;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_status_config_sincronizar on public.status_config;
create trigger trg_status_config_sincronizar
  after update of status_base on public.status_config
  for each row execute function public.fn_status_config_sincronizar();

-- ---------------------------------------------------------------------------
-- Quem gerencia as etapas
-- ---------------------------------------------------------------------------
create or replace function public.pode_gerenciar_etapas(p_departamento text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_departamento is not null and (
    is_admin(auth.uid())
    or exists (
      select 1 from permissoes
      where usuario_id = auth.uid()
        and departamento_id = p_departamento
        and tipo = 'manager')
  );
$$;
revoke all on function public.pode_gerenciar_etapas(text) from public, anon;
grant execute on function public.pode_gerenciar_etapas(text) to authenticated;

alter table public.status_config enable row level security;
revoke all on public.status_config from anon;
grant select, insert, update, delete on public.status_config to authenticated;

drop policy if exists "status_config: escrita somente admin" on public.status_config;
drop policy if exists "status_config: update somente admin" on public.status_config;

drop policy if exists status_config_insert on public.status_config;
create policy status_config_insert on public.status_config
  for insert to authenticated
  with check (pode_gerenciar_etapas(departamento_id));

drop policy if exists status_config_update on public.status_config;
create policy status_config_update on public.status_config
  for update to authenticated
  using (pode_gerenciar_etapas(departamento_id))
  with check (pode_gerenciar_etapas(departamento_id));

drop policy if exists status_config_delete on public.status_config;
create policy status_config_delete on public.status_config
  for delete to authenticated
  using (pode_gerenciar_etapas(departamento_id));

commit;
