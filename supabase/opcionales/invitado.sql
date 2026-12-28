-- Sólo para el taller que habilita un invitado, después de 007 a 009 y 013.
-- Ejecutar una vez en una transacción. Ninguna cuenta queda invitada al instalar.
alter table taller_privado.tecnicos add column correo_invitado text
  check (correo_invitado is null or (not administrador and correo_invitado like '%_@_%'));
create unique index invitado_unico on taller_privado.tecnicos ((true))
  where correo_invitado is not null;

create or replace function taller_privado.habilitado() returns boolean
language sql stable security definer set search_path='' as $$
  select taller_privado.admin() or exists (
    select 1 from taller_privado.tecnicos t
    where t.id=auth.uid() and t.habilitado and not t.administrador
      and t.correo_invitado=lower(auth.jwt()->>'email')
      and exists (select 1 from auth.users u where u.id=t.id and u.email_confirmed_at is not null
        and lower(u.email)=t.correo_invitado and u.deleted_at is null and not u.is_anonymous)
      and coalesce(auth.jwt()->>'phone','')=''
      and auth.jwt()->>'aal'='aal1'
      and auth.jwt() #>> '{amr,0,method}' in ('password','otp','magiclink')
  )
$$;
revoke all on function taller_privado.habilitado() from public,anon;
grant execute on function taller_privado.habilitado() to authenticated;

-- La política restrictiva asignada de 005 impide mover una orden ajena o
-- cambiar el responsable si no se es administrador. Mantener cerrado el alta.
grant update(tecnico) on taller_privado.ordenes to authenticated;
create policy solo_titular_fotos on taller_privado.fotos as restrictive to authenticated
  using (taller_privado.admin()) with check (taller_privado.admin());
create policy solo_titular_trabajos on taller_privado.trabajos as restrictive to authenticated
  using (taller_privado.admin()) with check (taller_privado.admin());

-- Sólo el operador puede reservar el rol para una invitación enviada por Auth.
-- habilitado() exige además que se haya confirmado ese mismo correo.
-- Una dirección nunca sustituye una cuenta ni modifica un rol existente.
create or replace function taller_privado.alta_invitado(cuenta uuid) returns void
language plpgsql security invoker set search_path='' as $$
declare correo text;
begin
  select lower(u.email) into strict correo from auth.users u
    where u.id=cuenta and u.email is not null and (u.email_confirmed_at is not null
      or (u.invited_at is not null and u.confirmation_sent_at is not null))
      and coalesce(u.phone,'')='' and u.deleted_at is null and not u.is_anonymous;
  if exists(select from taller_privado.tecnicos where administrador and correo_ingreso=correo)
    then raise insufficient_privilege; end if;
  insert into taller_privado.tecnicos(id,nombre,habilitado,administrador,correo_invitado)
    values(cuenta,'Técnico invitado',true,false,correo);
end $$;
revoke all on function taller_privado.alta_invitado(uuid) from public,anon,authenticated;
