-- Requiere 011 y 012. Conservar historial y documentos al quitar del directorio.
alter table taller_privado.clientes add column archivado boolean not null default false;
grant update(archivado) on taller_privado.clientes to authenticated;
alter table taller_privado.constancias add column huella_ingreso bytea;
grant update(huella_ingreso) on taller_privado.constancias to authenticated;
create policy huella_titular on taller_privado.constancias as restrictive for update
  to authenticated using (taller_privado.admin()) with check (taller_privado.admin());
grant update(accesorios,danos,enciende,falla,costo) on taller_privado.ordenes to authenticated;
create function taller_privado.solo_titular_ingreso() returns trigger
language plpgsql security invoker set search_path=pg_catalog,taller_privado as $$
begin
  if not admin() then raise insufficient_privilege; end if;
  return new;
end $$;
create trigger proteger_ingreso before update of accesorios,danos,enciende,falla,costo
  on taller_privado.ordenes for each row execute function taller_privado.solo_titular_ingreso();

alter function public.taller(text,jsonb) set schema taller_privado;
alter function taller_privado.taller(text,jsonb) rename to taller_012;
create function public.taller(accion text,p jsonb default '{}') returns jsonb
language plpgsql security invoker set search_path=pg_catalog,taller_privado as $$
declare
  seccion text := p->>'seccion';
  cursor_ jsonb := p->'cursor';
  consulta text := normal_lista(coalesce(p->>'consulta',''));
  cifras text;
  filas jsonb;
  limite int := case when seccion='sugerencias' then 4 else 50 end;
  ultimo jsonb;
  r jsonb;
  o ordenes;
  k constancias;
  clave uuid;
  huella bytea;
  doc jsonb;
