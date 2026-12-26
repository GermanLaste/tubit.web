-- Sólo public se expone por PostgREST. No agregar taller_privado a exposed schemas.
create schema taller_privado;
revoke all on schema taller_privado from public, anon;
grant usage on schema taller_privado to authenticated;

create table taller_privado.tecnicos (
  id uuid primary key, nombre text not null, habilitado boolean not null default false
);
create unique index tecnico_unico on taller_privado.tecnicos(habilitado) where habilitado;
alter table taller_privado.tecnicos enable row level security;
grant select on taller_privado.tecnicos to authenticated;
create policy cuenta on taller_privado.tecnicos for select to authenticated
  using (id = auth.uid() and habilitado and auth.jwt()->>'aal' = 'aal2');

create function taller_privado.habilitado() returns boolean language sql stable security invoker
set search_path = '' as $$
  select exists(select 1 from taller_privado.tecnicos where id = auth.uid())
$$;

create table taller_privado.clientes (
  id uuid primary key default gen_random_uuid(), nombre text not null check(length(trim(nombre)) between 1 and 120),
  telefono text check(length(telefono)<=32)
);
create table taller_privado.equipos (
  id uuid primary key default gen_random_uuid(), cliente uuid references taller_privado.clientes not null,
  detalle text not null check(length(trim(detalle)) between 1 and 280)
);
create table taller_privado.borradores (
  intento uuid primary key, datos jsonb not null, fecha timestamptz not null default now()
);
create table taller_privado.ordenes (
  id uuid primary key default gen_random_uuid(), intento uuid unique not null,
  folio bigint generated always as identity unique, fecha timestamptz not null default now(),
  equipo uuid references taller_privado.equipos not null, falla text not null check(length(trim(falla)) between 1 and 3000),
  accesorios text, danos text, enciende text, preservar text, costo numeric(12,2) check(costo>=0),
  contacto date, diagnostico text, estado text not null default 'Recibido'
    check(estado in ('Recibido','Diagnóstico','Esperando aprobación','Esperando repuesto',
                    'En reparación','Pruebas','Listo','Entregado','Cancelado'))
);
create table taller_privado.eventos (
  id uuid primary key default gen_random_uuid(), orden uuid not null references taller_privado.ordenes,
  fecha timestamptz not null default now(), responsable uuid references taller_privado.tecnicos not null default auth.uid(),
  estado text not null, motivo text, check(estado <> 'Cancelado' or coalesce(trim(motivo),'') <> '')
);
create table taller_privado.constancias (
  orden uuid references taller_privado.ordenes, version int not null, documento jsonb not null,
  primary key(orden,version)
);

