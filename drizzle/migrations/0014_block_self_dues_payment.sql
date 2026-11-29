DROP POLICY IF EXISTS "tx admin dept insert" ON public.transactions;
CREATE POLICY "tx admin dept insert" ON public.transactions FOR INSERT TO authenticated
WITH CHECK (private.in_department(auth.uid(), 'Administration'::text) AND (member_id IS NULL OR member_id <> auth.uid()));