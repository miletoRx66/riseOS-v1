-- Responsável padrão por origem: lead novo sem responsável cai para a pessoa da origem
-- (formulário, site ou importação), que recebe o aviso "Lead atribuído a você".
begin;

alter table public.lead_origens
  add column if not exists responsavel_padrao_id uuid references public.profiles(id) on delete set null;

-- Só quem trabalha com leads pode ser responsável padrão
create or replace function public.fn_lead_origens_responsavel()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.responsavel_padrao_id is not null
     and (tg_op = 'INSERT' or new.responsavel_padrao_id is distinct from old.responsavel_padrao_id)
     and not pode_trabalhar_leads(new.responsavel_padrao_id) then
    raise exception 'Essa pessoa não trabalha com leads' using errcode = '23514';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_lead_origens_responsavel on public.lead_origens;
create trigger trg_lead_origens_responsavel before insert or update of responsavel_padrao_id on public.lead_origens
  for each row execute function public.fn_lead_origens_responsavel();

-- Lead novo sem responsável recebe o responsável padrão da origem
create or replace function public.fn_leads_responsavel_padrao()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_resp uuid;
begin
  if new.responsavel_id is null then
    select responsavel_padrao_id into v_resp from lead_origens where id = new.origem_id;
    if v_resp is not null and pode_trabalhar_leads(v_resp) then
      new.responsavel_id := v_resp;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_leads_0_responsavel_padrao on public.leads;
create trigger trg_leads_0_responsavel_padrao before insert on public.leads
  for each row execute function public.fn_leads_responsavel_padrao();

-- Histórico e aviso também quando o lead já entra com responsável
create or replace function public.fn_leads_depois()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into lead_eventos (lead_id, autor_id, tipo, para) values (new.id, auth.uid(), 'entrou', new.origem_id::text);
    update lead_origens set total_leads = total_leads + 1, ultimo_lead_em = new.criado_em where id = new.origem_id;
    if new.responsavel_id is not null then
      insert into lead_eventos (lead_id, autor_id, tipo, de, para)
      values (new.id, auth.uid(), 'responsavel', null, new.responsavel_id::text);
      if new.responsavel_id is distinct from auth.uid() then
        insert into notificacoes (usuario_id, tipo, titulo, corpo, entidade_id, entidade_tipo, link_interno)
        values (new.responsavel_id, 'lead_atribuido', 'Lead atribuído a você',
                coalesce(new.nome, new.email, new.telefone, 'Lead #' || new.numero), new.id, 'lead', '/leads?lead=' || new.id);
      end if;
    end if;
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

-- Configuração inicial: Assessores → Andriel; Crédito Privado / Fidc Like → Filipe Prado
update public.lead_origens set responsavel_padrao_id = 'a9137b2a-1d06-4ac7-9d04-ae6ac5c42960'
 where id = 'e310c749-3a0b-467d-b918-bcdcaf7d0c8a';
update public.lead_origens set responsavel_padrao_id = 'd8b32866-bb38-40b5-aa44-6266072b9dfa'
 where id in ('44baed0d-6ae6-42c5-b2cd-c20de1941639', 'f7156b2f-6cbc-40c5-841f-293d22d11934');

commit;
