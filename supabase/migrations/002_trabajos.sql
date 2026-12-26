-- Storage privado, sin políticas de lectura pública. Sólo el servidor gestiona los objetos.
do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id,name,public,file_size_limit)
    values ('taller-privado','taller-privado',false,12582912);
  end if;
end $$;
create table taller_privado.fotos (
  id uuid primary key, orden uuid references taller_privado.ordenes not null,
  huella text not null, tipo text not null check(tipo in ('Ingreso','Proceso','Resultado')),
  fecha timestamptz not null default now(), unique(orden,huella)
);
create table taller_privado.trabajos (
  orden uuid primary key references taller_privado.ordenes, datos jsonb not null,
  publicado timestamptz, revision uuid not null default gen_random_uuid()
);
create table taller_privado.permisos (
  id uuid primary key default gen_random_uuid(), orden uuid references taller_privado.trabajos not null,
  alcance text not null check(length(trim(alcance))>0), fecha date not null,
  responsable uuid references taller_privado.tecnicos not null default auth.uid(),
  registro timestamptz not null default now(), retirado timestamptz
);
create table taller_privado.derivados (
  id uuid primary key, orden uuid references taller_privado.trabajos not null,
  foto uuid references taller_privado.fotos not null, alt text not null check(trim(alt)<>''), posicion int not null,
  unique(orden,foto)
);
create table taller_privado.purgas (
  id uuid primary key, clase text not null check(clase in ('original','publico')), fecha timestamptz not null default now()
);
do $$ declare tabla text; begin
  foreach tabla in array array['fotos','trabajos','permisos','derivados','purgas'] loop
    execute format('alter table taller_privado.%I enable row level security',tabla);
    execute format('create policy tecnico on taller_privado.%I to authenticated
       using (taller_privado.habilitado()) with check (taller_privado.habilitado())',tabla);
    execute format('grant select,insert on taller_privado.%I to authenticated',tabla);
  end loop;
end $$;
grant update(tipo),delete on taller_privado.fotos to authenticated;
grant update on taller_privado.trabajos to authenticated;
grant update(retirado) on taller_privado.permisos to authenticated;
grant delete on taller_privado.derivados,taller_privado.purgas to authenticated;

create function public.trabajos(accion text,p jsonb) returns jsonb language plpgsql
security invoker set search_path=pg_catalog,taller_privado as $$
declare
  oid_ uuid := (p->>'orden')::uuid;
  f fotos; t trabajos; item jsonb; d jsonb; n int:=0; respuesta jsonb;
begin
  if not habilitado() then raise insufficient_privilege; end if;
  if accion='purgas' then
    return coalesce((select jsonb_agg(jsonb_build_object('id',id,'clase',clase)) from purgas),'[]');
  elsif accion='purgado' then
    delete from purgas where id=(p->>'id')::uuid; return '{}';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(oid_::text,1));
  perform 1 from ordenes where id=oid_;
  if not found then raise no_data_found; end if;
  select * into t from trabajos where orden=oid_;
  if accion='ver' then
    return jsonb_build_object('fotos',coalesce((select jsonb_agg(jsonb_build_object(
      'id',id,'tipo',tipo,'fecha',fecha) order by fecha) from fotos where orden=oid_),'[]'),
      'borrador',t.datos,'revision',t.revision,'publicado',t.publicado);
  elsif accion='agregar' then
    insert into fotos(id,orden,huella,tipo) values((p->>'id')::uuid,oid_,p->>'huella',p->>'tipo')
      on conflict(orden,huella) do nothing;
    return (select jsonb_build_object('id',id) from fotos where orden=oid_ and huella=p->>'huella');
  elsif accion in ('clasificar','borrar','leer') then
    select * into strict f from fotos where orden=oid_ and id=(p->>'id')::uuid;
    if accion='clasificar' then update fotos set tipo=p->>'tipo' where id=f.id;
    elsif accion='borrar' then
      if exists(select 1 from jsonb_array_elements(t.datos->'seleccion') s where s->>'id'=f.id::text)
        then raise exception 'foto vinculada'; end if;
      delete from fotos where id=f.id;
      insert into purgas(id,clase) values(f.id,'original');
    end if;
    return jsonb_build_object('id',f.id);
  elsif accion='guardar' then
    if t.publicado is not null then raise exception 'retirar primero'; end if;
    d:=p->'datos';
    for item in select * from jsonb_array_elements(d->'seleccion') loop
      if not exists(select 1 from fotos where id=(item->>'id')::uuid and orden=oid_) then raise no_data_found; end if;
    end loop;
    insert into trabajos(orden,datos) values(oid_,d) on conflict(orden)
      do update set datos=excluded.datos,revision=gen_random_uuid();
  elsif accion='publicar' then
    d:=t.datos;
    if t.revision is null or t.revision is distinct from (p->>'revision')::uuid or t.publicado is not null
      or d->>'permiso' is distinct from 'true' or d->>'revisado' is distinct from 'true'
      or coalesce(d->>'servicio','') not in ('Reparación','Mantenimiento','Armado a medida')
      or exists(select 1 from unnest(array['titulo','sintoma','intervencion','resultado','fecha','alcance']) k
         where coalesce(trim(d->>k),'')='')
      or (d->>'fecha')::date > (now() at time zone 'America/Argentina/Buenos_Aires')::date
      then raise exception 'falta revisión o permiso'; end if;
    insert into permisos(orden,alcance,fecha) values(oid_,d->>'alcance',(d->>'fecha')::date);
    for item in select * from jsonb_array_elements(d->'seleccion') loop
      insert into derivados(id,orden,foto,alt,posicion) values((p->'archivos'->>n)::uuid,oid_,
        (item->>'id')::uuid,item->>'alt',n);
      n:=n+1;
    end loop;
    if n=0 then raise exception 'faltan fotos'; end if;
    update trabajos set publicado=now() where orden=oid_;
  elsif accion='retirar' then
    insert into purgas(id,clase) select id,'publico' from derivados where orden=oid_;
    delete from derivados where orden=oid_;
    update permisos set retirado=now() where orden=oid_ and retirado is null;
    update trabajos set publicado=null,revision=gen_random_uuid(),
      datos=datos||'{"permiso":false,"revisado":false,"fecha":"","alcance":""}'::jsonb where orden=oid_;
  else raise exception 'acción inválida'; end if;
  return '{}';
end $$;
revoke all on function public.trabajos(text,jsonb) from public,anon;
grant execute on function public.trabajos(text,jsonb) to authenticated;

-- Única lectura anónima. No proyectar claves de órdenes, de originales ni permisos.
create function public.galeria() returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'titulo',t.datos->>'titulo','servicio',t.datos->>'servicio','sintoma',t.datos->>'sintoma',
    'intervencion',t.datos->>'intervencion','resultado',t.datos->>'resultado',
    'imagenes',(select jsonb_agg(jsonb_build_object('id',d.id,'alt',d.alt) order by d.posicion)
      from taller_privado.derivados d where d.orden=t.orden)
  ) order by t.publicado desc),'[]') from taller_privado.trabajos t
  where t.publicado is not null and exists(
    select 1 from taller_privado.permisos p where p.orden=t.orden and p.retirado is null)
$$;
revoke all on function public.galeria() from public;
grant execute on function public.galeria() to anon,authenticated;
