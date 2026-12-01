DROP POLICY IF EXISTS "sessions peda insert" ON public.sessions;
CREATE POLICY "sessions peda insert" ON public.sessions
FOR INSERT TO authenticated
WITH CHECK (
  private.is_active_member(auth.uid())
  AND (
    private.in_department(auth.uid(), 'Pédagogique')
    OR private.in_department(auth.uid(), 'Direction & Stratégie')
  )
);