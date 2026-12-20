-- =============================================================================
-- RiseOS — Migration 032: Cap Table (Fase F)
--
-- Acesso: só quem está na lista captable_acesso E é admin. A lista começa
-- vazia; o primeiro admin a abrir a Cap Table se autoriza e depois autoriza
-- os demais (só admins podem entrar na lista; a lista nunca fica vazia).
--
-- Modelo: as cotas de cada sócio são a SOMA dos movimentos (livro imutável):
--   emissao · rodada · transferencia · vesting (exercício) · ajuste · cancelamento.
-- Correções viram novos movimentos; nada é editado ou apagado.
-- Rodadas: preço por cota = pre-money ÷ cotas emitidas antes da rodada.
-- Vesting/ILP: outorga com cliff, prazo e frequência; exercer gera movimento.
-- Sem gatilho de auditoria geral (a Auditoria é vista por todos os admins);
-- o próprio livro de movimentos guarda quem fez e quando.
-- =============================================================================

begin;

-- ---------------------------------------------------------------------------
-- Acesso
-- ---------------------------------------------------------------------------
create table if not exists public.captable_acesso (
  usuario_id     uuid primary key references public.profiles(id) on delete cascade,
  adicionado_por uuid references public.profiles(id) on delete set null,
  criado_em      timestamptz not null default now()
);

create or replace function public.pode_ver_captable(p_usuario uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select p_usuario is not null and is_admin(p_usuario)
     and exists (select 1 from captable_acesso where usuario_id = p_usuario);
$$;
revoke all on function public.pode_ver_captable(uuid) from public, anon;
grant execute on function public.pode_ver_captable(uuid) to authenticated;

create or replace function public.captable_situacao_acesso()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'acesso', pode_ver_captable(auth.uid()),
    'admin', is_admin(auth.uid()),
    'lista_vazia', not exists (select 1 from captable_acesso));
$$;
revoke all on function public.captable_situacao_acesso() from public, anon;
grant execute on function public.captable_situacao_acesso() to authenticated;

