-- There are no demo accounts, and no code reads the column.
ALTER TABLE public.users DROP COLUMN IF EXISTS demo;
