-- Replace the security definer view with a dedicated private-contacts table
DROP VIEW IF EXISTS public.member_directory;

CREATE TABLE IF NOT EXISTS public.profile_contacts (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL DEFAULT '',
  telephone text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.profile_contacts (user_id, email, telephone)
SELECT id, email, telephone FROM public.profiles
ON CONFLICT (user_id) DO NOTHING;

GRANT SELECT, INSERT, UPDATE ON public.profile_contacts TO authenticated;
GRANT ALL ON public.profile_contacts TO service_role;
ALTER TABLE public.profile_contacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "contacts readable by self or board" ON public.profile_contacts
FOR SELECT TO authenticated
USING (user_id = auth.uid() OR private.is_board(auth.uid()));

CREATE POLICY "contacts insert own" ON public.profile_contacts
FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "contacts update own or president" ON public.profile_contacts
FOR UPDATE TO authenticated
USING (user_id = auth.uid() OR private.is_president(auth.uid()))
WITH CHECK (user_id = auth.uid() OR private.is_president(auth.uid()));

-- Remove sensitive columns from the broadly readable profiles table
ALTER TABLE public.profiles DROP COLUMN IF EXISTS email;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS telephone;

DROP POLICY IF EXISTS "profiles readable by self or board" ON public.profiles;
CREATE POLICY "profiles readable by members" ON public.profiles
FOR SELECT TO authenticated USING (true);

-- Keep signup trigger in sync
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, private
AS $function$
BEGIN
  INSERT INTO public.profiles (id, prenom, nom)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'prenom',''), COALESCE(NEW.raw_user_meta_data->>'nom',''))
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.profile_contacts (user_id, email)
  VALUES (NEW.id, COALESCE(NEW.email,''))
  ON CONFLICT (user_id) DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'membre') ON CONFLICT DO NOTHING;
  IF lower(COALESCE(NEW.email,'')) = 'sowb89154@gmail.com' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'president') ON CONFLICT DO NOTHING;
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END; $function$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;