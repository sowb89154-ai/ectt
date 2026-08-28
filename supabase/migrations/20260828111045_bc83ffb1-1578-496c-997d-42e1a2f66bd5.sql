ALTER TABLE public.departments ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true;

ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS module text NOT NULL DEFAULT 'general';
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS old_value text;
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS new_value text;

DROP POLICY IF EXISTS "points peda write" ON public.point_events;
CREATE POLICY "points peda write" ON public.point_events FOR INSERT TO authenticated
  WITH CHECK (private.in_department(auth.uid(), 'Pédagogique') OR private.in_department(auth.uid(), 'Direction & Stratégie'));
DROP POLICY IF EXISTS "points peda delete" ON public.point_events;
CREATE POLICY "points peda delete" ON public.point_events FOR DELETE TO authenticated
  USING (private.in_department(auth.uid(), 'Pédagogique') OR private.in_department(auth.uid(), 'Direction & Stratégie'));

DROP POLICY IF EXISTS "attendance peda insert" ON public.attendance;
CREATE POLICY "attendance peda insert" ON public.attendance FOR INSERT TO authenticated
  WITH CHECK (private.in_department(auth.uid(), 'Pédagogique') OR private.in_department(auth.uid(), 'Direction & Stratégie'));
DROP POLICY IF EXISTS "attendance peda update" ON public.attendance;
CREATE POLICY "attendance peda update" ON public.attendance FOR UPDATE TO authenticated
  USING (private.in_department(auth.uid(), 'Pédagogique') OR private.in_department(auth.uid(), 'Direction & Stratégie'))
  WITH CHECK (private.in_department(auth.uid(), 'Pédagogique') OR private.in_department(auth.uid(), 'Direction & Stratégie'));
DROP POLICY IF EXISTS "attendance peda delete" ON public.attendance;
CREATE POLICY "attendance peda delete" ON public.attendance FOR DELETE TO authenticated
  USING (private.in_department(auth.uid(), 'Pédagogique') OR private.in_department(auth.uid(), 'Direction & Stratégie'));

DROP POLICY IF EXISTS "sessions peda insert" ON public.sessions;
CREATE POLICY "sessions peda insert" ON public.sessions FOR INSERT TO authenticated
  WITH CHECK (private.in_department(auth.uid(), 'Pédagogique') OR private.in_department(auth.uid(), 'Direction & Stratégie'));
DROP POLICY IF EXISTS "sessions peda update" ON public.sessions;
CREATE POLICY "sessions peda update" ON public.sessions FOR UPDATE TO authenticated
  USING (private.in_department(auth.uid(), 'Pédagogique') OR private.in_department(auth.uid(), 'Direction & Stratégie'))
  WITH CHECK (private.in_department(auth.uid(), 'Pédagogique') OR private.in_department(auth.uid(), 'Direction & Stratégie'));
DROP POLICY IF EXISTS "sessions peda delete" ON public.sessions;
CREATE POLICY "sessions peda delete" ON public.sessions FOR DELETE TO authenticated
  USING (private.in_department(auth.uid(), 'Pédagogique') OR private.in_department(auth.uid(), 'Direction & Stratégie'));