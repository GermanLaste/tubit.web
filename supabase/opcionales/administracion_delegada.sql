-- Después de invitado.sql y 017. Instalar no concede permisos a ninguna cuenta.
-- El indicador administrador de tecnicos sigue identificando al titular único.
alter table taller_privado.tecnicos add column delegada_desde timestamptz
  check (delegada_desde is null or (not administrador and correo_invitado is not null));
revoke update(delegada_desde) on taller_privado.tecnicos from public, anon, authenticated;

-- La misma decisión protege el panel, las funciones y las políticas de Storage.
-- Sólo una contraseña usada después de la delegación activa el nuevo permiso.
create function taller_privado.rol_taller() returns text
language sql stable security definer set search_path='' as $$
  select case
    when t.administrador and t.correo_ingreso is null and auth.jwt()->>'aal'='aal2'
      then 'titular'
    when auth.jwt()->>'aal'='aal1' and coalesce(auth.jwt()->>'phone','')='' then
      case
        when t.administrador and t.correo_ingreso=lower(auth.jwt()->>'email')
          and (sesion.metodo in ('otp','magiclink') or sesion.clave >= t.clave_desde)
          then 'titular'
        when not t.administrador and t.correo_invitado=lower(auth.jwt()->>'email')
          and sesion.metodo in ('password','otp','magiclink')
          and exists (select 1 from auth.users u where u.id=t.id
            and lower(u.email)=t.correo_invitado and u.email_confirmed_at is not null
            and u.deleted_at is null and not u.is_anonymous)
          then case when sesion.clave >= t.delegada_desde then 'delegado' else 'tecnico' end
      end
  end
  from taller_privado.tecnicos t
  cross join (
    select auth.jwt() #>> '{amr,0,method}' as metodo,
      case when auth.jwt() #>> '{amr,0,method}'='password'
        and auth.jwt() #>> '{amr,0,timestamp}' ~ '^[0-9]{1,11}$'
        then to_timestamp((auth.jwt() #>> '{amr,0,timestamp}')::bigint) end as clave
  ) sesion
  where t.id=auth.uid() and t.habilitado
$$;
revoke all on function taller_privado.rol_taller() from public, anon, authenticated;

-- Conservar las funciones a las que ya apuntan las políticas de acceso.
create or replace function taller_privado.habilitado() returns boolean
language sql stable security definer set search_path='' as $$
  select taller_privado.rol_taller() is not null
$$;
create or replace function taller_privado.admin() returns boolean
language sql stable security definer set search_path='' as $$
  select coalesce(taller_privado.rol_taller() in ('titular','delegado'),false)
$$;
revoke all on function taller_privado.admin(), taller_privado.habilitado() from public, anon;
grant execute on function taller_privado.admin(), taller_privado.habilitado() to authenticated;

-- Mantener el contrato de sesión del titular y del técnico sin delegación.
alter function public.taller(text,jsonb) set schema taller_privado;
alter function taller_privado.taller(text,jsonb) rename to taller_sin_delegacion;
create function public.taller(accion text,p jsonb default '{}') returns jsonb
language plpgsql security invoker set search_path=pg_catalog,taller_privado as $$
declare
  resultado jsonb;
begin
  resultado := taller_sin_delegacion(accion,p);
  if accion='sesion' and resultado->>'administrador'='false' and admin() then
    return resultado || '{"adminDelegado":true}'::jsonb;
  end if;
  return resultado;
end $$;
revoke all on function public.taller(text,jsonb) from public, anon;
grant execute on function public.taller(text,jsonb) to authenticated;
