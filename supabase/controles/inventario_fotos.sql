-- Sólo lectura. Ejecutar con visibilidad completa de ambos depósitos y del taller.
-- Repetir cuando hayan terminado cargas y retiros antes de investigar diferencias.
-- Si purgas_en_uso es positivo, revisar la cola antes de procesar retiros.
-- Se cuenta una purga por id aunque afecte al original y la miniatura.
with esperados(deposito) as (
  values ('taller-privado'), ('taller-publicaciones')
), referencias as (
  select 'taller-privado' as deposito, prefijo || f.id::text as ruta
    from taller_privado.fotos f cross join (values ('original/'), ('mini/')) p(prefijo)
  union all
  select 'taller-publicaciones', 'publico/' || id::text from taller_privado.derivados
), pendientes as (
  select 'taller-privado' as deposito, prefijo || id::text as ruta, id
    from taller_privado.purgas cross join (values ('original/'), ('mini/')) p(prefijo)
    where clase = 'original'
  union all
  select 'taller-publicaciones', 'publico/' || id::text, id from taller_privado.purgas where clase = 'publico'
), objetos as (
  select bucket_id as deposito, name as ruta from storage.objects
    where bucket_id in (select deposito from esperados)
)
select
  (select count(*) from esperados e where not exists
    (select from storage.buckets b where b.id = e.deposito)) as depositos_faltantes,
  (select count(*) from storage.buckets where id in (select deposito from esperados)
    and public is true) as depositos_publicos,
  count(distinct p.id) filter (where r.ruta is not null) as purgas_en_uso,
  count(*) filter (where r.ruta is not null and o.ruta is not null) as vinculados,
  count(*) filter (where o.ruta is null) as faltantes,
  count(*) filter (where r.ruta is null and p.ruta is not null) as retiro_pendiente,
  count(*) filter (where r.ruta is null and p.ruta is null) as sin_referencia
from referencias r full join objetos o using (deposito, ruta)
left join pendientes p using (deposito, ruta);
