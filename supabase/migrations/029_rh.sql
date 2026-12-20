-- =============================================================================
-- RiseOS — Migration 029: RH (Fase E)
--
-- 1) rh_colaboradores: ficha de vínculo (cargo, área, gestor, regime, admissão,
--    desligamento, situação). Independe de login; vínculo opcional com o
--    usuário do RiseOS. SÓ ADMINS veem e editam.
-- 2) rh_ausencias: férias, atestado, folga, licença. Qualquer pessoa pede a
--    própria ausência; admins aprovam/recusam (ou lançam direto). A pessoa vê
--    só as próprias; admins veem todas.
-- 3) rh_registros: log de RH (ocorrências com gravidade, feedbacks e
--    reconhecimentos). Só admins; registros não são editados nem apagados.
-- Sem remuneração, pagamentos ou dados pessoais/bancários (decisão de escopo).
-- =============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Colaboradores
-- ---------------------------------------------------------------------------
create table if not exists public.rh_colaboradores (
  id              uuid primary key default gen_random_uuid(),
  nome            text not null,
  email           text,
  usuario_id      uuid unique references public.profiles(id) on delete set null,
  cargo           text,
  departamento_id text references public.departamentos(id) on delete set null,
  gestor_id       uuid references public.rh_colaboradores(id) on delete set null,
  regime          text not null default 'clt',
  admissao        date,
  desligamento    date,
  situacao        text not null default 'ativo',
  observacoes     text,
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now(),
  constraint rh_colab_nome_check      check (char_length(btrim(nome)) between 2 and 120),
  constraint rh_colab_email_check     check (email is null or (char_length(email) <= 200 and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$')),
  constraint rh_colab_cargo_check     check (cargo is null or char_length(cargo) <= 120),
  constraint rh_colab_regime_check    check (regime in ('clt', 'pj', 'estagio', 'socio', 'outro')),
  constraint rh_colab_situacao_check  check (situacao in ('ativo', 'afastado', 'desligado')),
  constraint rh_colab_deslig_check    check ((situacao = 'desligado') = (desligamento is not null)),
  constraint rh_colab_datas_check     check (admissao is null or desligamento is null or desligamento >= admissao),
  constraint rh_colab_gestor_check    check (gestor_id is null or gestor_id <> id),
  constraint rh_colab_obs_check       check (observacoes is null or char_length(observacoes) <= 4000)
);
create index if not exists rh_colab_dept_idx on public.rh_colaboradores (departamento_id);

create or replace function public.fn_rh_colaboradores_regras()
returns trigger language plpgsql as $$
begin
  new.nome := btrim(new.nome);
  new.email := nullif(lower(btrim(coalesce(new.email, ''))), '');
  new.cargo := nullif(btrim(coalesce(new.cargo, '')), '');
  new.observacoes := nullif(btrim(coalesce(new.observacoes, '')), '');
  if tg_op = 'UPDATE' then
    new.id := old.id;
    new.criado_em := old.criado_em;
  end if;
  new.atualizado_em := now();
  return new;
end;
$$;
drop trigger if exists trg_rh_colaboradores_regras on public.rh_colaboradores;
create trigger trg_rh_colaboradores_regras before insert or update on public.rh_colaboradores
  for each row execute function public.fn_rh_colaboradores_regras();

-- Cria fichas para os usuários do RiseOS que ainda não têm (nome, e-mail, cargo, área)
create or replace function public.rh_importar_usuarios()
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not is_admin(auth.uid()) then
    raise exception 'Só admins' using errcode = '42501';
  end if;
  insert into rh_colaboradores (nome, email, usuario_id, cargo, departamento_id)
  select coalesce(nullif(btrim(p.nome), ''), split_part(u.email, '@', 1)), u.email, p.id, p.cargo, p.departamento_id
    from profiles p
    join auth.users u on u.id = p.id
   where not exists (select 1 from rh_colaboradores c where c.usuario_id = p.id)
     and char_length(btrim(coalesce(nullif(btrim(p.nome), ''), split_part(u.email, '@', 1)))) >= 2;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.rh_importar_usuarios() from public, anon;
grant execute on function public.rh_importar_usuarios() to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Ausências
-- ---------------------------------------------------------------------------
create table if not exists public.rh_ausencias (
  id              uuid primary key default gen_random_uuid(),
  usuario_id      uuid references public.profiles(id) on delete set null,
  colaborador_id  uuid references public.rh_colaboradores(id),
  tipo            text not null,
  inicio          date not null,
  fim             date not null,
  observacao      text,
  status          text not null default 'pendente',
  motivo_recusa   text,
  decidido_por    uuid references public.profiles(id) on delete set null,
  decidido_em     timestamptz,
  criado_por      uuid references public.profiles(id) on delete set null default auth.uid(),
  criado_em       timestamptz not null default now(),
  constraint rh_aus_pessoa_check  check (usuario_id is not null or colaborador_id is not null),
  constraint rh_aus_tipo_check    check (tipo in ('ferias', 'atestado', 'folga', 'licenca', 'outro')),
  constraint rh_aus_status_check  check (status in ('pendente', 'aprovada', 'recusada', 'cancelada')),
  constraint rh_aus_datas_check   check (fim >= inicio and fim - inicio <= 366),
  constraint rh_aus_obs_check     check (observacao is null or char_length(observacao) <= 2000),
  constraint rh_aus_recusa_check  check (status <> 'recusada' or char_length(btrim(coalesce(motivo_recusa, ''))) > 0)
);
create index if not exists rh_aus_usuario_idx on public.rh_ausencias (usuario_id, inicio desc);
create index if not exists rh_aus_periodo_idx on public.rh_ausencias (inicio, fim);

create or replace function public.fn_rh_ausencias_regras()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_admin boolean := auth.uid() is null or is_admin(auth.uid());
begin
  new.observacao := nullif(btrim(coalesce(new.observacao, '')), '');
  if tg_op = 'INSERT' then
    new.criado_por := coalesce(auth.uid(), new.criado_por);
    new.criado_em := now();
    if not v_admin then
      -- pedido da própria pessoa: sempre pendente
      new.usuario_id := auth.uid();
      new.status := 'pendente';
      new.decidido_por := null; new.decidido_em := null; new.motivo_recusa := null;
    end if;
    -- liga à ficha de RH quando existir
    if new.colaborador_id is null and new.usuario_id is not null then
      select id into new.colaborador_id from rh_colaboradores where usuario_id = new.usuario_id;
    end if;
    if new.usuario_id is null and new.colaborador_id is not null then
      select usuario_id into new.usuario_id from rh_colaboradores where id = new.colaborador_id;
    end if;
    if v_admin and new.status in ('aprovada', 'recusada') then
      new.decidido_por := auth.uid(); new.decidido_em := now();
    end if;
    return new;
  end if;

  new.id := old.id;
  new.usuario_id := old.usuario_id;
  new.colaborador_id := coalesce(new.colaborador_id, old.colaborador_id);
  new.criado_por := old.criado_por;
  new.criado_em := old.criado_em;
  if not v_admin then
    -- a pessoa só pode cancelar o próprio pedido pendente
    if old.status <> 'pendente' or new.status <> 'cancelada'
       or new.tipo is distinct from old.tipo or new.inicio is distinct from old.inicio or new.fim is distinct from old.fim then
      raise exception 'Você só pode cancelar um pedido pendente' using errcode = '42501';
    end if;
    return new;
  end if;
  if new.status is distinct from old.status then
    if new.status in ('aprovada', 'recusada') then
      new.decidido_por := auth.uid(); new.decidido_em := now();
    end if;
    if new.status <> 'recusada' then new.motivo_recusa := null; end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_rh_ausencias_regras on public.rh_ausencias;
create trigger trg_rh_ausencias_regras before insert or update on public.rh_ausencias
  for each row execute function public.fn_rh_ausencias_regras();

-- Avisos: pedido novo → admins; decisão → quem pediu
create or replace function public.fn_rh_ausencias_avisos()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_nome text;
begin
  select coalesce((select nome from profiles where id = new.usuario_id), (select nome from rh_colaboradores where id = new.colaborador_id), 'Alguém')
    into v_nome;
  if tg_op = 'INSERT' and new.status = 'pendente' then
    insert into notificacoes (usuario_id, tipo, titulo, corpo, entidade_id, entidade_tipo, link_interno)
    select p.usuario_id, 'ausencia_solicitada', 'Pedido de ausência',
           v_nome || ' · ' || to_char(new.inicio, 'DD/MM') || ' a ' || to_char(new.fim, 'DD/MM'),
           new.id, 'ausencia', '/rh?aba=ausencias'
      from permissoes p
     where p.tipo = 'admin' and p.departamento_id is null and p.usuario_id is distinct from new.usuario_id;
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status and new.status in ('aprovada', 'recusada')
        and new.usuario_id is not null and new.usuario_id is distinct from auth.uid() then
    insert into notificacoes (usuario_id, tipo, titulo, corpo, entidade_id, entidade_tipo, link_interno)
    values (new.usuario_id, 'ausencia_decidida',
            case when new.status = 'aprovada' then 'Ausência aprovada' else 'Ausência recusada' end,
            to_char(new.inicio, 'DD/MM') || ' a ' || to_char(new.fim, 'DD/MM')
              || case when new.status = 'recusada' then ' · ' || coalesce(new.motivo_recusa, '') else '' end,
            new.id, 'ausencia', '/ausencias');
  end if;
  return new;
end;
$$;
drop trigger if exists trg_rh_ausencias_avisos on public.rh_ausencias;
create trigger trg_rh_ausencias_avisos after insert or update on public.rh_ausencias
  for each row execute function public.fn_rh_ausencias_avisos();

alter table public.notificacoes drop constraint if exists notificacoes_entidade_tipo_check;
alter table public.notificacoes add constraint notificacoes_entidade_tipo_check
  check (entidade_tipo = any (array['tarefa', 'canal', 'aprovacao', 'okr', 'ticket', 'solicitacao', 'formulario', 'lead', 'social', 'ausencia']));

-- ---------------------------------------------------------------------------
-- 3. Log de RH (imutável)
-- ---------------------------------------------------------------------------
create table if not exists public.rh_registros (
  id             uuid primary key default gen_random_uuid(),
  colaborador_id uuid not null references public.rh_colaboradores(id),
  tipo           text not null,
  categoria      text,
  gravidade      text,
  data           date not null default current_date,
  descricao      text not null,
  autor_id       uuid references public.profiles(id) on delete set null default auth.uid(),
  criado_em      timestamptz not null default now(),
  constraint rh_reg_tipo_check      check (tipo in ('ocorrencia', 'feedback', 'reconhecimento')),
  constraint rh_reg_gravidade_check check (
    (tipo = 'ocorrencia' and gravidade in ('leve', 'moderada', 'grave')) or (tipo <> 'ocorrencia' and gravidade is null)),
  constraint rh_reg_categoria_check check (categoria is null or char_length(categoria) <= 60),
  constraint rh_reg_descricao_check check (char_length(btrim(descricao)) between 3 and 4000)
);
create index if not exists rh_reg_colab_idx on public.rh_registros (colaborador_id, data desc);

create or replace function public.fn_rh_registros_insert()
returns trigger language plpgsql as $$
begin
  new.autor_id := coalesce(auth.uid(), new.autor_id);
  new.criado_em := now();
  new.descricao := btrim(new.descricao);
  return new;
end;
$$;
drop trigger if exists trg_rh_registros_insert on public.rh_registros;
create trigger trg_rh_registros_insert before insert on public.rh_registros
  for each row execute function public.fn_rh_registros_insert();

create or replace function public.fn_rh_registro_imutavel()
returns trigger language plpgsql as $$
begin
  raise exception 'Registros do log de RH não podem ser alterados' using errcode = '42501';
end;
$$;
drop trigger if exists trg_rh_registros_imutavel on public.rh_registros;
create trigger trg_rh_registros_imutavel before update on public.rh_registros
  for each row execute function public.fn_rh_registro_imutavel();

-- ---------------------------------------------------------------------------
-- Auditoria
-- ---------------------------------------------------------------------------
drop trigger if exists trg_rh_colaboradores_auditoria on public.rh_colaboradores;
create trigger trg_rh_colaboradores_auditoria after insert or update or delete on public.rh_colaboradores
  for each row execute function public.fn_auditar();
drop trigger if exists trg_rh_ausencias_auditoria on public.rh_ausencias;
create trigger trg_rh_ausencias_auditoria after insert or update or delete on public.rh_ausencias
  for each row execute function public.fn_auditar();
drop trigger if exists trg_rh_registros_auditoria on public.rh_registros;
create trigger trg_rh_registros_auditoria after insert on public.rh_registros
  for each row execute function public.fn_auditar();

-- ---------------------------------------------------------------------------
-- Acesso
-- ---------------------------------------------------------------------------
alter table public.rh_colaboradores enable row level security;
alter table public.rh_ausencias enable row level security;
alter table public.rh_registros enable row level security;

-- Ficha com ausências ou log não pode ser apagada (FK): marque como desligado.
drop policy if exists "rh_colaboradores: admins" on public.rh_colaboradores;
create policy "rh_colaboradores: admins" on public.rh_colaboradores
  for all to authenticated using (is_admin(auth.uid())) with check (is_admin(auth.uid()));

drop policy if exists "rh_ausencias: leitura" on public.rh_ausencias;
create policy "rh_ausencias: leitura" on public.rh_ausencias
  for select to authenticated using (is_admin(auth.uid()) or usuario_id = auth.uid());
drop policy if exists "rh_ausencias: criação" on public.rh_ausencias;
create policy "rh_ausencias: criação" on public.rh_ausencias
  for insert to authenticated with check (is_admin(auth.uid()) or usuario_id = auth.uid());
drop policy if exists "rh_ausencias: edição" on public.rh_ausencias;
create policy "rh_ausencias: edição" on public.rh_ausencias
  for update to authenticated
  using (is_admin(auth.uid()) or usuario_id = auth.uid())
  with check (is_admin(auth.uid()) or usuario_id = auth.uid());
-- Sem exclusão de ausências: cancelar mantém o histórico.

drop policy if exists "rh_registros: leitura" on public.rh_registros;
create policy "rh_registros: leitura" on public.rh_registros
  for select to authenticated using (is_admin(auth.uid()));
drop policy if exists "rh_registros: criação" on public.rh_registros;
create policy "rh_registros: criação" on public.rh_registros
  for insert to authenticated with check (is_admin(auth.uid()));

commit;
