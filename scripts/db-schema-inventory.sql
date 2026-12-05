-- One line per table, column, constraint, index, function, trigger and type of
-- the public schema, in a stable order, to compare two databases with diff:
--
--   psql "$URL_A" -At -F ' | ' -f scripts/db-schema-inventory.sql > a.txt
--   psql "$URL_B" -At -F ' | ' -f scripts/db-schema-inventory.sql > b.txt
--   diff a.txt b.txt
--
-- To adopt a database that predates the migrations (docs/MIGRATIONS.md), compare
-- it with one built by `pnpm db:migrate`. The tables knex_migrations(_lock), locks,
-- rate_limits and pubsub_messages are not part of the schema and may be on either side.
-- Read-only. Works on PostgreSQL 15 to 18.
select kind, name, def from (
 select 'ext' kind, extname name, '' def from pg_extension where extname<>'plpgsql'
 union all select 'rel', c.relname, c.relkind::text||' '||case c.relpersistence when 'u' then 'UNLOGGED' else '' end from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','v','m','S','p')
 union all select 'col', c.relname||'.'||a.attname, format_type(a.atttypid,a.atttypmod)||' notnull='||a.attnotnull||' default='||coalesce(pg_get_expr(d.adbin,d.adrelid),'')||' ident='||a.attidentity::text||' gen='||a.attgenerated::text from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where n.nspname='public' and c.relkind='r' and a.attnum>0 and not a.attisdropped
 union all select 'con', conrelid::regclass::text||'.'||conname, pg_get_constraintdef(oid) from pg_constraint where connamespace='public'::regnamespace and contype <> 'n'
 union all select 'idx', tablename||'.'||indexname, indexdef from pg_indexes where schemaname='public'
 union all select 'fn', p.proname||'('||pg_get_function_identity_arguments(p.oid)||')', md5(pg_get_functiondef(p.oid)) from pg_proc p where p.pronamespace='public'::regnamespace and not exists (select 1 from pg_depend d where d.objid=p.oid and d.deptype='e')
 union all select 'trg', tgrelid::regclass::text||'.'||tgname, pg_get_triggerdef(oid) from pg_trigger where not tgisinternal
 union all select 'typ', t.typname, t.typtype::text from pg_type t where t.typnamespace='public'::regnamespace and t.typtype in ('e','d','c') and not exists (select 1 from pg_class c where c.reltype=t.oid)
) x order by 1,2
