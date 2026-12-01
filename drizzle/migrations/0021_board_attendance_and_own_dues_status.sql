DROP POLICY "attendance peda insert" ON public.attendance;
CREATE POLICY "attendance peda insert"
ON public.attendance FOR INSERT TO authenticated
WITH CHECK (
  private.is_active_member(auth.uid())
  AND member_id <> auth.uid()
  AND (private.in_department(auth.uid(), 'Pédagogique') OR private.in_department(auth.uid(), 'Direction & Stratégie'))
  AND NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = member_id AND p.is_board
  )
);

DROP POLICY "attendance peda update" ON public.attendance;
CREATE POLICY "attendance peda update"
ON public.attendance FOR UPDATE TO authenticated
USING (
  private.is_active_member(auth.uid())
  AND (private.in_department(auth.uid(), 'Pédagogique') OR private.in_department(auth.uid(), 'Direction & Stratégie'))
)
WITH CHECK (
  private.is_active_member(auth.uid())
  AND (private.in_department(auth.uid(), 'Pédagogique') OR private.in_department(auth.uid(), 'Direction & Stratégie'))
  AND NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = member_id AND p.is_board
  )
);

CREATE POLICY "tx board member own dues read"
ON public.transactions FOR SELECT TO authenticated
USING (
  member_id = auth.uid()
  AND type = 'Entrée'
  AND categorie = 'Cotisation bureau'
  AND EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.active AND p.is_board
  )
);