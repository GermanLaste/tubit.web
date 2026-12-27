-- Opcional. Sin un correo fijado por el operador sigue rigiendo el doble factor.
-- No se toma el correo de metadatos editables ni se delega su elección al cliente.
alter table taller_privado.tecnicos add column correo_ingreso text
  check (correo_ingreso is null or (administrador and correo_ingreso like '%_@_%'));

create or replace function taller_privado.admin() returns boolean
language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from taller_privado.tecnicos t
    where t.id=auth.uid() and t.habilitado and t.administrador
    and (
      (t.correo_ingreso is null and auth.jwt()->>'aal'='aal2')
      or (
        t.correo_ingreso is not null
        and t.correo_ingreso=lower(auth.jwt()->>'email')
        and coalesce(auth.jwt()->>'phone','')=''
        and auth.jwt()->>'aal'='aal1'
        and auth.jwt() #>> '{amr,0,method}' in ('otp','magiclink')
      )
    )
  )
$$;
revoke all on function taller_privado.admin() from public,anon;
grant execute on function taller_privado.admin() to authenticated;
