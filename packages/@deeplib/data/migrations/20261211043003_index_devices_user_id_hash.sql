-- migrate:no-transaction
CREATE INDEX CONCURRENTLY IF NOT EXISTS devices_user_id_hash_idx ON public.devices (user_id, hash);
