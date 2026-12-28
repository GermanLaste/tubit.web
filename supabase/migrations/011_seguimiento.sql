-- Aplicar después de actualizar el panel y la API. Las fichas abiertas con
-- el contrato anterior deben recargarse. No depende del respaldo opcional 010.
alter table taller_privado.eventos
  add column revision_estado integer check (revision_estado > 0),
  add column intento_estado uuid,
  add column huella_estado bytea,
  add constraint evento_seguimiento_completo check (
    num_nonnulls(revision_estado, intento_estado, huella_estado) in (0, 3)
  ),
  add unique (orden, revision_estado),
  add unique (orden, intento_estado);

-- El despachador de 005 mantiene la autorización y los permisos por orden.
-- Reutilizar las operaciones anteriores sin duplicar constancias ni proyecciones.
alter function taller_privado.recepcion(text,jsonb) rename to recepcion_inicial;
create function taller_privado.recepcion(accion text, p jsonb) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,taller_privado as $$
declare
  clave uuid;
  revision integer;
  intento uuid;
  huella bytea;
  previo eventos;
begin
  if not habilitado() then raise insufficient_privilege; end if;
  if accion not in ('ficha','estado') then return recepcion_inicial(accion,p); end if;
  clave := (p->>'id')::uuid;
  -- Serializar escrituras y mantener la revisión y la ficha en la misma lectura.
  if accion='estado' then
    perform 1 from ordenes where id=clave for update;
  else
    perform 1 from ordenes where id=clave for share;
  end if;
  if not found then raise insufficient_privilege; end if;
  select coalesce(max(revision_estado),0) into revision from eventos where orden=clave;
  if accion='ficha' then
    return recepcion_inicial(accion,p)||jsonb_build_object('revisionEstado',revision);
  end if;

  intento := (p->>'intento')::uuid;
  if intento is null or p->>'revisionEstado' is null then
    raise exception using errcode='PT409',message='volver a abrir la ficha';
  end if;
  -- La huella permite comprobar un reintento incluso después de otro cambio,
  -- sin copiar el texto del diagnóstico privado al historial.
  huella := sha256(convert_to(p::text,'UTF8'));
  select * into previo from eventos where orden=clave and intento_estado=intento;
  if found then
    if previo.responsable <> auth.uid() or previo.huella_estado <> huella then
      raise exception using errcode='PT409',message='intento diferente';
    end if;
    return jsonb_build_object('id',clave);
  end if;
  if (p->>'revisionEstado')::integer <> revision then
    raise exception using errcode='PT409',message='ficha desactualizada';
  end if;
  update ordenes set estado=p->>'estado', diagnostico=p->>'diagnostico',
    contacto=nullif(p->>'contacto','')::date where id=clave;
  if not found then raise insufficient_privilege; end if;
  insert into eventos(orden,estado,motivo,revision_estado,intento_estado,huella_estado)
    values(clave,p->>'estado',nullif(trim(p->>'motivo'),''),revision+1,intento,huella);
  return jsonb_build_object('id',clave);
end $$;
revoke all on function taller_privado.recepcion(text,jsonb) from public,anon;
grant execute on function taller_privado.recepcion(text,jsonb) to authenticated;