create or replace function public.captable_autorizar(p_usuario uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin(auth.uid()) then raise exception 'Só admins' using errcode = '42501'; end if;
  if exists (select 1 from captable_acesso) and not pode_ver_captable(auth.uid()) then
    raise exception 'Só quem já tem acesso à Cap Table pode autorizar outras pessoas' using errcode = '42501';
  end if;
  if not is_admin(p_usuario) then
    raise exception 'Só admins podem ter acesso à Cap Table' using errcode = '23514';
  end if;
  insert into captable_acesso (usuario_id, adicionado_por) values (p_usuario, auth.uid())
  on conflict (usuario_id) do nothing;
end;
$$;
revoke all on function public.captable_autorizar(uuid) from public, anon;
grant execute on function public.captable_autorizar(uuid) to authenticated;

create or replace function public.captable_remover_acesso(p_usuario uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not pode_ver_captable(auth.uid()) then raise exception 'Sem acesso' using errcode = '42501'; end if;
  if (select count(*) from captable_acesso) <= 1 then
    raise exception 'A lista não pode ficar vazia' using errcode = '23514';
  end if;
  delete from captable_acesso where usuario_id = p_usuario;
end;
$$;
revoke all on function public.captable_remover_acesso(uuid) from public, anon;
grant execute on function public.captable_remover_acesso(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Configuração (linha única)
-- ---------------------------------------------------------------------------
create table if not exists public.captable_config (
  id             integer primary key default 1,
  empresa        text not null default 'Rise Finance',
  valuation      numeric(20,2) not null default 0,
  cotacao_usd    numeric(14,6) not null default 5,
  btc_usd        numeric(20,2) not null default 100000,
  atualizado_por uuid references public.profiles(id) on delete set null,
  atualizado_em  timestamptz not null default now(),
  constraint captable_config_unica check (id = 1),
  constraint captable_config_valores check (valuation >= 0 and cotacao_usd > 0 and btc_usd > 0),
  constraint captable_config_empresa check (char_length(btrim(empresa)) between 2 and 120)
);
insert into public.captable_config (id) values (1) on conflict (id) do nothing;

create or replace function public.fn_captable_config_regras()
returns trigger language plpgsql as $$
begin
  new.id := 1;
  new.atualizado_por := auth.uid();
  new.atualizado_em := now();
  return new;
end;
$$;
drop trigger if exists trg_captable_config_regras on public.captable_config;
create trigger trg_captable_config_regras before update on public.captable_config
  for each row execute function public.fn_captable_config_regras();

-- ---------------------------------------------------------------------------
-- Sócios / titulares
-- ---------------------------------------------------------------------------
create table if not exists public.captable_socios (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null,
  tipo       text not null default 'investidor',
  papel      text,
  email      text,
  observacao text,
  ativo      boolean not null default true,
  criado_por uuid references public.profiles(id) on delete set null default auth.uid(),
  criado_em  timestamptz not null default now(),
  constraint captable_socios_nome_check  check (char_length(btrim(nome)) between 2 and 120),
  constraint captable_socios_tipo_check  check (tipo in ('fundador', 'investidor', 'colaborador', 'conselheiro', 'pool', 'outro')),
  constraint captable_socios_papel_check check (papel is null or char_length(papel) <= 80),
  constraint captable_socios_email_check check (email is null or (char_length(email) <= 200 and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$')),
  constraint captable_socios_obs_check   check (observacao is null or char_length(observacao) <= 2000)
);
create unique index if not exists captable_socios_nome_uk on public.captable_socios (lower(btrim(nome)));

-- ---------------------------------------------------------------------------
-- Rodadas
-- ---------------------------------------------------------------------------
create table if not exists public.captable_rodadas (
  id             uuid primary key default gen_random_uuid(),
  nome           text not null,
  data           date not null,
  pre_money      numeric(20,2) not null,
  valor_captado  numeric(20,2) not null,
  preco_cota     numeric(24,8) not null,
  cotas_antes    numeric(20,6) not null,
  cotas_emitidas numeric(20,6) not null,
  observacao     text,
  criado_por     uuid references public.profiles(id) on delete set null default auth.uid(),
  criado_em      timestamptz not null default now(),
  constraint captable_rodadas_nome_check  check (char_length(btrim(nome)) between 2 and 80),
  constraint captable_rodadas_valores     check (pre_money > 0 and valor_captado > 0 and preco_cota > 0 and cotas_antes > 0 and cotas_emitidas > 0),
  constraint captable_rodadas_obs_check   check (observacao is null or char_length(observacao) <= 2000)
);

-- ---------------------------------------------------------------------------
-- Vesting / ILP
-- ---------------------------------------------------------------------------
create table if not exists public.captable_vesting (
  id               uuid primary key default gen_random_uuid(),
  socio_id         uuid not null references public.captable_socios(id),
  nome             text not null default 'ILP',
  cotas_outorgadas numeric(20,6) not null,
  data_outorga     date not null,
  inicio           date not null,
  meses_total      integer not null default 48,
  cliff_meses      integer not null default 12,
  frequencia       text not null default 'mensal',
  cotas_exercidas  numeric(20,6) not null default 0,
  status           text not null default 'ativo',
  observacao       text,
  criado_por       uuid references public.profiles(id) on delete set null default auth.uid(),
  criado_em        timestamptz not null default now(),
  constraint captable_vesting_nome_check   check (char_length(btrim(nome)) between 2 and 80),
  constraint captable_vesting_cotas_check  check (cotas_outorgadas > 0 and cotas_exercidas >= 0 and cotas_exercidas <= cotas_outorgadas),
  constraint captable_vesting_prazo_check  check (meses_total between 1 and 120 and cliff_meses between 0 and meses_total),
  constraint captable_vesting_freq_check   check (frequencia in ('mensal', 'trimestral', 'anual')),
  constraint captable_vesting_status_check check (status in ('ativo', 'cancelado', 'concluido')),
  constraint captable_vesting_obs_check    check (observacao is null or char_length(observacao) <= 2000)
);

-- Cotas já liberadas (vestidas) de um plano numa data. Mesmo cálculo do app.
create or replace function public.captable_vestido(p_vesting uuid, p_data date)
returns numeric language sql stable security definer set search_path = public as $$
  with v as (select * from captable_vesting where id = p_vesting and pode_ver_captable(auth.uid())),
  m as (
    select v.*,
      ((extract(year from p_data) - extract(year from v.inicio)) * 12
        + (extract(month from p_data) - extract(month from v.inicio))
        - case when extract(day from p_data) < extract(day from v.inicio) then 1 else 0 end)::int as meses,
      case v.frequencia when 'mensal' then 1 when 'trimestral' then 3 else 12 end as passo
    from v)
  select case
    when meses < cliff_meses or meses <= 0 then 0
    else round(cotas_outorgadas * least(meses_total, (meses / passo) * passo)::numeric / meses_total, 6)
  end from m;
$$;
revoke all on function public.captable_vestido(uuid, date) from public, anon;
grant execute on function public.captable_vestido(uuid, date) to authenticated;

-- cotas_exercidas só muda pelo exercício (captable_exercer)
create or replace function public.fn_captable_vesting_regras()
returns trigger language plpgsql as $$
begin
  new.nome := btrim(new.nome);
  if tg_op = 'INSERT' then
    new.cotas_exercidas := 0;
    new.status := 'ativo';
  else
    new.id := old.id; new.socio_id := old.socio_id; new.criado_por := old.criado_por; new.criado_em := old.criado_em;
    if coalesce(current_setting('captable.exercicio', true), '') <> '1' then
      new.cotas_exercidas := old.cotas_exercidas;
      if old.cotas_exercidas > 0 then
        -- depois do primeiro exercício, as condições do plano ficam travadas
        new.cotas_outorgadas := old.cotas_outorgadas; new.inicio := old.inicio;
        new.meses_total := old.meses_total; new.cliff_meses := old.cliff_meses; new.frequencia := old.frequencia;
      end if;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_captable_vesting_regras on public.captable_vesting;
create trigger trg_captable_vesting_regras before insert or update on public.captable_vesting
  for each row execute function public.fn_captable_vesting_regras();

-- ---------------------------------------------------------------------------
-- Livro de movimentos (imutável)
-- ---------------------------------------------------------------------------
create table if not exists public.captable_movimentos (
  id               bigint generated always as identity primary key,
  socio_id         uuid not null references public.captable_socios(id),
  data             date not null,
  tipo             text not null,
  cotas            numeric(20,6) not null,
  valor            numeric(20,2),
  rodada_id        uuid references public.captable_rodadas(id),
  vesting_id       uuid references public.captable_vesting(id),
  transferencia_id uuid,
  descricao        text,
  criado_por       uuid references public.profiles(id) on delete set null default auth.uid(),
  criado_em        timestamptz not null default now(),
  constraint captable_mov_tipo_check  check (tipo in ('emissao', 'rodada', 'transferencia', 'vesting', 'ajuste', 'cancelamento')),
  constraint captable_mov_cotas_check check (cotas <> 0),
  constraint captable_mov_valor_check check (valor is null or valor >= 0),
  constraint captable_mov_desc_check  check (descricao is null or char_length(descricao) <= 500)
);
create index if not exists captable_mov_socio_idx on public.captable_movimentos (socio_id, data);

create or replace function public.fn_captable_mov_insert()
returns trigger language plpgsql as $$
begin
  new.criado_por := coalesce(auth.uid(), new.criado_por);
  new.criado_em := now();
  new.descricao := nullif(btrim(coalesce(new.descricao, '')), '');
  return new;
end;
$$;
drop trigger if exists trg_captable_mov_insert on public.captable_movimentos;
create trigger trg_captable_mov_insert before insert on public.captable_movimentos
  for each row execute function public.fn_captable_mov_insert();

-- Ninguém fica com saldo negativo de cotas
create or replace function public.fn_captable_mov_saldo()
returns trigger language plpgsql as $$
begin
  if (select coalesce(sum(cotas), 0) from captable_movimentos where socio_id = new.socio_id) < 0 then
    raise exception 'O titular ficaria com saldo negativo de cotas' using errcode = '23514';
  end if;
  return null;
end;
$$;
drop trigger if exists trg_captable_mov_saldo on public.captable_movimentos;
create constraint trigger trg_captable_mov_saldo after insert on public.captable_movimentos
  deferrable initially deferred for each row execute function public.fn_captable_mov_saldo();

create or replace function public.fn_captable_imutavel()
returns trigger language plpgsql as $$
begin
  raise exception 'O livro de movimentos e as rodadas não podem ser alterados; registre um ajuste' using errcode = '42501';
end;
$$;
drop trigger if exists trg_captable_mov_imutavel on public.captable_movimentos;
create trigger trg_captable_mov_imutavel before update or delete on public.captable_movimentos
  for each row execute function public.fn_captable_imutavel();
drop trigger if exists trg_captable_rodadas_imutavel on public.captable_rodadas;
create trigger trg_captable_rodadas_imutavel before update or delete on public.captable_rodadas
  for each row execute function public.fn_captable_imutavel();

-- ---------------------------------------------------------------------------
-- Operações
-- ---------------------------------------------------------------------------
create or replace function public.captable_transferir(
  p_de uuid, p_para uuid, p_cotas numeric, p_data date, p_valor numeric default null, p_descricao text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_id uuid := gen_random_uuid();
begin
  if not pode_ver_captable(auth.uid()) then raise exception 'Sem acesso' using errcode = '42501'; end if;
  if p_de = p_para then raise exception 'Escolha titulares diferentes' using errcode = '23514'; end if;
  if p_cotas is null or p_cotas <= 0 then raise exception 'Informe as cotas' using errcode = '23514'; end if;
  insert into captable_movimentos (socio_id, data, tipo, cotas, valor, transferencia_id, descricao)
  values (p_de, p_data, 'transferencia', -p_cotas, p_valor, v_id, p_descricao),
         (p_para, p_data, 'transferencia', p_cotas, p_valor, v_id, p_descricao);
end;
$$;
revoke all on function public.captable_transferir(uuid, uuid, numeric, date, numeric, text) from public, anon;
grant execute on function public.captable_transferir(uuid, uuid, numeric, date, numeric, text) to authenticated;

-- p_alocacoes: [{"socio_id": "...", "valor": 1000000}, ...]
create or replace function public.captable_registrar_rodada(
  p_nome text, p_data date, p_pre_money numeric, p_alocacoes jsonb,
  p_observacao text default null, p_atualizar_valuation boolean default true)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_antes numeric; v_preco numeric; v_total numeric := 0; v_emitidas numeric := 0; v_id uuid; a jsonb; v_cotas numeric;
begin
  if not pode_ver_captable(auth.uid()) then raise exception 'Sem acesso' using errcode = '42501'; end if;
  if jsonb_typeof(p_alocacoes) <> 'array' or jsonb_array_length(p_alocacoes) = 0 then
    raise exception 'Informe ao menos um investidor' using errcode = '23514';
  end if;
  select coalesce(sum(cotas), 0) into v_antes from captable_movimentos;
  if v_antes <= 0 then raise exception 'Cadastre as cotas atuais antes de registrar uma rodada' using errcode = '23514'; end if;
  if p_pre_money is null or p_pre_money <= 0 then raise exception 'Informe o pre-money' using errcode = '23514'; end if;
  v_preco := p_pre_money / v_antes;
  for a in select * from jsonb_array_elements(p_alocacoes) loop
    if coalesce((a ->> 'valor')::numeric, 0) <= 0 then raise exception 'Valor inválido na alocação' using errcode = '23514'; end if;
    v_total := v_total + (a ->> 'valor')::numeric;
    v_emitidas := v_emitidas + round((a ->> 'valor')::numeric / v_preco, 6);
  end loop;

  insert into captable_rodadas (nome, data, pre_money, valor_captado, preco_cota, cotas_antes, cotas_emitidas, observacao)
  values (btrim(p_nome), p_data, p_pre_money, v_total, v_preco, v_antes, v_emitidas, nullif(btrim(coalesce(p_observacao, '')), ''))
  returning id into v_id;

  for a in select * from jsonb_array_elements(p_alocacoes) loop
    v_cotas := round((a ->> 'valor')::numeric / v_preco, 6);
    insert into captable_movimentos (socio_id, data, tipo, cotas, valor, rodada_id, descricao)
    values ((a ->> 'socio_id')::uuid, p_data, 'rodada', v_cotas, (a ->> 'valor')::numeric, v_id, btrim(p_nome));
  end loop;

  if p_atualizar_valuation then
    update captable_config set valuation = p_pre_money + v_total where id = 1;
  end if;
  return v_id;
end;
$$;
revoke all on function public.captable_registrar_rodada(text, date, numeric, jsonb, text, boolean) from public, anon;
grant execute on function public.captable_registrar_rodada(text, date, numeric, jsonb, text, boolean) to authenticated;

create or replace function public.captable_exercer(p_vesting uuid, p_cotas numeric, p_data date)
returns void language plpgsql security definer set search_path = public as $$
declare v captable_vesting%rowtype; v_disp numeric;
begin
  if not pode_ver_captable(auth.uid()) then raise exception 'Sem acesso' using errcode = '42501'; end if;
  select * into v from captable_vesting where id = p_vesting for update;
  if not found or v.status <> 'ativo' then raise exception 'Plano não está ativo' using errcode = '23514'; end if;
  v_disp := captable_vestido(p_vesting, p_data) - v.cotas_exercidas;
  if p_cotas is null or p_cotas <= 0 or p_cotas > v_disp then
    raise exception 'Só há % cotas liberadas para exercer', round(greatest(v_disp, 0), 6) using errcode = '23514';
  end if;
  perform set_config('captable.exercicio', '1', true);
  update captable_vesting
     set cotas_exercidas = cotas_exercidas + p_cotas,
         status = case when cotas_exercidas + p_cotas >= cotas_outorgadas then 'concluido' else status end
   where id = p_vesting;
  perform set_config('captable.exercicio', '', true);
  insert into captable_movimentos (socio_id, data, tipo, cotas, vesting_id, descricao)
  values (v.socio_id, p_data, 'vesting', p_cotas, p_vesting, 'Exercício · ' || v.nome);
end;
$$;
revoke all on function public.captable_exercer(uuid, numeric, date) from public, anon;
grant execute on function public.captable_exercer(uuid, numeric, date) to authenticated;

-- p_linhas: [{"nome","tipo","papel","email","cotas","data"}] — cria titulares e a emissão inicial
create or replace function public.captable_importar(p_linhas jsonb)
returns table (titulares int, movimentos int) language plpgsql security definer set search_path = public as $$
declare l jsonb; v_id uuid; v_tit int := 0; v_mov int := 0; v_cotas numeric;
begin
  if not pode_ver_captable(auth.uid()) then raise exception 'Sem acesso' using errcode = '42501'; end if;
  if jsonb_typeof(p_linhas) <> 'array' or jsonb_array_length(p_linhas) > 500 then
    raise exception 'Envie até 500 linhas' using errcode = '23514';
  end if;
  for l in select * from jsonb_array_elements(p_linhas) loop
    select id into v_id from captable_socios where lower(btrim(nome)) = lower(btrim(l ->> 'nome'));
    if v_id is null then
      insert into captable_socios (nome, tipo, papel, email)
      values (btrim(l ->> 'nome'), coalesce(nullif(l ->> 'tipo', ''), 'investidor'),
              nullif(btrim(coalesce(l ->> 'papel', '')), ''), nullif(lower(btrim(coalesce(l ->> 'email', ''))), ''))
      returning id into v_id;
      v_tit := v_tit + 1;
    end if;
    v_cotas := nullif(l ->> 'cotas', '')::numeric;
    if v_cotas is not null and v_cotas <> 0 then
      insert into captable_movimentos (socio_id, data, tipo, cotas, descricao)
      values (v_id, coalesce(nullif(l ->> 'data', '')::date, current_date), 'emissao', v_cotas, 'Importação');
      v_mov := v_mov + 1;
    end if;
  end loop;
  return query select v_tit, v_mov;
end;
$$;
revoke all on function public.captable_importar(jsonb) from public, anon;
grant execute on function public.captable_importar(jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS: tudo só para quem tem acesso
-- ---------------------------------------------------------------------------
alter table public.captable_acesso     enable row level security;
alter table public.captable_config     enable row level security;
alter table public.captable_socios     enable row level security;
alter table public.captable_rodadas    enable row level security;
alter table public.captable_vesting    enable row level security;
alter table public.captable_movimentos enable row level security;

drop policy if exists "captable_acesso: leitura" on public.captable_acesso;
create policy "captable_acesso: leitura" on public.captable_acesso
  for select to authenticated using (pode_ver_captable(auth.uid()));

drop policy if exists "captable_config: leitura" on public.captable_config;
create policy "captable_config: leitura" on public.captable_config
  for select to authenticated using (pode_ver_captable(auth.uid()));
drop policy if exists "captable_config: edição" on public.captable_config;
create policy "captable_config: edição" on public.captable_config
  for update to authenticated using (pode_ver_captable(auth.uid())) with check (pode_ver_captable(auth.uid()));

drop policy if exists "captable_socios: acesso" on public.captable_socios;
create policy "captable_socios: acesso" on public.captable_socios
  for select to authenticated using (pode_ver_captable(auth.uid()));
drop policy if exists "captable_socios: criação" on public.captable_socios;
create policy "captable_socios: criação" on public.captable_socios
  for insert to authenticated with check (pode_ver_captable(auth.uid()));
drop policy if exists "captable_socios: edição" on public.captable_socios;
create policy "captable_socios: edição" on public.captable_socios
  for update to authenticated using (pode_ver_captable(auth.uid())) with check (pode_ver_captable(auth.uid()));

drop policy if exists "captable_rodadas: leitura" on public.captable_rodadas;
create policy "captable_rodadas: leitura" on public.captable_rodadas
  for select to authenticated using (pode_ver_captable(auth.uid()));

drop policy if exists "captable_vesting: leitura" on public.captable_vesting;
create policy "captable_vesting: leitura" on public.captable_vesting
  for select to authenticated using (pode_ver_captable(auth.uid()));
drop policy if exists "captable_vesting: criação" on public.captable_vesting;
create policy "captable_vesting: criação" on public.captable_vesting
  for insert to authenticated with check (pode_ver_captable(auth.uid()));
drop policy if exists "captable_vesting: edição" on public.captable_vesting;
create policy "captable_vesting: edição" on public.captable_vesting
  for update to authenticated using (pode_ver_captable(auth.uid())) with check (pode_ver_captable(auth.uid()));

drop policy if exists "captable_movimentos: leitura" on public.captable_movimentos;
create policy "captable_movimentos: leitura" on public.captable_movimentos
  for select to authenticated using (pode_ver_captable(auth.uid()));
-- lançamentos diretos só de emissão, ajuste e cancelamento; o resto vem das funções acima
drop policy if exists "captable_movimentos: lançamento" on public.captable_movimentos;
create policy "captable_movimentos: lançamento" on public.captable_movimentos
  for insert to authenticated
  with check (pode_ver_captable(auth.uid()) and tipo in ('emissao', 'ajuste', 'cancelamento')
              and rodada_id is null and vesting_id is null and transferencia_id is null);

commit;
