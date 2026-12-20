-- Where a sign-up came from, for the counts in the usage report: a tag from a link the
-- maintainer placed (?ref=), and an optional pick from a short list. Both are tiny plaintext
-- values the client may send at registration; the checks repeat the allowlist of
-- `@deeplib/misc` (signup-source.ts), so a value outside it cannot be stored whoever wrote it.
-- `is_canary` marks the test identity of the daily live check, so no number counts it.
-- Added with defaults and no rewrite of the table; the code already live neither reads nor writes them.

ALTER TABLE public.users
    ADD COLUMN signup_ref text
        CONSTRAINT users_signup_ref_check CHECK (signup_ref ~ '^[a-z0-9_-]{1,32}$'),
    ADD COLUMN signup_heard_from text
        CONSTRAINT users_signup_heard_from_check CHECK (
            signup_heard_from IN ('search', 'hacker-news', 'reddit', 'github', 'friend', 'video', 'other')
        ),
    ADD COLUMN is_canary boolean DEFAULT false NOT NULL;
