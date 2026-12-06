-- A deleted free page used to cost a slot instead of giving one back. Count
-- again what each Basic user really holds: free pages in the personal group,
-- not permanently deleted, without the main page made at sign-up.
-- Never raises a counter, so nobody loses a slot.

UPDATE public.users u
SET num_free_pages = LEAST(u.num_free_pages, held.count)
FROM (
    SELECT u2.id AS user_id, count(p.id)::integer AS count
    FROM public.users u2
    JOIN public.groups g ON g.id = u2.personal_group_id
    LEFT JOIN public.pages p
        ON p.group_id = g.id
        AND p.free
        AND p.id <> g.main_page_id
        AND (p.permanent_deletion_date IS NULL OR p.permanent_deletion_date >= now())
    GROUP BY u2.id
) held
WHERE held.user_id = u.id
    AND u.num_free_pages > held.count;
