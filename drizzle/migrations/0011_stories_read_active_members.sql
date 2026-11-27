DROP POLICY IF EXISTS "stories read" ON public.stories;
CREATE POLICY "stories read" ON public.stories FOR SELECT TO authenticated
USING (expires_at > now() AND private.is_active_member(auth.uid()));