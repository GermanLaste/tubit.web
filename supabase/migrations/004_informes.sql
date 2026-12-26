-- Una revisión por guardado explícito. Sólo las versiones emitidas pueden reimprimirse.
create table taller_privado.informes (
  orden uuid not null references taller_privado.ordenes,
  revision integer not null check (revision > 0),
  intento uuid not null unique,
  version integer check (version > 0),
  responsable uuid not null default auth.uid() references taller_privado.tecnicos,
  fecha timestamptz not null default now(),
  pruebas text not null check (length(pruebas) <= 3000),
  resultado text not null check (length(resultado) <= 5000),
  recomendacion text not null check (length(recomendacion) <= 3000),
  check (version is null or resultado ~ '[^[:space:]]'),
  primary key (orden,revision),
  unique (orden,version)
);
alter table taller_privado.informes enable row level security;
revoke all on taller_privado.informes from public, anon, authenticated;
grant select,insert on taller_privado.informes to authenticated;
create policy tecnico on taller_privado.informes to authenticated
  using (taller_privado.habilitado()) with check (taller_privado.habilitado() and responsable=auth.uid());

create function public.informes(accion text, p jsonb) returns jsonb
language plpgsql security invoker set search_path = pg_catalog, taller_privado as $$
declare
  clave uuid;
  ingreso jsonb;
  ultima informes;
  numero integer;
  respuesta jsonb;
begin
  if not habilitado() then raise insufficient_privilege; end if;
  clave := (p->>'id')::uuid;
  if accion in ('guardarInforme','emitirInforme') then
    perform pg_advisory_xact_lock(hashtextextended(clave::text,1));
  elsif accion is distinct from 'verInforme' then
    raise exception 'acción inválida';
  end if;
  -- La constancia v1 es inmutable. Nunca se lee el diagnóstico privado.
  select documento into strict ingreso from constancias where orden=clave and version=1;
  select * into ultima from informes where orden=clave order by revision desc limit 1;
  if accion <> 'verInforme' then
    if ultima.intento is not null and ultima.intento=(p->>'intento')::uuid then
      if (ultima.version is not null) <> (accion='emitirInforme')
         or (ultima.pruebas,ultima.resultado,ultima.recomendacion) is distinct from
            (p->>'pruebas',p->>'resultado',p->>'recomendacion') then
        raise exception 'intento inválido';
      end if;
    else
      if (p->>'revision')::integer is distinct from coalesce(ultima.revision,0) then
        raise exception using errcode='PT409', message='revisión desactualizada';
      end if;
      if accion='emitirInforme' then
        select coalesce(max(version),0)+1 into numero from informes where orden=clave;
      end if;
      insert into informes(orden,revision,intento,version,pruebas,resultado,recomendacion)
        values(clave,coalesce(ultima.revision,0)+1,(p->>'intento')::uuid,numero,
               p->>'pruebas',p->>'resultado',p->>'recomendacion') returning * into ultima;
    end if;
  end if;
  select jsonb_build_object(
    'revision',coalesce(ultima.revision,0),
    'borrador',case when ultima.revision is not null and ultima.version is null then
      jsonb_build_object('pruebas',ultima.pruebas,'resultado',ultima.resultado,
                         'recomendacion',ultima.recomendacion) end,
    'cabecera',jsonb_build_object('folio',ingreso->'folio','taller',ingreso->'taller',
      'canal',ingreso->'canal','cliente',ingreso->'cliente','equipo',ingreso->'equipo'),
    'versiones',coalesce(jsonb_agg(jsonb_build_object(
      'fecha',fecha,'version',version,'pruebas',pruebas,'resultado',resultado,
      'recomendacion',recomendacion) order by version desc),'[]')
  ) into respuesta from informes where orden=clave and version is not null;
  return respuesta;
end $$;
revoke all on function public.informes(text,jsonb) from public, anon;
grant execute on function public.informes(text,jsonb) to authenticated;
