-- Supabase define auth.users. La demo aislada sólo emula auth.uid y auth.jwt.
-- Conservar el historial al pausar una cuenta en vez de borrar sus referencias.
do $$ begin
  if to_regclass('auth.users') is not null then
    alter table taller_privado.tecnicos add constraint tecnico_con_cuenta
      foreign key(id) references auth.users(id) on delete restrict;
  end if;
end $$;

-- Los equipos anteriores sólo los necesita recepción.
create or replace function public.equipos_cliente(accion text, p jsonb) returns jsonb
language plpgsql security invoker set search_path = pg_catalog, taller_privado as $$
begin
  if not admin() then raise insufficient_privilege; end if;
  if accion is distinct from 'equipos' then raise exception 'acción inválida'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('equipo',detalle,'folio',folio) order by folio desc)
    from (
      select e.detalle, max(o.folio) as folio
      from equipos e join ordenes o on e.id=o.equipo
      where e.cliente=(p->>'clienteId')::uuid
      group by e.detalle
      order by max(o.folio) desc limit 8
    ) ultimos
  ),'[]');
end $$;
