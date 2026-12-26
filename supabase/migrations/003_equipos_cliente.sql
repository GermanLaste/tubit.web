-- Atajo de recepción. Nunca se buscan coincidencias por nombre o teléfono.
-- Se mantienen las políticas RLS de equipos y órdenes de la migración 001.
create index equipos_por_cliente on taller_privado.equipos(cliente);
create index ordenes_por_equipo on taller_privado.ordenes(equipo);

create function public.equipos_cliente(accion text, p jsonb) returns jsonb
language plpgsql security invoker set search_path = pg_catalog, taller_privado as $$
begin
  if not habilitado() then raise insufficient_privilege; end if;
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
revoke all on function public.equipos_cliente(text,jsonb) from public, anon;
grant execute on function public.equipos_cliente(text,jsonb) to authenticated;