begin
  if not habilitado() then raise insufficient_privilege; end if;
  if accion='ficha' then
    r:=taller_012(accion,p);
    select jsonb_agg(documento order by version desc) into filas from constancias where orden=(p->>'id')::uuid;
    if jsonb_array_length(filas)>1 then
      r:=r||jsonb_build_object('constancia',filas->0,'versionesIngreso',filas);
    end if;
    return r;
  end if;
  if accion='hoy' and seccion in ('clientes','archivados','sugerencias','historial') then
    if not admin() then raise insufficient_privilege; end if;
    if seccion='historial' then
      select jsonb_agg(to_jsonb(f) order by f.folio desc) into filas from (
        select a.id,a.folio,a.fecha,a.estado,a.contacto,c.nombre as cliente,c.telefono,e.detalle as equipo,a.tecnico
        from ordenes a join equipos e on e.id=a.equipo join clientes c on c.id=e.cliente
        where c.id=consulta::uuid and (cursor_ is null or a.folio<(cursor_->>'folio')::bigint)
        order by a.folio desc limit 51
      ) f;
    else
      if consulta ~ '^[+0-9 ()-]+$' then cifras:=regexp_replace(consulta,'[^0-9]','','g'); end if;
      select jsonb_agg(to_jsonb(f) order by f.nombre,f.id) into filas from (
        select id,nombre,telefono,
          (select e.detalle from equipos e join ordenes a on a.equipo=e.id
           where e.cliente=clientes.id order by a.folio desc limit 1) as "ultimoEquipo",
          (select max(a.folio) from equipos e join ordenes a on a.equipo=e.id
           where e.cliente=clientes.id) as "ultimoFolio"
        from clientes
        where archivado=(seccion='archivados')
          and (cursor_ is null or (nombre,id)>(cursor_->>'nombre',(cursor_->>'id')::uuid))
          and (consulta='' or coincide_lista(nombre,consulta,cifras) or coincide_lista(telefono,consulta,cifras))
        order by nombre,id limit limite+1
      ) f;
    end if;
    if jsonb_array_length(filas)>limite then
      ultimo:=filas->(limite-1);
      filas:=filas-limite;
      cursor_:=case when seccion='historial' then jsonb_build_object('folio',ultimo->'folio')
        else jsonb_build_object('id',ultimo->'id','nombre',ultimo->'nombre') end;
    else cursor_:=null; end if;
    return jsonb_build_object('filas',coalesce(filas,'[]'),'siguiente',cursor_);
  end if;
  if accion in ('archivar','restaurarCliente','eliminarBorrador','recibir','corregirIngreso','borrador') then
    if not admin() then raise insufficient_privilege; end if;
    if accion in ('archivar','restaurarCliente') then
      update clientes set archivado=(accion='archivar') where id=(p->>'id')::uuid;
      if not found then raise no_data_found; end if;
      return '{}';
    end if;
    clave:=(p->>'intento')::uuid;
    perform pg_advisory_xact_lock(hashtextextended(clave::text,0));
    if accion='eliminarBorrador' then
      delete from borradores where intento=clave and datos=p->'original';
      if not found then raise exception using errcode='PT409', message='borrador cambiado'; end if;
      return '{}';
    end if;
    select * into o from ordenes where intento=clave for update;
    huella:=sha256(convert_to((p-'versionIngreso')::text,'UTF8'));
    if o.id is null then
      if accion='corregirIngreso' then raise no_data_found; end if;
      r:=taller_012(accion,p);
      if accion='recibir' then
        update constancias set huella_ingreso=huella where orden=(r->>'id')::uuid and version=1;
      end if;
      return r;
    end if;
    select * into strict k from constancias where orden=o.id order by version desc limit 1;
    if k.huella_ingreso is null then
      return jsonb_build_object('historica',k.documento->'folio');
    end if;
    if k.huella_ingreso=huella then return jsonb_build_object('id',o.id); end if;
    if accion<>'corregirIngreso' or o.estado<>'Recibido' or
       (p->>'versionIngreso')::int is distinct from k.version or
       k.documento->>'cliente' is distinct from p->>'cliente' or
       k.documento->>'equipo' is distinct from p->>'equipo' or
       coalesce(o.preservar,'')<>coalesce(p->>'preservar','') or
       o.contacto is distinct from nullif(p->>'contacto','')::date or
       not exists(select from equipos e join clientes c on c.id=e.cliente where e.id=o.equipo
         and (nullif(p->>'clienteId','') is null or c.id=(p->>'clienteId')::uuid)
         and coalesce(c.telefono,'')=coalesce(p->>'telefono','')) then
      return jsonb_build_object('conflicto',true,'guardada',k.documento);
    end if;
    update ordenes set falla=p->>'falla',accesorios=p->>'accesorios',danos=p->>'danos',
      enciende=p->>'enciende',costo=nullif(p->>'costo','')::numeric where id=o.id returning * into o;
    doc:=k.documento||jsonb_build_object('version',k.version+1,'fecha',now(),'falla',o.falla,
      'accesorios',o.accesorios,'danos',o.danos,'enciende',o.enciende,'costo',o.costo);
    insert into constancias(orden,version,documento,huella_ingreso) values(o.id,k.version+1,doc,huella);
    insert into eventos(orden,estado,motivo) values(o.id,o.estado,'Corrección de recepción v'||(k.version+1));
    return jsonb_build_object('id',o.id);
  end if;
  return taller_012(accion,p);
end $$;

alter function public.trabajos(text,jsonb) set schema taller_privado;
alter function taller_privado.trabajos(text,jsonb) rename to trabajos_013;
create function public.trabajos(accion text,p jsonb) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,taller_privado as $$
declare vigente uuid;
begin
  if not habilitado() then raise insufficient_privilege; end if;
  if accion='guardar' then
    perform pg_advisory_xact_lock(hashtextextended((p->>'orden')::uuid::text,1));
    select revision into vigente from trabajos where orden=(p->>'orden')::uuid;
    if vigente is distinct from (p->>'revision')::uuid then
      raise exception using errcode='PT409',message='trabajo cambiado';
    end if;
    perform trabajos_013(accion,p);
    return (select jsonb_build_object('revision',revision) from trabajos where orden=(p->>'orden')::uuid);
  end if;
  return trabajos_013(accion,p);
end $$;
revoke all on function public.taller(text,jsonb),public.trabajos(text,jsonb) from public,anon;
grant execute on function public.taller(text,jsonb),public.trabajos(text,jsonb) to authenticated;
