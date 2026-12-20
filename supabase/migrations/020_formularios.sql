-- =============================================================================
-- RiseOS — Migration 020: Formulários
--
-- Cada departamento monta formulários e recebe respostas de quem tem conta
-- (no app) e, se quiser, de pessoas de fora por um link público.
--
-- Quem monta:      admin ou gestor/membro do departamento.
-- Quem vê:         formulários abertos → todo mundo logado (para responder);
--                  todos os do departamento → quem tem acesso a ele.
-- Respostas:       só quem tem acesso ao departamento (e cada pessoa vê a
--                  própria resposta). Respostas não são editadas.
-- Validação:       feita no banco (fn_formulario_validar_respostas): campos
--                  obrigatórios, tipos, opções válidas; descarta chaves
--                  desconhecidas. Vale para o app e para o link público.
-- Link público:    Edge Function formulario-publico (service role), com
--                  limite por pessoa/dia e campo-armadilha. O papel anon não
--                  tem acesso a nenhuma tabela.
-- Exclusão:        só de formulário sem respostas (os demais são encerrados).
-- Idempotente.
-- =============================================================================

begin;

-- ---------------------------------------------------------------------------
-- Quem edita coisas de um departamento (admin ou gestor/membro)
-- ---------------------------------------------------------------------------
create or replace function public.pode_editar_departamento(p_usuario uuid, p_departamento text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_usuario is not null and p_departamento is not null and (
    is_admin(p_usuario)
    or exists (
      select 1 from permissoes
      where usuario_id = p_usuario
        and departamento_id = p_departamento
        and tipo in ('manager', 'member'))
  );
$$;
revoke all on function public.pode_editar_departamento(uuid, text) from public, anon;
grant execute on function public.pode_editar_departamento(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------
create table if not exists public.formularios (
  id                  uuid primary key default gen_random_uuid(),
  departamento_id     text not null references public.departamentos(id),
  titulo              text not null,
  descricao           text not null default '',
  campos              jsonb not null default '[]'::jsonb,
  status              text not null default 'rascunho',
  publico             boolean not null default false,
  pedir_identificacao boolean not null default true,
  avisar_respostas    boolean not null default true,
  codigo              text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  total_respostas     integer not null default 0,
  ultima_resposta_em  timestamptz,
  criado_por          uuid references public.profiles(id) on delete set null default auth.uid(),
  criado_em           timestamptz not null default now(),
  atualizado_em       timestamptz not null default now(),
  constraint formularios_titulo_check    check (char_length(btrim(titulo)) between 3 and 160),
  constraint formularios_descricao_check check (char_length(descricao) <= 2000),
  constraint formularios_status_check    check (status in ('rascunho', 'aberto', 'encerrado')),
  constraint formularios_campos_check    check (jsonb_typeof(campos) = 'array' and jsonb_array_length(campos) <= 50),
  constraint formularios_codigo_check    check (codigo ~ '^[A-Za-z0-9]{24,64}$')
);
create index if not exists formularios_departamento_idx on public.formularios (departamento_id, status);

create table if not exists public.formulario_respostas (
  id             uuid primary key default gen_random_uuid(),
  formulario_id  uuid not null references public.formularios(id) on delete cascade,
  respostas      jsonb not null,
  origem         text not null default 'interno',
  autor_id       uuid references public.profiles(id) on delete set null,
  nome           text,
  email          text,
  criado_em      timestamptz not null default now(),
  constraint formulario_respostas_origem_check check (origem in ('interno', 'publico')),
  constraint formulario_respostas_tipo_check   check (jsonb_typeof(respostas) = 'object'),
  constraint formulario_respostas_nome_check   check (nome is null or char_length(nome) <= 120),
  constraint formulario_respostas_email_check  check (email is null or (char_length(email) <= 200 and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'))
);
create index if not exists formulario_respostas_idx on public.formulario_respostas (formulario_id, criado_em desc);

-- Controle de abuso do link público (só a Edge Function lê/grava)
create table if not exists public.formularios_envios_publicos (
  id            bigint generated always as identity primary key,
  formulario_id uuid not null references public.formularios(id) on delete cascade,
  ip_hash       text not null,
  criado_em     timestamptz not null default now()
);
create index if not exists formularios_envios_ip_idx  on public.formularios_envios_publicos (ip_hash, criado_em desc);
create index if not exists formularios_envios_frm_idx on public.formularios_envios_publicos (formulario_id, criado_em desc);

-- ---------------------------------------------------------------------------
-- Estrutura dos campos
--   [{ "id": "c1", "tipo": "texto_curto", "rotulo": "Nome da empresa",
--      "obrigatorio": true, "ajuda": "...", "opcoes": ["A","B"] }]
-- ---------------------------------------------------------------------------
create or replace function public.fn_formulario_validar_campos(p_campos jsonb)
returns text
language plpgsql
immutable
as $$
declare
  c jsonb;
  v_ids text[] := '{}';
  v_tipo text;
  v_id text;
  v_opcoes jsonb;
begin
  for c in select * from jsonb_array_elements(p_campos) loop
    if jsonb_typeof(c) <> 'object' then return 'Campo inválido'; end if;
    v_id := c->>'id';
    v_tipo := c->>'tipo';
    if v_id is null or v_id !~ '^[a-z0-9_]{1,40}$' then return 'Identificador de campo inválido'; end if;
    if v_id = any(v_ids) then return 'Campos com identificador repetido'; end if;
    v_ids := v_ids || v_id;
    if v_tipo is null or v_tipo not in ('texto_curto', 'texto_longo', 'numero', 'data', 'email', 'escolha', 'multipla', 'sim_nao') then
      return 'Tipo de campo inválido';
    end if;
    if char_length(btrim(coalesce(c->>'rotulo', ''))) not between 1 and 200 then
      return 'Cada pergunta precisa de um texto (até 200 caracteres)';
    end if;
    if char_length(coalesce(c->>'ajuda', '')) > 300 then return 'Texto de ajuda muito longo'; end if;
    if v_tipo in ('escolha', 'multipla') then
      v_opcoes := c->'opcoes';
      if v_opcoes is null or jsonb_typeof(v_opcoes) <> 'array'
         or jsonb_array_length(v_opcoes) not between 1 and 30 then
        return 'Perguntas de escolha precisam de 1 a 30 opções';
      end if;
      if exists (select 1 from jsonb_array_elements(v_opcoes) o
                  where jsonb_typeof(o) <> 'string' or char_length(btrim(o #>> '{}')) not between 1 and 120) then
        return 'Opções precisam ter de 1 a 120 caracteres';
      end if;
      if (select count(distinct o #>> '{}') from jsonb_array_elements(v_opcoes) o) <> jsonb_array_length(v_opcoes) then
        return 'Opções repetidas na mesma pergunta';
      end if;
    end if;
  end loop;
  return null;
end;
$$;

-- Valida e limpa as respostas; devolve o objeto só com os campos conhecidos.
create or replace function public.fn_formulario_validar_respostas(p_campos jsonb, p_respostas jsonb)
returns jsonb
language plpgsql
immutable
as $$
declare
  c jsonb;
  v_id text;
  v_tipo text;
  v jsonb;
  v_txt text;
  v_limpo jsonb := '{}'::jsonb;
  v_vazio boolean;
begin
  for c in select * from jsonb_array_elements(p_campos) loop
    v_id := c->>'id';
    v_tipo := c->>'tipo';
    v := p_respostas->v_id;
    v_vazio := v is null or jsonb_typeof(v) = 'null'
               or (jsonb_typeof(v) = 'string' and btrim(v #>> '{}') = '')
               or (jsonb_typeof(v) = 'array' and jsonb_array_length(v) = 0);

    if v_vazio then
      if coalesce((c->>'obrigatorio')::boolean, false) then
        raise exception 'Responda: %', c->>'rotulo' using errcode = '23514';
      end if;
      continue;
    end if;

    case v_tipo
      when 'texto_curto', 'texto_longo', 'email', 'data', 'escolha' then
        if jsonb_typeof(v) <> 'string' then
          raise exception 'Resposta inválida em: %', c->>'rotulo' using errcode = '23514';
        end if;
        v_txt := btrim(v #>> '{}');
        if v_tipo = 'texto_curto' and char_length(v_txt) > 300 then
          raise exception 'Resposta muito longa em: %', c->>'rotulo' using errcode = '23514';
        elsif v_tipo = 'texto_longo' and char_length(v_txt) > 5000 then
          raise exception 'Resposta muito longa em: %', c->>'rotulo' using errcode = '23514';
        elsif v_tipo = 'email' and (char_length(v_txt) > 200 or v_txt !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$') then
          raise exception 'E-mail inválido em: %', c->>'rotulo' using errcode = '23514';
        elsif v_tipo = 'data' and v_txt !~ '^\d{4}-\d{2}-\d{2}$' then
          raise exception 'Data inválida em: %', c->>'rotulo' using errcode = '23514';
        elsif v_tipo = 'escolha' and not (c->'opcoes') ? v_txt then
          raise exception 'Opção inválida em: %', c->>'rotulo' using errcode = '23514';
        end if;
        if v_tipo = 'data' then
          begin
            perform v_txt::date;
          exception when others then
            raise exception 'Data inválida em: %', c->>'rotulo' using errcode = '23514';
          end;
        end if;
        v_limpo := v_limpo || jsonb_build_object(v_id, v_txt);
      when 'numero' then
        if jsonb_typeof(v) = 'number' then
          v_limpo := v_limpo || jsonb_build_object(v_id, v);
        elsif jsonb_typeof(v) = 'string' and replace(btrim(v #>> '{}'), ',', '.') ~ '^-?\d{1,15}(\.\d{1,6})?$' then
          v_limpo := v_limpo || jsonb_build_object(v_id, replace(btrim(v #>> '{}'), ',', '.')::numeric);
        else
          raise exception 'Número inválido em: %', c->>'rotulo' using errcode = '23514';
        end if;
      when 'sim_nao' then
        if jsonb_typeof(v) <> 'boolean' then
          raise exception 'Resposta inválida em: %', c->>'rotulo' using errcode = '23514';
        end if;
        v_limpo := v_limpo || jsonb_build_object(v_id, v);
      when 'multipla' then
        if jsonb_typeof(v) <> 'array'
           or exists (select 1 from jsonb_array_elements(v) o
                       where jsonb_typeof(o) <> 'string' or not (c->'opcoes') ? (o #>> '{}')) then
          raise exception 'Opção inválida em: %', c->>'rotulo' using errcode = '23514';
        end if;
        v_limpo := v_limpo || jsonb_build_object(v_id,
          (select coalesce(jsonb_agg(distinct o), '[]'::jsonb) from jsonb_array_elements(v) o));
      else
        null;
    end case;
  end loop;
  return v_limpo;
end;
$$;

-- ---------------------------------------------------------------------------
-- Regras dos formulários
-- ---------------------------------------------------------------------------
create or replace function public.fn_formularios_regras()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_erro text;
begin
  v_erro := fn_formulario_validar_campos(new.campos);
  if v_erro is not null then
    raise exception '%', v_erro using errcode = '23514';
  end if;

  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.criado_por := auth.uid(); end if;
    new.total_respostas := 0;
    new.ultima_resposta_em := null;
    new.criado_em := now();
  else
    new.id := old.id;
    new.codigo := old.codigo;
    new.criado_por := old.criado_por;
    new.criado_em := old.criado_em;
    -- contadores só mudam pelo gatilho das respostas
    if pg_trigger_depth() <= 1 then
      new.total_respostas := old.total_respostas;
      new.ultima_resposta_em := old.ultima_resposta_em;
    end if;
    -- mudar de departamento exige poder editar o novo
    if new.departamento_id is distinct from old.departamento_id
       and auth.uid() is not null
       and not pode_editar_departamento(auth.uid(), new.departamento_id) then
      raise exception 'Você não pode mover o formulário para essa área' using errcode = '42501';
    end if;
  end if;

  if new.status = 'aberto' and jsonb_array_length(new.campos) = 0 then
    raise exception 'Adicione pelo menos uma pergunta antes de abrir o formulário' using errcode = '23514';
  end if;

  new.atualizado_em := now();
  return new;
end;
$$;

drop trigger if exists trg_formularios_regras on public.formularios;
create trigger trg_formularios_regras
  before insert or update on public.formularios
  for each row execute function public.fn_formularios_regras();

create or replace function public.fn_formularios_antes_excluir()
returns trigger
language plpgsql
as $$
begin
  if exists (select 1 from formulario_respostas where formulario_id = old.id) then
    raise exception 'Este formulário já tem respostas. Encerre-o em vez de excluir.' using errcode = '23503';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_formularios_antes_excluir on public.formularios;
create trigger trg_formularios_antes_excluir
  before delete on public.formularios
  for each row execute function public.fn_formularios_antes_excluir();

-- ---------------------------------------------------------------------------
-- Regras das respostas
-- ---------------------------------------------------------------------------
create or replace function public.fn_formulario_respostas_regras()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_frm formularios%rowtype;
begin
  select * into v_frm from formularios where id = new.formulario_id;
  if not found or v_frm.status <> 'aberto' then
    raise exception 'Este formulário não está recebendo respostas' using errcode = '23514';
  end if;

  if auth.uid() is not null then
    -- Pelo app: sempre interno, autor é quem está logado
    new.origem   := 'interno';
    new.autor_id := auth.uid();
    select nome into new.nome from profiles where id = auth.uid();
    new.email    := null;
  else
    -- Pela Edge Function (service role): sempre público e só se o link estiver ligado
    if not v_frm.publico then
      raise exception 'Este formulário não aceita respostas externas' using errcode = '42501';
    end if;
    new.origem   := 'publico';
    new.autor_id := null;
    new.nome     := nullif(btrim(coalesce(new.nome, '')), '');
    new.email    := nullif(lower(btrim(coalesce(new.email, ''))), '');
    if v_frm.pedir_identificacao and (new.nome is null or new.email is null) then
      raise exception 'Informe seu nome e e-mail' using errcode = '23514';
    end if;
  end if;

  new.respostas := fn_formulario_validar_respostas(v_frm.campos, new.respostas);
  new.criado_em := now();
  return new;
end;
$$;

drop trigger if exists trg_formulario_respostas_regras on public.formulario_respostas;
create trigger trg_formulario_respostas_regras
  before insert on public.formulario_respostas
  for each row execute function public.fn_formulario_respostas_regras();

create or replace function public.fn_formulario_respostas_imutavel()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Respostas não podem ser alteradas' using errcode = '42501';
end;
$$;

drop trigger if exists trg_formulario_respostas_imutavel on public.formulario_respostas;
create trigger trg_formulario_respostas_imutavel
  before update on public.formulario_respostas
  for each row execute function public.fn_formulario_respostas_imutavel();

-- Contador + aviso a quem criou
alter table public.notificacoes drop constraint if exists notificacoes_entidade_tipo_check;
alter table public.notificacoes add constraint notificacoes_entidade_tipo_check
  check (entidade_tipo = any (array['tarefa', 'canal', 'aprovacao', 'okr', 'ticket', 'solicitacao', 'formulario']));

create or replace function public.fn_formulario_respostas_depois()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_frm formularios%rowtype;
begin
  update formularios
     set total_respostas = total_respostas + 1,
         ultima_resposta_em = new.criado_em
   where id = new.formulario_id
  returning * into v_frm;

  if v_frm.avisar_respostas and v_frm.criado_por is not null
     and v_frm.criado_por is distinct from new.autor_id
     and exists (select 1 from profiles where id = v_frm.criado_por) then
    insert into notificacoes (usuario_id, tipo, titulo, corpo, entidade_id, entidade_tipo, link_interno)
    values (v_frm.criado_por, 'formulario_resposta',
            'Nova resposta em ' || v_frm.titulo,
            coalesce(new.nome, 'Resposta anônima') || case when new.origem = 'publico' then ' · link público' else '' end,
            v_frm.id, 'formulario', '/formularios/' || v_frm.id || '?aba=respostas');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_formulario_respostas_depois on public.formulario_respostas;
create trigger trg_formulario_respostas_depois
  after insert on public.formulario_respostas
  for each row execute function public.fn_formulario_respostas_depois();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.formularios                 enable row level security;
alter table public.formulario_respostas        enable row level security;
alter table public.formularios_envios_publicos enable row level security;

revoke all on public.formularios, public.formulario_respostas, public.formularios_envios_publicos from anon;
revoke all on public.formularios, public.formulario_respostas, public.formularios_envios_publicos from authenticated;
grant select, insert, update, delete on public.formularios          to authenticated;
grant select, insert                 on public.formulario_respostas to authenticated;
-- formularios_envios_publicos: sem grants (só service role)

drop policy if exists formularios_select on public.formularios;
create policy formularios_select on public.formularios
  for select to authenticated
  using (status = 'aberto' or has_dept_access(auth.uid(), departamento_id));

drop policy if exists formularios_insert on public.formularios;
create policy formularios_insert on public.formularios
  for insert to authenticated
  with check (pode_editar_departamento(auth.uid(), departamento_id));

drop policy if exists formularios_update on public.formularios;
create policy formularios_update on public.formularios
  for update to authenticated
  using (pode_editar_departamento(auth.uid(), departamento_id))
  with check (true);  -- troca de área validada em fn_formularios_regras

drop policy if exists formularios_delete on public.formularios;
create policy formularios_delete on public.formularios
  for delete to authenticated
  using (pode_editar_departamento(auth.uid(), departamento_id));

drop policy if exists formulario_respostas_select on public.formulario_respostas;
create policy formulario_respostas_select on public.formulario_respostas
  for select to authenticated
  using (autor_id = auth.uid()
         or exists (select 1 from formularios f
                     where f.id = formulario_id and has_dept_access(auth.uid(), f.departamento_id)));

drop policy if exists formulario_respostas_insert on public.formulario_respostas;
create policy formulario_respostas_insert on public.formulario_respostas
  for insert to authenticated
  with check (autor_id = auth.uid());

commit;
