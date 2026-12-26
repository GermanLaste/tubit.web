-- La cuenta única ya habilitada conserva el control del taller. En una instalación
-- nueva, dar de alta explícitamente al titular tras aplicar todas las migraciones.
drop index taller_privado.tecnico_unico;
alter table taller_privado.tecnicos add column administrador boolean not null default false;
update taller_privado.tecnicos set administrador=true where habilitado;
create unique index titular_unico on taller_privado.tecnicos(administrador) where administrador;
alter table taller_privado.ordenes add column tecnico uuid references taller_privado.tecnicos;
create index ordenes_por_tecnico on taller_privado.ordenes(tecnico);

-- Consultar la identidad fuera de las políticas de la misma tabla evita recursión.
create or replace function taller_privado.habilitado() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from taller_privado.tecnicos t where t.id=auth.uid()
    and t.habilitado and auth.jwt()->>'aal'='aal2')
$$;
create function taller_privado.admin() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from taller_privado.tecnicos t where t.id=auth.uid()
    and t.habilitado and t.administrador and auth.jwt()->>'aal'='aal2')
$$;
revoke all on function taller_privado.habilitado(),taller_privado.admin() from public,anon;
grant execute on function taller_privado.habilitado(),taller_privado.admin() to authenticated;
drop policy cuenta on taller_privado.tecnicos;
create policy directorio on taller_privado.tecnicos for select to authenticated
  using (taller_privado.habilitado());
grant insert(id,nombre,habilitado),update(habilitado) on taller_privado.tecnicos to authenticated;
create policy agregar on taller_privado.tecnicos for insert to authenticated
  with check (taller_privado.admin() and not administrador);
create policy acceso on taller_privado.tecnicos for update to authenticated
  using (taller_privado.admin() and not administrador)
  with check (taller_privado.admin() and not administrador);

-- Se conserva la condición de cuenta habilitada de 001, 002 y 004.
grant update(tecnico) on taller_privado.ordenes to authenticated;
create policy asignada on taller_privado.ordenes as restrictive to authenticated
  using (taller_privado.admin() or tecnico=auth.uid())
  with check (taller_privado.admin() or tecnico=auth.uid());
create policy alta on taller_privado.ordenes as restrictive for insert to authenticated
  with check (taller_privado.admin());
create policy recepcion on taller_privado.borradores as restrictive to authenticated
  using (taller_privado.admin()) with check (taller_privado.admin());
create policy visible on taller_privado.equipos as restrictive to authenticated
  using (taller_privado.admin() or exists(select from taller_privado.ordenes o where o.equipo=equipos.id))
  with check (taller_privado.admin());
create policy visible on taller_privado.clientes as restrictive to authenticated
  using (taller_privado.admin() or exists(select from taller_privado.equipos e where e.cliente=clientes.id))
  with check (taller_privado.admin());
