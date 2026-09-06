ALTER TABLE public.departments
  ADD COLUMN IF NOT EXISTS objectifs text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS liens_externes jsonb NOT NULL DEFAULT '[]'::jsonb;