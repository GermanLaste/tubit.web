-- Sólo dos cupos del taller. No se almacenan correos, IP ni contraseñas.
create table taller_privado.intentos_ingreso (
  cuenta text primary key check (cuenta in ('titular','invitado')),
  reservas uuid[] not null default '{}',
  vence timestamptz,
  check (cardinality(reservas) <= 3)
);
alter table taller_privado.intentos_ingreso enable row level security;
revoke all on taller_privado.intentos_ingreso from public, anon, authenticated;
insert into taller_privado.intentos_ingreso(cuenta) values ('titular'),('invitado');

-- Reservar antes de consultar Auth. El bloqueo de fila serializa solicitudes
-- paralelas. Una espera activa nunca se prolonga por nuevos pedidos.
create function public.reservar_ingreso(cuenta_ text) returns jsonb
language plpgsql security definer set search_path = pg_catalog as $$
declare
  fila taller_privado.intentos_ingreso;
  ticket uuid := gen_random_uuid();
  ahora timestamptz;
begin
  select * into strict fila from taller_privado.intentos_ingreso where cuenta=cuenta_ for update;
  ahora := clock_timestamp();
  if fila.vence <= ahora then fila.reservas := '{}'; end if;
  if cardinality(fila.reservas) >= 3 then
    return jsonb_build_object('espera',ceil(extract(epoch from fila.vence - ahora))::int);
  end if;
  update taller_privado.intentos_ingreso set reservas=array_append(fila.reservas,ticket),
    vence=ahora + interval '15 minutes' where cuenta=cuenta_;
  return jsonb_build_object('ticket',ticket,'ultimo',cardinality(fila.reservas)=2);
end $$;

-- Ante una falla del proveedor sólo se puede devolver la reserva propia.
create function public.devolver_ingreso(cuenta_ text, ticket_ uuid) returns void
language sql security definer set search_path = pg_catalog as $$
  update taller_privado.intentos_ingreso set reservas=array_remove(reservas,ticket_)
    where cuenta=cuenta_ and ticket_=any(reservas);
$$;

-- Un inicio válido o la renovación sólo libera la cuenta autenticada.
create function public.liberar_ingreso(ticket_ uuid) returns void
language sql security definer set search_path = pg_catalog as $$
  update taller_privado.intentos_ingreso i set reservas='{}', vence=null
  from taller_privado.tecnicos t
  where t.id=auth.uid() and t.habilitado
    and i.cuenta=case when t.administrador then 'titular' else 'invitado' end
    and (ticket_ is null or ticket_=any(i.reservas));
$$;
revoke all on function public.reservar_ingreso(text), public.devolver_ingreso(text,uuid),
  public.liberar_ingreso(uuid) from public, anon, authenticated;
grant execute on function public.reservar_ingreso(text), public.devolver_ingreso(text,uuid) to anon;
grant execute on function public.liberar_ingreso(uuid) to authenticated;
