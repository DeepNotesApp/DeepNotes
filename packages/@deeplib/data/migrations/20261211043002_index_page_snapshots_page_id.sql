-- migrate:no-transaction
CREATE INDEX CONCURRENTLY IF NOT EXISTS page_snapshots_page_id_idx ON public.page_snapshots (page_id);
