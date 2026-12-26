-- Base nueva. Ningún bucket público y ninguna clave de servicio en Netlify.
-- La demo de disco no instala el esquema de Supabase Storage.
do $$
begin
  if to_regclass('storage.objects') is null then return; end if;
  if not exists (select 1 from storage.buckets where id='taller-privado' and not public)
    or not (select relrowsecurity from pg_class where oid='storage.objects'::regclass)
  then raise exception 'Revisá el bucket privado y las políticas de Storage'; end if;

  insert into storage.buckets(id,name,public,file_size_limit)
    values ('taller-publicaciones','taller-publicaciones',false,4194304);

  create policy tubit_leer on storage.objects for select to authenticated
    using (bucket_id in ('taller-privado','taller-publicaciones')
      and (select taller_privado.admin()));
  create policy tubit_agregar on storage.objects for insert to authenticated
    with check ((select taller_privado.admin()) and
      ((bucket_id='taller-privado' and name ~ '^(original|mini)/[a-f0-9-]{36}$')
      or (bucket_id='taller-publicaciones' and name ~ '^publico/[a-f0-9-]{36}$')));
  create policy tubit_borrar on storage.objects for delete to authenticated
    using (bucket_id in ('taller-privado','taller-publicaciones')
      and (select taller_privado.admin()));

  -- Una copia retirada deja de ser visible antes de la purga física.
  create policy tubit_galeria on storage.objects for select to anon
    using (bucket_id='taller-publicaciones' and name in (
      select 'publico/' || (foto->>'id')
      from jsonb_array_elements(public.galeria()) as trabajo,
        jsonb_array_elements(trabajo->'imagenes') as foto
    ));
end $$;
