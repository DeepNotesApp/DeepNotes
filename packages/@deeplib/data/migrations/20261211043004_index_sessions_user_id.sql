-- migrate:no-transaction
CREATE INDEX CONCURRENTLY IF NOT EXISTS sessions_user_id_idx ON public.sessions (user_id);
