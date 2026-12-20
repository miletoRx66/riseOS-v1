-- =============================================================================
-- RiseOS — Migration 024: Leads › destino da conversão + admin reabre lead
--
-- 1) Converter passa a pedir o DESTINO no Comercial:
--      carteira_assessores → cliente em Comercial & Assessores › Carteira (crm_clientes)
--      assessores          → parceiro no Pipeline de distribuição (pipeline_parceiros)
--      infraestrutura      → parceiro na trilha Infraestrutura
--      fidc_like           → parceiro na trilha FIDC Like
--    Nas trilhas de pipeline o lead entra "Em Conversa", com o contato do
--    lead como ponto focal (pipeline_contatos).
-- 2) Admin pode mudar a etapa livremente, inclusive desfazer uma conversão
--    (o lead volta a ficar aberto; o que foi criado no Comercial é mantido
--    e pode ser removido por lá).
-- =============================================================================

begin;

alter table public.leads
  add column if not exists destino     text,
  add column if not exists parceiro_id uuid references public.pipeline_parceiros(id) on delete set null;

alter table public.leads drop constraint if exists leads_destino_check;
alter table public.leads add constraint leads_destino_check
  check (destino is null or destino in ('carteira_assessores', 'assessores', 'infraestrutura', 'fidc_like'));

-- Lead já convertido antes desta versão foi para a carteira de assessores
update public.leads set destino = 'carteira_assessores'
 where etapa = 'convertido' and cliente_id is not null and destino is null;

-- ---------------------------------------------------------------------------
-- Regras: admin muda etapa livremente e pode desfazer a conversão
-- ---------------------------------------------------------------------------
create or replace function public.fn_leads_regras()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_admin boolean := auth.uid() is null or is_admin(auth.uid());
begin
  if tg_op = 'INSERT' then
    new.etapa := 'aguardando';
    new.cliente_id := null;
    new.parceiro_id := null;
    new.destino := null;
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

  -- conversão só pela função converter_lead (que preenche o destino)
  if new.etapa = 'convertido' and old.etapa <> 'convertido' and new.destino is null then
    raise exception 'Use "Converter" para converter o lead' using errcode = '23514';
  end if;
  if old.etapa = 'convertido' and new.etapa <> 'convertido' then
    if not v_admin then
      raise exception 'Só um admin pode reabrir um lead convertido' using errcode = '23514';
    end if;
    -- desfaz a conversão (o registro criado no Comercial continua lá)
    new.cliente_id := null;
    new.parceiro_id := null;
    new.destino := null;
    new.convertido_em := null;
  end if;
  if new.etapa = 'convertido' and old.etapa = 'convertido' then
    new.cliente_id := old.cliente_id;
    new.parceiro_id := old.parceiro_id;
    new.destino := old.destino;
    new.convertido_em := old.convertido_em;
  end if;
  if new.etapa = 'recusado' and char_length(btrim(coalesce(new.motivo_recusa, ''))) = 0 then
    raise exception 'Informe o motivo da recusa' using errcode = '23514';
  end if;
  if new.etapa <> 'recusado' then
    new.motivo_recusa := null;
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

-- ---------------------------------------------------------------------------
-- Converter com destino
-- ---------------------------------------------------------------------------
drop function if exists public.converter_lead(uuid);

create or replace function public.converter_lead(
  p_lead uuid,
  p_destino text,
  p_produto text default null,
  p_classificacao text default null
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_lead leads%rowtype;
  v_origem text;
  v_nome text;
  v_notas text;
  v_resp uuid;
  v_resp_nome text;
  v_id uuid;
  v_classif text;
begin
  if not pode_trabalhar_leads(auth.uid()) then
    raise exception 'Você não pode converter leads' using errcode = '42501';
  end if;
  if p_destino is null or p_destino not in ('carteira_assessores', 'assessores', 'infraestrutura', 'fidc_like') then
    raise exception 'Escolha para onde o lead vai no Comercial' using errcode = '23514';
  end if;

  select * into v_lead from leads where id = p_lead for update;
  if not found then raise exception 'Lead não encontrado' using errcode = 'P0002'; end if;
  if v_lead.etapa = 'convertido' then raise exception 'Lead já convertido' using errcode = '23514'; end if;
  if v_lead.etapa = 'recusado' then raise exception 'Lead recusado não pode ser convertido' using errcode = '23514'; end if;

  select nome into v_origem from lead_origens where id = v_lead.origem_id;
  v_nome := coalesce(v_lead.nome, v_lead.email, v_lead.telefone);
  v_resp := coalesce(v_lead.responsavel_id, auth.uid());
  select nome into v_resp_nome from profiles where id = v_resp;
  select 'Convertido do lead #' || v_lead.numero || ' (origem: ' || coalesce(v_origem, '—') || ').'
         || coalesce(E'\n' || string_agg(k || ': ' || v, E'\n' order by k), '')
    into v_notas
    from jsonb_each_text(v_lead.dados) as e(k, v);

  if p_destino = 'carteira_assessores' then
    insert into crm_clientes (nome, email, telefone, status, tipo, segmento, prioridade, responsavel_id, originador_id, notas)
    values (v_nome, v_lead.email, v_lead.telefone,
            'qualificado', 'pf', 'b2c', 'media', v_resp, auth.uid(), left(v_notas, 5000))
    returning id into v_id;

    update leads set cliente_id = v_id, destino = p_destino, etapa = 'convertido', responsavel_id = v_resp
     where id = p_lead;
  else
    v_classif := coalesce(nullif(p_classificacao, ''),
                          case p_destino when 'assessores' then 'distribuidor'
                                         when 'fidc_like' then 'infra_outros'
                                         else 'originador' end);
    if v_classif not in ('originador', 'distribuidor', 'infra_outros') then
      raise exception 'Classificação inválida' using errcode = '23514';
    end if;

    insert into pipeline_parceiros (parceiro, produto, classificacao, trilha, status, responsavel_nome,
                                    data_inicial, observacoes, ordem)
    values (left(v_nome, 200),
            left(coalesce(nullif(btrim(p_produto), ''), v_origem, 'A definir'), 200),
            v_classif, p_destino, 'conversa', v_resp_nome, current_date, left(v_notas, 5000),
            coalesce((select max(ordem) + 1 from pipeline_parceiros where trilha = p_destino), 0))
    returning id into v_id;

    insert into pipeline_contatos (parceiro_id, nome, telefone, email, decisor)
    values (v_id, v_nome, v_lead.telefone, v_lead.email, true);

    update leads set parceiro_id = v_id, destino = p_destino, etapa = 'convertido', responsavel_id = v_resp
     where id = p_lead;
  end if;

  return v_id;
end;
$$;
revoke all on function public.converter_lead(uuid, text, text, text) from public, anon;
grant execute on function public.converter_lead(uuid, text, text, text) to authenticated;

commit;
