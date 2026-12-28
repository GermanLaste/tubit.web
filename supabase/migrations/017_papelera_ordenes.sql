-- Requiere 014. Puede envolver tanto la recepción original como la 015.
-- La política también protege las tablas dependientes mediante «visible» de 005.
alter table taller_privado.ordenes add column eliminada timestamptz;
create index ordenes_papelera on taller_privado.ordenes(folio desc) where eliminada is not null;
create policy vigente on taller_privado.ordenes as restrictive to authenticated
  using (eliminada is null) with check (eliminada is null);

-- Única vía del panel para ver filas eliminadas. No se concede UPDATE de la
-- columna ni se cambia el estado de reparación, el folio o los comprobantes.
create function taller_privado.papelera_ordenes(accion text,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  clave uuid;
  intento_ uuid;
  consulta text;
  responsable text;
  filas jsonb;
  siguiente jsonb;
  numero bigint;
begin
  if not taller_privado.admin() then raise insufficient_privilege; end if;
  if accion='verificarIntento' then
    -- Una pestaña vieja no puede convertir un ingreso eliminado en borrador.
    intento_:=(p->>'intento')::uuid;
    perform pg_advisory_xact_lock(hashtextextended(intento_::text,0));
    if exists(select from taller_privado.ordenes where intento=intento_ and eliminada is not null) then
      raise exception using errcode='PT409',message='orden en papelera';
    end if;
    return '{}';
  elsif accion='listar' then
    consulta:=taller_privado.normal_lista(coalesce(p->>'consulta',''));
    responsable:=nullif(p->>'responsable','');
    if length(consulta)>280 then raise exception 'búsqueda demasiado extensa'; end if;
    select jsonb_agg(to_jsonb(f) order by f.folio desc) into filas from (
      select o.id,o.folio,o.fecha,o.estado,o.tecnico,o.eliminada,c.nombre as cliente,e.detalle as equipo
      from taller_privado.ordenes o join taller_privado.equipos e on e.id=o.equipo
        join taller_privado.clientes c on c.id=e.cliente
      where o.eliminada is not null
        and (responsable is null or coalesce(o.tecnico::text,'sin')=responsable)
        and (p->'cursor' is null or o.folio<(p#>>'{cursor,folio}')::bigint)
        and case when consulta ~ '^#[0-9]+$' then '#'||o.folio=consulta
          else consulta='' or strpos('#'||o.folio,consulta)>0
            or strpos(taller_privado.normal_lista(c.nombre),consulta)>0
            or strpos(taller_privado.normal_lista(e.detalle),consulta)>0 end
      order by o.folio desc limit 51
    ) f;
    if jsonb_array_length(filas)>50 then
      siguiente:=jsonb_build_object('folio',filas->49->'folio');
      filas:=filas-50;
    end if;
    return jsonb_build_object('filas',coalesce(filas,'[]'),'siguiente',siguiente);
  elsif accion in ('archivarOrden','restaurarOrden') then
    clave:=(p->>'id')::uuid;
    select intento into intento_ from taller_privado.ordenes where id=clave;
    if not found then raise exception using errcode='PT409',message='orden inexistente'; end if;
    -- Mismos bloqueos que reparto, recepción y publicación de trabajos.
    perform pg_advisory_xact_lock(73005);
    perform pg_advisory_xact_lock(hashtextextended(intento_::text,0));
    perform pg_advisory_xact_lock(hashtextextended(clave::text,1));
    if accion='archivarOrden' and exists(
      select from taller_privado.trabajos where orden=clave and publicado is not null
    ) then raise exception 'retirá el trabajo publicado antes de eliminar la orden'; end if;
    update taller_privado.ordenes o
      set eliminada=case when accion='archivarOrden' then now() end,
          tecnico=case when accion='restaurarOrden' and o.estado not in ('Entregado','Cancelado')
            and exists(select from taller_privado.tecnicos t where t.id=o.tecnico and not t.habilitado)
            then null else o.tecnico end
      where o.id=clave and (o.eliminada is null)=(accion='archivarOrden')
      returning o.folio into numero;
    if not found then raise exception using errcode='PT409',message='orden ya movida'; end if;
    return jsonb_build_object('id',clave,'folio',numero);
  end if;
  raise insufficient_privilege;
end $$;
revoke all on function taller_privado.papelera_ordenes(text,jsonb) from public,anon;
grant execute on function taller_privado.papelera_ordenes(text,jsonb) to authenticated;

alter function public.taller(text,jsonb) set schema taller_privado;
alter function taller_privado.taller(text,jsonb) rename to taller_sin_papelera_ordenes;
create function public.taller(accion text,p jsonb default '{}') returns jsonb
language plpgsql security invoker set search_path=pg_catalog,taller_privado as $$
begin
  if accion='hoy' and p->>'seccion'='papeleraOrdenes' then
    return papelera_ordenes('listar',p);
  elsif accion in ('archivarOrden','restaurarOrden') then
    return papelera_ordenes(accion,p);
  elsif accion in ('recibir','borrador','corregirIngreso') then
    perform papelera_ordenes('verificarIntento',p);
  end if;
  return taller_sin_papelera_ordenes(accion,p);
end $$;
revoke all on function public.taller(text,jsonb) from public,anon;
grant execute on function public.taller(text,jsonb) to authenticated;
