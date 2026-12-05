-- The maintainer marks feedback as read, optionally with an answer, and the
-- sender is told by mail when there is an address to tell them at.

ALTER TABLE public.feedback
    ADD COLUMN reviewed_at timestamp with time zone,
    ADD COLUMN response text,
    ADD COLUMN thanked_at timestamp with time zone;
