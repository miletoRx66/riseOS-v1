-- Operações também trabalha os Leads (ver, assumir, mover etapa e ser responsável).
begin;

create or replace function public.pode_ver_leads(p_usuario uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select p_usuario is not null and (
    is_admin(p_usuario)
    or exists (select 1 from permissoes where usuario_id = p_usuario and departamento_id in ('comercial', 'mkt', 'ops')));
$$;

create or replace function public.pode_trabalhar_leads(p_usuario uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select p_usuario is not null and (
    is_admin(p_usuario)
    or exists (select 1 from permissoes where usuario_id = p_usuario
                 and departamento_id in ('comercial', 'mkt', 'ops') and tipo in ('manager', 'member')));
$$;

commit;
