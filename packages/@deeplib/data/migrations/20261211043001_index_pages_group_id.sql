-- migrate:no-transaction
CREATE INDEX CONCURRENTLY IF NOT EXISTS pages_group_id_idx ON public.pages (group_id);