do $$ declare tabla text; begin
  foreach tabla in array array['clientes','equipos','ordenes','eventos','constancias','borradores'] loop
    execute format('alter table taller_privado.%I enable row level security',tabla);
    execute format('create policy tecnico on taller_privado.%I to authenticated
      using (taller_privado.habilitado()) with check (taller_privado.habilitado())',tabla);
    execute format('grant select, insert on taller_privado.%I to authenticated',tabla);
  end loop;
end $$;
grant update, delete on taller_privado.borradores to authenticated;
grant update(estado,diagnostico,contacto) on taller_privado.ordenes to authenticated;
grant update(telefono) on taller_privado.clientes to authenticated;

create function public.taller(accion text, p jsonb default '{}') returns jsonb
language plpgsql security invoker set search_path = pg_catalog,taller_privado as $$
declare
  clave uuid; c clientes; e equipos; o ordenes; resultado jsonb;
begin
  if not habilitado() then raise insufficient_privilege; end if;
  if accion='sesion' then
    return (select jsonb_build_object('nombre',nombre) from tecnicos where id=auth.uid());
  elsif accion='hoy' then
    return jsonb_build_object(
      'ordenes',coalesce((select jsonb_agg(jsonb_build_object(
        'id',o1.id,'folio',o1.folio,'fecha',o1.fecha,'estado',o1.estado,'contacto',o1.contacto,
        'cliente',c1.nombre,'telefono',c1.telefono,'equipo',e1.detalle
      ) order by o1.contacto nulls last,o1.fecha desc)
      from ordenes o1 join equipos e1 on e1.id=o1.equipo join clientes c1 on c1.id=e1.cliente),'[]'),
      'clientes',coalesce((select jsonb_agg(jsonb_build_object(
        'id',id,'nombre',nombre,'telefono',telefono) order by nombre) from clientes),'[]'),
      'borradores',coalesce((select jsonb_agg(datos order by fecha desc) from borradores),'[]'));
  elsif accion in ('borrador','recibir') then
    clave := (p->>'intento')::uuid;
    -- Serializar toques simultáneos, incluso si todavía no hay una fila.
    perform pg_advisory_xact_lock(hashtextextended(clave::text,0));
    select * into o from ordenes where intento=clave;
    if found then return jsonb_build_object('id',o.id); end if;
    if accion='borrador' then
      insert into borradores(intento,datos) values(clave,p)
        on conflict(intento) do update set datos=excluded.datos,fecha=now();
      return '{}'::jsonb;
    end if;
    if nullif(p->>'clienteId','') is null then
      insert into clientes(nombre,telefono) values(trim(p->>'cliente'),nullif(p->>'telefono','')) returning * into c;
    else
      select * into strict c from clientes where id=(p->>'clienteId')::uuid for update;
      if c.nombre <> trim(p->>'cliente') then raise exception 'cliente'; end if;
      if nullif(p->>'telefono','') is not null then
        update clientes set telefono=p->>'telefono' where id=c.id;
      end if;
    end if;
    insert into equipos(cliente,detalle) values(c.id,trim(p->>'equipo')) returning * into e;
    insert into ordenes(intento,equipo,falla,accesorios,danos,enciende,preservar,costo,contacto)
      values(clave,e.id,trim(p->>'falla'),p->>'accesorios',p->>'danos',p->>'enciende',p->>'preservar',
             nullif(p->>'costo','')::numeric,nullif(p->>'contacto','')::date) returning * into o;
    insert into eventos(orden,estado) values(o.id,o.estado);
    insert into constancias values(o.id,1,jsonb_build_object(
      'version',1,'folio',o.folio,'fecha',o.fecha,'cliente',c.nombre,'equipo',e.detalle,
      'falla',o.falla,'accesorios',o.accesorios,'danos',o.danos,'enciende',o.enciende,'costo',o.costo,
      'alcance','Se autoriza la revisión para identificar la falla y preparar un presupuesto. Para reparar hace falta una aprobación adicional.',
      'taller','TuBit Técnico','canal',p->>'canal'));
    delete from borradores where intento=clave;
    return jsonb_build_object('id',o.id);
  elsif accion='estado' then
    update ordenes set estado=p->>'estado', diagnostico=p->>'diagnostico',
      contacto=nullif(p->>'contacto','')::date where id=(p->>'id')::uuid returning * into strict o;
    insert into eventos(orden,estado,motivo) values(o.id,o.estado,nullif(trim(p->>'motivo'),''));
    return jsonb_build_object('id',o.id);
  elsif accion='ficha' then
    select jsonb_build_object(
      'id',o1.id,'estado',o1.estado,'contacto',o1.contacto,'diagnostico',o1.diagnostico,
      'preservar',o1.preservar,'telefono',c1.telefono,'constancia',k.documento,
      'eventos',(select jsonb_agg(jsonb_build_object('fecha',v.fecha,'estado',v.estado,'motivo',v.motivo,
        'responsable',t.nombre) order by v.fecha desc) from eventos v join tecnicos t on t.id=v.responsable where v.orden=o1.id)
    ) into strict resultado from ordenes o1 join equipos e1 on e1.id=o1.equipo
      join clientes c1 on c1.id=e1.cliente join constancias k on k.orden=o1.id
      where o1.id=(p->>'id')::uuid and k.version=1;
    return resultado;
  end if;
  raise exception 'acción inválida';
end $$;
revoke all on function public.taller(text,jsonb) from public,anon;
grant execute on function public.taller(text,jsonb) to authenticated;
