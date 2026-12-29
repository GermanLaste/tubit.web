-- La PC no recibe una sesión de taller. Sólo el operador SQL puede dar de
-- alta o revocar la huella de su clave aleatoria. No exponer este esquema.
create schema respaldo_pc;
revoke all on schema respaldo_pc from public, anon, authenticated;
grant usage on schema respaldo_pc to anon;
create table respaldo_pc.dispositivo (
  unico boolean primary key default true check (unico),
  titular uuid not null references taller_privado.tecnicos(id),
  huella text not null check (huella ~ '^[0-9a-f]{64}$')
);
alter table respaldo_pc.dispositivo enable row level security;
revoke all on respaldo_pc.dispositivo from public, anon, authenticated;

-- Única operación delegada. Sin SQL dinámico ni acceso directo a las tablas.
create function respaldo_pc.leer(clave text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if current_setting('request.method', true) is distinct from 'POST'
     or clave is null or clave !~ '^[0-9a-f]{64}$'
     or not exists (
       select 1 from respaldo_pc.dispositivo d
       join taller_privado.tecnicos t on t.id=d.titular
       where t.habilitado and t.administrador
       and d.huella=encode(sha256(convert_to(clave,'UTF8')),'hex')
     ) then
    raise insufficient_privilege;
  end if;
  -- Una sola lectura, sin paginación ni fichas completas.
  return (
    select jsonb_build_object('version',1,'total',count(*),
      'instante',floor(extract(epoch from statement_timestamp())*1000)::bigint,
      'ordenes',coalesce(jsonb_agg(jsonb_build_object(
        'id',o.id,'folio',o.folio,'estado',o.estado,'contacto',o.contacto,
        'cliente',c.nombre,'telefono',c.telefono,'equipo',e.detalle,'falla',o.falla
      ) order by o.contacto nulls last,o.folio),'[]'::jsonb))
    from taller_privado.ordenes o
    join taller_privado.equipos e on e.id=o.equipo
    join taller_privado.clientes c on c.id=e.cliente
    where o.estado not in ('Entregado','Cancelado')
  );
end $$;
revoke all on function respaldo_pc.leer(text) from public, anon, authenticated;
grant execute on function respaldo_pc.leer(text) to anon;

-- La clave publicable sólo permite llegar a la comprobación del dispositivo.
create function public.respaldo_pendientes(clave text) returns jsonb
language plpgsql security invoker set search_path='' as $$
begin
  perform set_config('response.headers','[{"Cache-Control":"private, no-store"}]',true);
  return respaldo_pc.leer(clave);
end $$;
revoke all on function public.respaldo_pendientes(text) from public, anon, authenticated;
grant execute on function public.respaldo_pendientes(text) to anon;
