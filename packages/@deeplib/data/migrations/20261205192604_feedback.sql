-- Feedback is stored first and mailed afterwards, so that a mail failure
-- doesn't lose it. The author is kept only while the account exists.

CREATE TABLE public.feedback (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    user_id character(21) REFERENCES public.users (id) ON DELETE SET NULL,
    message text NOT NULL,
    reply_email text,
    page_path text,
    user_agent text,
    notified_at timestamp with time zone
);

CREATE INDEX feedback_created_at_idx ON public.feedback (created_at);
