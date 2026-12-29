-- La revisión viaja en el JSON privado que ya devuelven las dos formas de "hoy".
-- No forma parte de la huella de recepción ni de los documentos impresos.
update taller_privado.borradores
set datos = datos || jsonb_build_object('revisionBorrador',1,'fechaBorrador',fecha);

alter function public.taller(text,jsonb) set schema taller_privado;
alter function taller_privado.taller(text,jsonb) rename to taller_014;
create function public.taller(accion text,p jsonb default '{}') returns jsonb
language plpgsql security invoker set search_path=pg_catalog,taller_privado as $$
declare
  clave uuid;
  base integer;
  vigente integer;
  anterior jsonb;
  datos jsonb;
begin
  if accion not in ('recibir','borrador') then return taller_014(accion,p); end if;
  if not habilitado() or not admin() then raise insufficient_privilege; end if;
  clave := (p->>'intento')::uuid;
  base := coalesce((p->>'revisionBorrador')::integer,0);
  datos := p-'revisionBorrador'-'fechaBorrador';
  -- Usar el mismo bloqueo que eliminarBorrador y recibir, incluso antes del alta.
  perform pg_advisory_xact_lock(hashtextextended(clave::text,0));
  if exists(select from ordenes where intento=clave) then
    -- Reintentar la impresión se resuelve contra la huella de la constancia.
    if accion='recibir' then return taller_014(accion,datos); end if;
    raise exception using errcode='PT409', message='recepción confirmada';
  end if;
  select b.datos into anterior from borradores b where b.intento=clave for update;
  vigente := coalesce((anterior->>'revisionBorrador')::integer,0);
  -- Una respuesta perdida admite repetir el mismo contenido sin otra revisión.
  if accion='borrador' and base=vigente-1 and
     datos=(anterior-'revisionBorrador'-'fechaBorrador') then
    return '{}';
  end if;
  if base<>vigente then
    raise exception using errcode='PT409', message='borrador cambiado';
  end if;
  if accion='borrador' then
    datos := datos || jsonb_build_object('revisionBorrador',vigente+1,'fechaBorrador',now());
  end if;
  return taller_014(accion,datos);
end $$;
revoke all on function public.taller(text,jsonb) from public,anon;
grant execute on function public.taller(text,jsonb) to authenticated;
