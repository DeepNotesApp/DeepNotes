-- What the last refresh of a session replaced, so that a browser whose answer
-- was lost can be given it again instead of being logged out.
ALTER TABLE public.sessions
    ADD COLUMN IF NOT EXISTS previous_refresh_code character(21),
    ADD COLUMN IF NOT EXISTS previous_encryption_key bytea,
    ADD COLUMN IF NOT EXISTS refresh_attempt_hash bytea;
