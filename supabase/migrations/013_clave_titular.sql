-- Optativo. Aplicar después de 009. La contraseña comienza deshabilitada.
alter table taller_privado.tecnicos add column clave_desde timestamptz
  check (clave_desde is null or (administrador and correo_ingreso is not null));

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
        and (
          auth.jwt() #>> '{amr,0,method}' in ('otp','magiclink')
          or (
            t.clave_desde is not null
            and auth.jwt() #>> '{amr,0,method}'='password'
            and case when auth.jwt() #>> '{amr,0,timestamp}' ~ '^[0-9]{1,11}$'
              then (auth.jwt() #>> '{amr,0,timestamp}')::bigint >= extract(epoch from t.clave_desde)
              else false end
          )
        )
      )
    )
  )
$$;
revoke all on function taller_privado.admin() from public,anon;
grant execute on function taller_privado.admin() to authenticated;

-- Sólo el titular con un enlace reciente puede registrar la renovación.
-- La API llama a esta función después del cambio confirmado en Auth.
grant update(clave_desde) on taller_privado.tecnicos to authenticated;
create policy renovar_clave on taller_privado.tecnicos for update to authenticated
  using (
    id=(select auth.uid()) and administrador and (select taller_privado.admin())
    and (select auth.jwt()) #>> '{amr,0,method}' in ('otp','magiclink')
    and ((select auth.jwt()) #>> '{amr,0,timestamp}')::bigint
      between extract(epoch from now())-601 and extract(epoch from now())+30
  )
  with check (id=(select auth.uid()) and administrador and clave_desde=now());

create function public.renovar_clave_taller() returns boolean
language plpgsql security invoker set search_path='' as $$
begin
  update taller_privado.tecnicos set clave_desde=now()
    where id=auth.uid() and administrador and habilitado;
  return found;
end $$;
revoke all on function public.renovar_clave_taller() from public,anon;
grant execute on function public.renovar_clave_taller() to authenticated;
