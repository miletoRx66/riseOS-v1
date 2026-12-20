-- =============================================================================
-- RiseOS — Migration 023: Leads
--
-- Contatos que chegam pelos canais da Rise, organizados por ORIGEM:
--   formulario → cada resposta de um formulário do RiseOS vira um lead
--   site       → o site envia cada cadastro para a Edge Function lead-entrada,
--                identificado pela chave secreta da origem
--   importacao → planilha (CSV) importada pelo app
--
-- Etapas: aguardando → contactado → avaliação → recusado | convertido.
-- Converter cria um cliente no CRM do Comercial (crm_clientes), pessoa
-- física, segmento B2C, situação "qualificado", ligado ao lead.
--
-- Quem vê:       admin e quem tem acesso ao Comercial ou ao Marketing (mkt).
-- Quem trabalha: admin e gestores/membros do Comercial ou do Marketing.
-- Histórico de etapa/responsável/conversão e notas da equipe (imutáveis).
-- Idempotente.
-- =============================================================================

begin;

-- ---------------------------------------------------------------------------
-- Permissões
-- ---------------------------------------------------------------------------
create or replace function public.pode_ver_leads(p_usuario uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select p_usuario is not null and (
    is_admin(p_usuario)
    or exists (select 1 from permissoes where usuario_id = p_usuario and departamento_id in ('comercial', 'mkt')));
$$;
revoke all on function public.pode_ver_leads(uuid) from public, anon;
grant execute on function public.pode_ver_leads(uuid) to authenticated;

create or replace function public.pode_trabalhar_leads(p_usuario uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select p_usuario is not null and (
    is_admin(p_usuario)
    or exists (select 1 from permissoes where usuario_id = p_usuario
                 and departamento_id in ('comercial', 'mkt') and tipo in ('manager', 'member')));
$$;
revoke all on function public.pode_trabalhar_leads(uuid) from public, anon;
grant execute on function public.pode_trabalhar_leads(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------
create table if not exists public.lead_origens (
  id             uuid primary key default gen_random_uuid(),
  nome           text not null,
  tipo           text not null,
  formulario_id  uuid unique references public.formularios(id) on delete set null,
  chave          text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  ativa          boolean not null default true,
  total_leads    integer not null default 0,
  ultimo_lead_em timestamptz,
  criado_por     uuid references public.profiles(id) on delete set null default auth.uid(),
  criado_em      timestamptz not null default now(),
  constraint lead_origens_nome_check check (char_length(btrim(nome)) between 2 and 80),
  constraint lead_origens_tipo_check check (tipo in ('formulario', 'site', 'importacao')),
  constraint lead_origens_formulario_check check (tipo = 'formulario' or formulario_id is null),
  constraint lead_origens_chave_check check (chave ~ '^[A-Za-z0-9]{32,64}$')
);

create table if not exists public.leads (
  id                      uuid primary key default gen_random_uuid(),
  numero                  bigint generated always as identity unique,
  origem_id               uuid not null references public.lead_origens(id),
  nome                    text,
  email                   text,
  telefone                text,
  dados                   jsonb not null default '{}'::jsonb,
  etapa                   text not null default 'aguardando',
  responsavel_id          uuid references public.profiles(id) on delete set null,
  motivo_recusa           text,
  cliente_id              uuid references public.crm_clientes(id) on delete set null,
  formulario_resposta_id  uuid unique references public.formulario_respostas(id) on delete set null,
  criado_em               timestamptz not null default now(),
  atualizado_em           timestamptz not null default now(),
  convertido_em           timestamptz,
  constraint leads_etapa_check    check (etapa in ('aguardando', 'contactado', 'avaliacao', 'recusado', 'convertido')),
  constraint leads_nome_check     check (nome is null or char_length(nome) <= 160),
  constraint leads_email_check    check (email is null or (char_length(email) <= 200 and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$')),
  constraint leads_telefone_check check (telefone is null or char_length(telefone) <= 40),
  constraint leads_dados_check    check (jsonb_typeof(dados) = 'object'),
  constraint leads_motivo_check   check (motivo_recusa is null or char_length(motivo_recusa) <= 1000),
  constraint leads_contato_check  check (coalesce(nome, email, telefone) is not null)
);
create index if not exists leads_origem_idx on public.leads (origem_id, criado_em desc);
create index if not exists leads_etapa_idx  on public.leads (etapa, criado_em desc);
create index if not exists leads_email_idx  on public.leads (lower(email)) where email is not null;

create table if not exists public.lead_notas (
  id        uuid primary key default gen_random_uuid(),
  lead_id   uuid not null references public.leads(id) on delete cascade,
  autor_id  uuid not null default auth.uid() references public.profiles(id),
  conteudo  text not null,
  criado_em timestamptz not null default now(),
  constraint lead_notas_conteudo_check check (char_length(btrim(conteudo)) between 1 and 4000)
);
create index if not exists lead_notas_idx on public.lead_notas (lead_id, criado_em);

create table if not exists public.lead_eventos (
  id        uuid primary key default gen_random_uuid(),
  lead_id   uuid not null references public.leads(id) on delete cascade,
  autor_id  uuid references public.profiles(id) on delete set null,
  tipo      text not null,
  de        text,
  para      text,
  criado_em timestamptz not null default now(),
  constraint lead_eventos_tipo_check check (tipo in ('entrou', 'etapa', 'responsavel', 'convertido'))
);
create index if not exists lead_eventos_idx on public.lead_eventos (lead_id, criado_em);

-- Controle de abuso da entrada pelo site (só a Edge Function lê/grava)
create table if not exists public.lead_entradas_site (
  id        bigint generated always as identity primary key,
  origem_id uuid not null references public.lead_origens(id) on delete cascade,
  ip_hash   text not null,
  criado_em timestamptz not null default now()
);
create index if not exists lead_entradas_ip_idx     on public.lead_entradas_site (ip_hash, criado_em desc);
create index if not exists lead_entradas_origem_idx on public.lead_entradas_site (origem_id, criado_em desc);

-- ---------------------------------------------------------------------------
-- Extrai nome/e-mail/telefone de um objeto de dados livre
-- ---------------------------------------------------------------------------
create or replace function public.fn_lead_contato(p_dados jsonb)
returns table (nome text, email text, telefone text)
language sql immutable as $$
  with kv as (
    select translate(lower(btrim(k)), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc') as chave, btrim(v) as valor
    from jsonb_each_text(coalesce(p_dados, '{}'::jsonb)) as e(k, v)
    where btrim(coalesce(v, '')) <> ''
  )
  select
    left(coalesce(
      (select valor from kv where chave in ('nome', 'name', 'nome completo', 'seu nome', 'full name', 'nome e sobrenome') limit 1),
      (select valor from kv where chave ~ '(^|[^a-z])(nome|name)([^a-z]|$)' and chave !~ '(empresa|company|instituicao|fundo)' limit 1)
    ), 160),
    lower((select valor from kv where chave ~ 'e-?mail' and valor ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' limit 1)),
    left((select valor from kv where chave ~ '(telefone|celular|whats|phone|fone)' limit 1), 40);
$$;

-- ---------------------------------------------------------------------------
-- Regras dos leads
-- ---------------------------------------------------------------------------
create or replace function public.fn_leads_regras()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.etapa := 'aguardando';
    new.cliente_id := null;
    new.convertido_em := null;
    new.criado_em := now();
    new.atualizado_em := now();
    new.email := nullif(lower(btrim(coalesce(new.email, ''))), '');
    new.nome := nullif(btrim(coalesce(new.nome, '')), '');
    new.telefone := nullif(btrim(coalesce(new.telefone, '')), '');
    return new;
  end if;

  new.id := old.id;
  new.origem_id := old.origem_id;
  new.criado_em := old.criado_em;
  new.formulario_resposta_id := old.formulario_resposta_id;

  -- conversão só pela função converter_lead (que preenche cliente_id)
  if new.etapa = 'convertido' and old.etapa <> 'convertido' and new.cliente_id is null then
    raise exception 'Use "Converter em cliente" para converter o lead' using errcode = '23514';
  end if;
  if old.etapa = 'convertido' and new.etapa <> 'convertido' then
    raise exception 'Lead já convertido em cliente não muda de etapa' using errcode = '23514';
  end if;
  if new.etapa = 'recusado' and char_length(btrim(coalesce(new.motivo_recusa, ''))) = 0 then
    raise exception 'Informe o motivo da recusa' using errcode = '23514';
  end if;
  if new.responsavel_id is distinct from old.responsavel_id and new.responsavel_id is not null
     and not pode_trabalhar_leads(new.responsavel_id) then
    raise exception 'Essa pessoa não trabalha com leads' using errcode = '23514';
  end if;
  if new.etapa = 'convertido' and old.etapa <> 'convertido' then
    new.convertido_em := now();
  end if;
  new.atualizado_em := now();
  return new;
end;
$$;

drop trigger if exists trg_leads_regras on public.leads;
create trigger trg_leads_regras before insert or update on public.leads
  for each row execute function public.fn_leads_regras();

create or replace function public.fn_leads_depois()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into lead_eventos (lead_id, autor_id, tipo, para) values (new.id, auth.uid(), 'entrou', new.origem_id::text);
    update lead_origens set total_leads = total_leads + 1, ultimo_lead_em = new.criado_em where id = new.origem_id;
    return new;
  end if;
  if new.etapa is distinct from old.etapa then
    insert into lead_eventos (lead_id, autor_id, tipo, de, para)
    values (new.id, auth.uid(), case when new.etapa = 'convertido' then 'convertido' else 'etapa' end, old.etapa, new.etapa);
  end if;
  if new.responsavel_id is distinct from old.responsavel_id then
    insert into lead_eventos (lead_id, autor_id, tipo, de, para)
    values (new.id, auth.uid(), 'responsavel', old.responsavel_id::text, new.responsavel_id::text);
    if new.responsavel_id is not null and new.responsavel_id is distinct from auth.uid() then
      insert into notificacoes (usuario_id, tipo, titulo, corpo, entidade_id, entidade_tipo, link_interno)
      values (new.responsavel_id, 'lead_atribuido', 'Lead atribuído a você',
              coalesce(new.nome, new.email, new.telefone, 'Lead #' || new.numero), new.id, 'lead', '/leads?lead=' || new.id);
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_leads_depois on public.leads;
create trigger trg_leads_depois after insert or update on public.leads
  for each row execute function public.fn_leads_depois();

create or replace function public.fn_lead_registro_imutavel()
returns trigger language plpgsql as $$
begin
  raise exception 'Registros do lead não podem ser alterados' using errcode = '42501';
end;
$$;
drop trigger if exists trg_lead_notas_imutavel on public.lead_notas;
create trigger trg_lead_notas_imutavel before update on public.lead_notas
  for each row execute function public.fn_lead_registro_imutavel();
drop trigger if exists trg_lead_eventos_imutavel on public.lead_eventos;
create trigger trg_lead_eventos_imutavel before update on public.lead_eventos
  for each row execute function public.fn_lead_registro_imutavel();

create or replace function public.fn_lead_origens_regras()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    new.id := old.id;
    new.tipo := old.tipo;
    new.formulario_id := old.formulario_id;
    new.criado_por := old.criado_por;
    new.criado_em := old.criado_em;
    if pg_trigger_depth() <= 1 then
      new.total_leads := old.total_leads;
      new.ultimo_lead_em := old.ultimo_lead_em;
      if new.chave is distinct from old.chave and new.chave !~ '^[A-Za-z0-9]{32,64}$' then
        raise exception 'Chave inválida' using errcode = '23514';
      end if;
    end if;
  else
    if auth.uid() is not null then new.criado_por := auth.uid(); end if;
    new.total_leads := 0;
    new.ultimo_lead_em := null;
    if new.tipo = 'formulario' and new.formulario_id is null then
      raise exception 'Escolha o formulário' using errcode = '23514';
    end if;
    if new.tipo <> 'formulario' then new.formulario_id := null; end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_lead_origens_regras on public.lead_origens;
create trigger trg_lead_origens_regras before insert or update on public.lead_origens
  for each row execute function public.fn_lead_origens_regras();

-- ---------------------------------------------------------------------------
-- Formulário → lead (a cada resposta de um formulário ligado a uma origem)
-- ---------------------------------------------------------------------------
create or replace function public.fn_formulario_resposta_vira_lead()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_origem lead_origens%rowtype;
  v_campos jsonb;
  v_dados  jsonb := '{}'::jsonb;
  c        jsonb;
  v        jsonb;
  ct       record;
begin
  select * into v_origem from lead_origens where formulario_id = new.formulario_id and ativa;
  if not found then return new; end if;

  -- dados com o texto das perguntas como chave (legível na tela e no CSV)
  select campos into v_campos from formularios where id = new.formulario_id;
  for c in select * from jsonb_array_elements(coalesce(v_campos, '[]'::jsonb)) loop
    v := new.respostas -> (c ->> 'id');
    if v is not null then
      v_dados := v_dados || jsonb_build_object(left(c ->> 'rotulo', 120),
        case jsonb_typeof(v)
          when 'array' then to_jsonb((select string_agg(x, ', ') from jsonb_array_elements_text(v) x))
          when 'boolean' then to_jsonb(case when v::text = 'true' then 'Sim' else 'Não' end)
          else v end);
    end if;
  end loop;

  select * into ct from fn_lead_contato(v_dados);
  insert into leads (origem_id, nome, email, telefone, dados, formulario_resposta_id)
  values (v_origem.id, coalesce(new.nome, ct.nome), coalesce(new.email, ct.email), ct.telefone, v_dados, new.id)
  on conflict (formulario_resposta_id) do nothing;
  return new;
exception when check_violation then
  -- resposta sem nenhum contato: não vira lead, mas a resposta é mantida
  return new;
end;
$$;

drop trigger if exists trg_formulario_resposta_vira_lead on public.formulario_respostas;
create trigger trg_formulario_resposta_vira_lead after insert on public.formulario_respostas
  for each row execute function public.fn_formulario_resposta_vira_lead();

-- ---------------------------------------------------------------------------
-- Converter em cliente do CRM
-- ---------------------------------------------------------------------------
create or replace function public.converter_lead(p_lead uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_lead leads%rowtype;
  v_origem text;
  v_cliente uuid;
  v_notas text;
begin
  if not pode_trabalhar_leads(auth.uid()) then
    raise exception 'Você não pode converter leads' using errcode = '42501';
  end if;
  select * into v_lead from leads where id = p_lead for update;
  if not found then raise exception 'Lead não encontrado' using errcode = 'P0002'; end if;
  if v_lead.etapa = 'convertido' then raise exception 'Lead já convertido' using errcode = '23514'; end if;
  if v_lead.etapa = 'recusado' then raise exception 'Lead recusado não pode ser convertido' using errcode = '23514'; end if;

  select nome into v_origem from lead_origens where id = v_lead.origem_id;
  select 'Convertido do lead #' || v_lead.numero || ' (origem: ' || coalesce(v_origem, '—') || ').'
         || coalesce(E'\n' || string_agg(k || ': ' || v, E'\n' order by k), '')
    into v_notas
    from jsonb_each_text(v_lead.dados) as e(k, v);

  insert into crm_clientes (nome, email, telefone, status, tipo, segmento, prioridade, responsavel_id, originador_id, notas)
  values (coalesce(v_lead.nome, v_lead.email, v_lead.telefone), v_lead.email, v_lead.telefone,
          'qualificado', 'pf', 'b2c', 'media', coalesce(v_lead.responsavel_id, auth.uid()), auth.uid(), left(v_notas, 5000))
  returning id into v_cliente;

  update leads set cliente_id = v_cliente, etapa = 'convertido',
                   responsavel_id = coalesce(responsavel_id, auth.uid())
   where id = p_lead;
  return v_cliente;
end;
$$;
revoke all on function public.converter_lead(uuid) from public, anon;
grant execute on function public.converter_lead(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Importação (CSV já lido pelo app): até 2.000 linhas por vez
-- ---------------------------------------------------------------------------
create or replace function public.importar_leads(p_origem uuid, p_linhas jsonb)
returns table (importados int, ignorados int)
language plpgsql security definer set search_path = public as $$
declare
  l jsonb;
  ct record;
  v_imp int := 0;
  v_ign int := 0;
begin
  if not pode_trabalhar_leads(auth.uid()) then
    raise exception 'Você não pode importar leads' using errcode = '42501';
  end if;
  if not exists (select 1 from lead_origens where id = p_origem and ativa) then
    raise exception 'Origem inválida ou desativada' using errcode = '23514';
  end if;
  if jsonb_typeof(p_linhas) <> 'array' or jsonb_array_length(p_linhas) > 2000 then
    raise exception 'Envie de 1 a 2.000 linhas por vez' using errcode = '23514';
  end if;

  for l in select * from jsonb_array_elements(p_linhas) loop
    if jsonb_typeof(l) <> 'object' then v_ign := v_ign + 1; continue; end if;
    select * into ct from fn_lead_contato(l);
    -- sem contato ou e-mail já existente nesta origem: ignora
    if coalesce(ct.nome, ct.email, ct.telefone) is null
       or (ct.email is not null and exists (select 1 from leads where origem_id = p_origem and lower(email) = ct.email)) then
      v_ign := v_ign + 1;
      continue;
    end if;
    insert into leads (origem_id, nome, email, telefone, dados) values (p_origem, ct.nome, ct.email, ct.telefone, l);
    v_imp := v_imp + 1;
  end loop;
  return query select v_imp, v_ign;
end;
$$;
revoke all on function public.importar_leads(uuid, jsonb) from public, anon;
grant execute on function public.importar_leads(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Avisos e auditoria
-- ---------------------------------------------------------------------------
alter table public.notificacoes drop constraint if exists notificacoes_entidade_tipo_check;
alter table public.notificacoes add constraint notificacoes_entidade_tipo_check
  check (entidade_tipo = any (array['tarefa', 'canal', 'aprovacao', 'okr', 'ticket', 'solicitacao', 'formulario', 'lead']));

drop trigger if exists trg_leads_auditoria on public.leads;
create trigger trg_leads_auditoria after insert or update or delete on public.leads
  for each row execute function public.fn_auditar();
drop trigger if exists trg_lead_origens_auditoria on public.lead_origens;
create trigger trg_lead_origens_auditoria after insert or update or delete on public.lead_origens
  for each row execute function public.fn_auditar();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.lead_origens       enable row level security;
alter table public.leads              enable row level security;
alter table public.lead_notas         enable row level security;
alter table public.lead_eventos       enable row level security;
alter table public.lead_entradas_site enable row level security;

revoke all on public.lead_origens, public.leads, public.lead_notas, public.lead_eventos, public.lead_entradas_site from anon, authenticated;
grant select, insert, update on public.lead_origens to authenticated;
grant select, insert, update on public.leads        to authenticated;
grant select, insert         on public.lead_notas   to authenticated;
grant select                 on public.lead_eventos to authenticated;

drop policy if exists lead_origens_select on public.lead_origens;
create policy lead_origens_select on public.lead_origens for select to authenticated using (pode_ver_leads(auth.uid()));
drop policy if exists lead_origens_insert on public.lead_origens;
create policy lead_origens_insert on public.lead_origens for insert to authenticated with check (pode_trabalhar_leads(auth.uid()));
drop policy if exists lead_origens_update on public.lead_origens;
create policy lead_origens_update on public.lead_origens for update to authenticated
  using (pode_trabalhar_leads(auth.uid())) with check (pode_trabalhar_leads(auth.uid()));

drop policy if exists leads_select on public.leads;
create policy leads_select on public.leads for select to authenticated using (pode_ver_leads(auth.uid()));
drop policy if exists leads_insert on public.leads;
create policy leads_insert on public.leads for insert to authenticated with check (pode_trabalhar_leads(auth.uid()));
drop policy if exists leads_update on public.leads;
create policy leads_update on public.leads for update to authenticated
  using (pode_trabalhar_leads(auth.uid())) with check (pode_trabalhar_leads(auth.uid()));

drop policy if exists lead_notas_select on public.lead_notas;
create policy lead_notas_select on public.lead_notas for select to authenticated using (pode_ver_leads(auth.uid()));
drop policy if exists lead_notas_insert on public.lead_notas;
create policy lead_notas_insert on public.lead_notas for insert to authenticated
  with check (autor_id = auth.uid() and pode_trabalhar_leads(auth.uid()));

drop policy if exists lead_eventos_select on public.lead_eventos;
create policy lead_eventos_select on public.lead_eventos for select to authenticated using (pode_ver_leads(auth.uid()));

commit;
