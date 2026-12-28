-- Las versiones anteriores de la API y del panel siguen usando «hoy» sin sección.
-- Las secciones nuevas evitan enviar todo el archivo al abrir o actualizar la ficha.
create index ordenes_activas on taller_privado.ordenes(contacto,fecha desc,folio desc)
  where estado not in ('Entregado','Cancelado');
create index ordenes_cerradas on taller_privado.ordenes(folio desc) include (tecnico)
  where estado in ('Entregado','Cancelado');
create index clientes_directorio on taller_privado.clientes(nombre,id);

-- Misma autorización de 001 y 005. Evaluar la identidad una vez por consulta.
-- Las condiciones dependientes de cada orden, equipo y cliente siguen por fila.
alter policy tecnico on taller_privado.ordenes using ((select taller_privado.habilitado()));
alter policy tecnico on taller_privado.equipos using ((select taller_privado.habilitado()));
alter policy tecnico on taller_privado.clientes using ((select taller_privado.habilitado()));
alter policy asignada on taller_privado.ordenes
  using ((select taller_privado.admin()) or tecnico=(select auth.uid()));
alter policy visible on taller_privado.equipos
  using ((select taller_privado.admin()) or exists(select from taller_privado.ordenes o where o.equipo=equipos.id));
alter policy visible on taller_privado.clientes
  using ((select taller_privado.admin()) or exists(select from taller_privado.equipos e where e.cliente=clientes.id));

-- Igual que coincide() en el mostrador, sin interpretar % o _ como comodines.
create function taller_privado.normal_lista(valor text) returns text
language sql immutable strict parallel safe set search_path=pg_catalog as $$
  select lower(regexp_replace(normalize(btrim(valor),NFD),U&'[\0300-\036f]','','g'))
$$;
create function taller_privado.coincide_lista(valor text,consulta text,cifras text) returns boolean
language sql immutable parallel safe set search_path=pg_catalog,taller_privado as $$
  select strpos(normal_lista(valor),consulta)>0 or
    (length(cifras)>2 and strpos(regexp_replace(valor,'[^0-9]','','g'),cifras)>0)
$$;
revoke all on function taller_privado.normal_lista(text),taller_privado.coincide_lista(text,text,text) from public,anon;
grant execute on function taller_privado.normal_lista(text),taller_privado.coincide_lista(text,text,text) to authenticated;

alter function public.taller(text,jsonb) set schema taller_privado;
alter function taller_privado.taller(text,jsonb) rename to taller_anterior;
create function public.taller(accion text,p jsonb default '{}') returns jsonb
language plpgsql security invoker set search_path=pg_catalog,taller_privado as $$
declare
  seccion text := p->>'seccion';
  consulta text;
  cifras text;
  cursor_ jsonb := p->'cursor';
  responsable text := nullif(p->>'responsable','');
  filas jsonb;
  limite integer;
begin
  if accion is distinct from 'hoy' or seccion is null then
    return taller_anterior(accion,p);
  end if;
  if not habilitado() then raise insufficient_privilege; end if;
  if seccion='inicio' then
    return jsonb_build_object(
      'yo',auth.uid(),
      'tecnicos',(select jsonb_agg(jsonb_build_object('id',id,'nombre',nombre,
        'administrador',administrador,'habilitado',habilitado) order by administrador desc,nombre)
        from tecnicos where admin() or id=auth.uid()),
      'clientes','[]'::jsonb,
      'borradores',coalesce((select jsonb_agg(datos order by fecha desc) from borradores),'[]'),
      'cerradas',coalesce((select jsonb_object_agg(coalesce(tecnico::text,'sin'),cantidad)
        from (select tecnico,count(*) cantidad from ordenes
              where estado in ('Entregado','Cancelado') group by tecnico) totales),'{}'),
      'ordenes',coalesce((select jsonb_agg(jsonb_build_object(
        'id',o.id,'folio',o.folio,'fecha',o.fecha,'estado',o.estado,'contacto',o.contacto,
        'cliente',c.nombre,'telefono',c.telefono,'equipo',e.detalle,'tecnico',o.tecnico
      ) order by o.contacto nulls last,o.fecha desc,o.folio desc)
      from ordenes o join equipos e on e.id=o.equipo join clientes c on c.id=e.cliente
      where o.estado not in ('Entregado','Cancelado')),'[]'));
  end if;

  consulta := normal_lista(coalesce(p->>'consulta',''));
  if length(consulta)>280 then raise exception 'búsqueda demasiado extensa'; end if;
  if consulta ~ '^[+0-9 ()-]+$' then cifras := regexp_replace(consulta,'[^0-9]','','g'); end if;
  limite := case when seccion='sugerencias' then 4 else 50 end;
  if seccion in ('clientes','sugerencias') then
    if not admin() then raise insufficient_privilege; end if;
    select jsonb_agg(to_jsonb(f) order by f.nombre,f.id) into filas from (
      select id,nombre,telefono from clientes
      where (cursor_ is null or (nombre,id) > (cursor_->>'nombre',(cursor_->>'id')::uuid))
        and (consulta='' or coincide_lista(nombre,consulta,cifras) or coincide_lista(telefono,consulta,cifras))
      order by nombre,id limit limite+1
    ) f;
  elsif seccion='cerradas' then
    select jsonb_agg(to_jsonb(f) order by f.folio desc) into filas from (
      select o.id,o.folio,o.fecha,o.estado,o.contacto,c.nombre as cliente,c.telefono,e.detalle as equipo,o.tecnico
      from ordenes o join equipos e on e.id=o.equipo join clientes c on c.id=e.cliente
      where o.estado in ('Entregado','Cancelado')
        and (responsable is null or coalesce(o.tecnico::text,'sin')=responsable)
        and (cursor_ is null or o.folio < (cursor_->>'folio')::bigint)
        and case when consulta ~ '^#[0-9]+$' then '#'||o.folio=consulta
        else consulta='' or coincide_lista('#'||o.folio,consulta,cifras)
          or coincide_lista(c.nombre,consulta,cifras) or coincide_lista(c.telefono,consulta,cifras)
          or coincide_lista(e.detalle,consulta,cifras) end
      order by o.folio desc limit limite+1
    ) f;
  else
    raise exception 'sección inválida';
  end if;
  if coalesce(jsonb_array_length(filas),0)<=limite then
    return jsonb_build_object('filas',coalesce(filas,'[]'),'siguiente',null);
  end if;
  cursor_ := filas->(limite-1);
  return jsonb_build_object('filas',filas-limite,'siguiente',case seccion
    when 'cerradas' then jsonb_build_object('folio',cursor_->'folio')
    when 'clientes' then jsonb_build_object('nombre',cursor_->'nombre','id',cursor_->'id')
    end);
end $$;
revoke all on function public.taller(text,jsonb) from public,anon;
grant execute on function public.taller(text,jsonb) to authenticated;
