-- Short-lived data every service shares: distributed locks, rate limit
-- counters and messages too long for a NOTIFY payload. The services used to
-- create these tables themselves, so a database that has run them already has
-- them: hence IF NOT EXISTS. UNLOGGED: losing the rows in a crash is harmless.

CREATE UNLOGGED TABLE IF NOT EXISTS public.locks (
    resource text PRIMARY KEY,
    token text NOT NULL,
    expires_at timestamptz NOT NULL
);

CREATE UNLOGGED TABLE IF NOT EXISTS public.rate_limits (
    key text PRIMARY KEY,
    count integer NOT NULL,
    expires_at timestamptz NOT NULL
);

CREATE UNLOGGED TABLE IF NOT EXISTS public.pubsub_messages (
    id bigserial PRIMARY KEY,
    channel text NOT NULL,
    data bytea NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
