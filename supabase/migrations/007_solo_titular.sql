-- La única fila administradora corresponde al UUID configurado en TALLER_UID.
-- Exigir esa cuenta y aal2 también para las consultas directas por PostgREST.
create or replace function taller_privado.habilitado() returns boolean
language sql stable security invoker set search_path='' as $$
  select taller_privado.admin()
$$;
revoke all on function taller_privado.habilitado() from public, anon;
grant execute on function taller_privado.habilitado() to authenticated;

-- Conservar los perfiles históricos sin habilitar nuevas altas ni delegaciones.
revoke insert(id,nombre,habilitado), update(habilitado) on taller_privado.tecnicos from authenticated;
revoke update(tecnico) on taller_privado.ordenes from authenticated;
alter table taller_privado.ordenes alter column tecnico set default auth.uid();
