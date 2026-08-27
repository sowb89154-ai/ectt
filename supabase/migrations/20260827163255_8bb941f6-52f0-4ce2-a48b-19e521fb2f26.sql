CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, prenom, nom, email)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'prenom',''), COALESCE(NEW.raw_user_meta_data->>'nom',''), COALESCE(NEW.email,''))
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'membre') ON CONFLICT DO NOTHING;
  IF lower(COALESCE(NEW.email,'')) = 'sowb89154@gmail.com' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'president') ON CONFLICT DO NOTHING;
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END; $$;

-- Si le compte président existe déjà, on lui attribue les rôles
INSERT INTO public.user_roles (user_id, role)
SELECT u.id, 'president'::public.app_role FROM auth.users u WHERE lower(u.email) = 'sowb89154@gmail.com'
ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles (user_id, role)
SELECT u.id, 'admin'::public.app_role FROM auth.users u WHERE lower(u.email) = 'sowb89154@gmail.com'
ON CONFLICT DO NOTHING;