do $$ declare tabla text; begin
  foreach tabla in array array['constancias','eventos','fotos','trabajos','informes'] loop
    execute format('create policy visible on taller_privado.%I as restrictive to authenticated
      using (exists(select from taller_privado.ordenes o where o.id=orden))',tabla);
  end loop;
  foreach tabla in array array['permisos','derivados','purgas'] loop
    execute format('create policy titular on taller_privado.%I as restrictive to authenticated
      using (taller_privado.admin()) with check (taller_privado.admin())',tabla);
  end loop;
end $$;
create policy solo_recepcion on taller_privado.constancias as restrictive for insert to authenticated
  with check (taller_privado.admin());
create policy responsable on taller_privado.eventos as restrictive for insert to authenticated
  with check (responsable=auth.uid());
create policy borrar on taller_privado.fotos as restrictive for delete to authenticated
  using (taller_privado.admin());
create policy sin_publicar on taller_privado.trabajos as restrictive for update to authenticated
  using (taller_privado.admin() or publicado is null)
  with check (taller_privado.admin() or publicado is null);

-- Mantener los flujos originales detrás de las políticas nuevas. Sólo el envoltorio
-- público queda expuesto por PostgREST.
alter function public.taller(text,jsonb) set schema taller_privado;
alter function taller_privado.taller(text,jsonb) rename to recepcion;
alter function public.trabajos(text,jsonb) set schema taller_privado;
alter function taller_privado.trabajos(text,jsonb) rename to gestionar_trabajo;
create function public.trabajos(accion text,p jsonb) returns jsonb language plpgsql
security invoker set search_path=pg_catalog,taller_privado as $$
begin
  if not habilitado() then raise insufficient_privilege; end if;
  if not admin() then
    if accion not in ('ver','leer','agregar','clasificar','guardar') then raise insufficient_privilege; end if;
    if accion='guardar' then
      p:=jsonb_set(p,'{datos}',(p->'datos')||'{"permiso":false,"revisado":false,"fecha":"","alcance":""}'::jsonb);
    end if;
  end if;
  return gestionar_trabajo(accion,p);
end $$;

create function public.taller(accion text,p jsonb default '{}') returns jsonb language plpgsql
security invoker set search_path=pg_catalog,taller_privado as $$
declare
  r jsonb;
  destino uuid;
  actual ordenes;
  persona tecnicos;
  nombre_nuevo text;
  etiqueta text;
begin
  if not habilitado() then raise insufficient_privilege; end if;
  if accion='sesion' then
    return (select jsonb_build_object('nombre',nombre,'administrador',administrador,'id',id)
            from tecnicos where id=auth.uid());
  end if;
  if accion='hoy' then
    r:=recepcion(accion,p);
    return r||jsonb_build_object(
      'yo', auth.uid(),
      'tecnicos',(select jsonb_agg(jsonb_build_object('id',id,'nombre',nombre,
        'administrador',administrador,'habilitado',habilitado) order by administrador desc,nombre)
        from tecnicos where admin() or id=auth.uid()),
      'clientes',case when admin() then r->'clientes' else '[]'::jsonb end,
      'ordenes',coalesce((select jsonb_agg(item||jsonb_build_object('tecnico',o.tecnico) order by posicion)
        from jsonb_array_elements(r->'ordenes') with ordinality as lista(item,posicion)
        join ordenes o on o.id=(item->>'id')::uuid),'[]'::jsonb));
  end if;
  if accion in ('ficha','estado') then
    select * into actual from ordenes where id=(p->>'id')::uuid;
    if not found then raise insufficient_privilege; end if;
    return recepcion(accion,p)||jsonb_build_object('tecnico',actual.tecnico);
  end if;
  if not admin() then raise insufficient_privilege; end if;
  if accion in ('recibir','borrador') then return recepcion(accion,p); end if;
  -- Se serializan sólo las operaciones de reparto, también al pausar una cuenta.
  perform pg_advisory_xact_lock(73005);
  if accion='altaTecnico' then
    nombre_nuevo:=btrim(p->>'nombre');
    destino:=(p->>'uid')::uuid;
    if nombre_nuevo is null or length(nombre_nuevo) not between 2 and 60
       or nombre_nuevo ~ '[[:cntrl:]]' then raise exception 'nombre inválido'; end if;
    if exists(select from tecnicos where lower(nombre)=lower(nombre_nuevo) or id=destino) then
      raise exception using errcode='PT409',message='cuenta duplicada';
    end if;
    insert into tecnicos(id,nombre,habilitado) values(destino,nombre_nuevo,true);
  elsif accion='habilitarTecnico' then
    select * into persona from tecnicos where id=(p->>'id')::uuid for update;
    if not found or persona.administrador or jsonb_typeof(p->'habilitado') is distinct from 'boolean'
      then raise insufficient_privilege; end if;
    update tecnicos set habilitado=(p->>'habilitado')::boolean where id=persona.id;
    if not (p->>'habilitado')::boolean then
      with liberadas as (
        update ordenes set tecnico=null where tecnico=persona.id and estado not in ('Entregado','Cancelado')
          returning id,estado
      ) insert into eventos(orden,estado,motivo)
        select id,estado,'Sin asignar · Se pausó a '||persona.nombre from liberadas;
    end if;
  elsif accion='asignar' then
    select * into strict actual from ordenes where id=(p->>'id')::uuid for update;
    destino:=(p->>'tecnico')::uuid;
    if not (p ? 'tecnico' and p ? 'anterior') then raise exception 'faltan datos'; end if;
    if destino is not distinct from actual.tecnico then return '{}'::jsonb; end if;
    if actual.tecnico is distinct from (p->>'anterior')::uuid then
      raise exception using errcode='PT409',message='cambió la asignación';
    end if;
    if destino is not null then
      select * into strict persona from tecnicos where id=destino and habilitado;
    end if;
    etiqueta:=coalesce((select nombre from tecnicos where id=actual.tecnico),'Sin asignar')
             ||' → '||coalesce(persona.nombre,'Sin asignar');
    update ordenes set tecnico=destino where id=actual.id;
    insert into eventos(orden,estado,motivo) values(actual.id,actual.estado,'Asignación · '||etiqueta);
  else raise exception 'acción inválida';
  end if;
  return '{}'::jsonb;
end $$;
revoke all on function public.taller(text,jsonb),public.trabajos(text,jsonb) from public,anon;
grant execute on function public.taller(text,jsonb),public.trabajos(text,jsonb) to authenticated;
