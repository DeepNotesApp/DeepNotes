-- Deleting an account by mail, for who cannot log in. A row is a request: first
-- waiting for the link in the mail (`confirmed_at` null), then for `delete_at`,
-- when the scheduler deletes the account. The code in the link is stored only as
-- a hash, and changes meaning with the state: it confirms, then it cancels.

CREATE TABLE public.account_deletions (
    user_id character(21) PRIMARY KEY REFERENCES public.users (id) ON DELETE CASCADE,
    code_hash bytea NOT NULL UNIQUE,
    code_expires_at timestamp with time zone NOT NULL,
    confirmed_at timestamp with time zone,
    delete_at timestamp with time zone,
    CONSTRAINT account_deletions_state_check CHECK ((confirmed_at IS NULL) = (delete_at IS NULL))
);
