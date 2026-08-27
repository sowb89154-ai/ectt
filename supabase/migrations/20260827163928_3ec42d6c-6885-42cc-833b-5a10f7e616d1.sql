-- 1. Move RLS helper functions out of the API-exposed schema
CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

ALTER FUNCTION public.has_role(uuid, public.app_role) SET SCHEMA private;
ALTER FUNCTION public.is_president(uuid) SET SCHEMA private;
ALTER FUNCTION public.is_board(uuid) SET SCHEMA private;
ALTER FUNCTION public.in_department(uuid, text) SET SCHEMA private;
ALTER FUNCTION public.user_department(uuid) SET SCHEMA private;

CREATE OR REPLACE FUNCTION private.in_department(_user_id uuid, _dept text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, private
AS $$
  SELECT private.is_president(_user_id)
      OR COALESCE(private.user_department(_user_id) = _dept, false)
$$;

REVOKE ALL ON FUNCTION private.has_role(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_president(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_board(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.in_department(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.user_department(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.has_role(uuid, public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_president(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_board(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.in_department(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.user_department(uuid) TO authenticated, service_role;

-- 2. Restrict user_roles reads to own row or board members
DROP POLICY IF EXISTS "roles readable" ON public.user_roles;
CREATE POLICY "roles readable by self or board" ON public.user_roles
FOR SELECT TO authenticated
USING (user_id = auth.uid() OR private.is_board(auth.uid()));

-- 3. Hide email / telephone: restrict profiles reads, expose safe directory view
DROP POLICY IF EXISTS "profiles readable by members" ON public.profiles;
CREATE POLICY "profiles readable by self or board" ON public.profiles
FOR SELECT TO authenticated
USING (id = auth.uid() OR private.is_board(auth.uid()));

CREATE OR REPLACE VIEW public.member_directory
WITH (security_invoker = false) AS
SELECT id, prenom, nom, pole, fonction, points, badge, active, photo_url, department_id, created_at
FROM public.profiles;

REVOKE ALL ON public.member_directory FROM PUBLIC, anon;
GRANT SELECT ON public.member_directory TO authenticated;
GRANT SELECT ON public.member_directory TO service_role;