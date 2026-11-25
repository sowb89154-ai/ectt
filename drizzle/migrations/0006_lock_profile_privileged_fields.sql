CREATE OR REPLACE FUNCTION public.guard_profile_fields() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF pg_trigger_depth() > 1 THEN RETURN NEW; END IF;
  IF auth.uid() IS NULL OR private.is_president(auth.uid()) OR private.has_role(auth.uid(), 'admin') THEN RETURN NEW; END IF;
  NEW.department_id := OLD.department_id;
  NEW.pole := OLD.pole;
  NEW.fonction := OLD.fonction;
  NEW.points := OLD.points;
  NEW.badge := OLD.badge;
  NEW.active := OLD.active;
  NEW.is_board := OLD.is_board;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.guard_profile_fields() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guard_profile_fields ON public.profiles;
CREATE TRIGGER guard_profile_fields BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.guard_profile_fields();

DROP POLICY IF EXISTS "points peda write" ON public.point_events;
CREATE POLICY "points peda write" ON public.point_events FOR INSERT TO authenticated
WITH CHECK (member_id <> auth.uid() AND (private.in_department(auth.uid(), 'Pédagogique') OR private.in_department(auth.uid(), 'Direction & Stratégie')));

DROP POLICY IF EXISTS "attendance peda insert" ON public.attendance;
CREATE POLICY "attendance peda insert" ON public.attendance FOR INSERT TO authenticated
WITH CHECK (member_id <> auth.uid() AND (private.in_department(auth.uid(), 'Pédagogique') OR private.in_department(auth.uid(), 'Direction & Stratégie')));
DROP POLICY IF EXISTS "attendance peda update" ON public.attendance;
CREATE POLICY "attendance peda update" ON public.attendance FOR UPDATE TO authenticated
USING (private.in_department(auth.uid(), 'Pédagogique') OR private.in_department(auth.uid(), 'Direction & Stratégie'))
WITH CHECK (member_id <> auth.uid() AND (private.in_department(auth.uid(), 'Pédagogique') OR private.in_department(auth.uid(), 'Direction & Stratégie')));

DROP POLICY IF EXISTS "sessions readable" ON public.sessions;
CREATE POLICY "sessions readable" ON public.sessions FOR SELECT TO authenticated USING (private.is_active_member(auth.uid()));
DROP POLICY IF EXISTS "ann readable" ON public.announcements;
CREATE POLICY "ann readable" ON public.announcements FOR SELECT TO authenticated USING (private.is_active_member(auth.uid()));
DROP POLICY IF EXISTS "departments readable" ON public.departments;
CREATE POLICY "departments readable" ON public.departments FOR SELECT TO authenticated USING (private.is_active_member(auth.uid()));