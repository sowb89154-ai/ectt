ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS media_url text;

DROP POLICY IF EXISTS "messages read" ON public.messages;
CREATE POLICY "messages read" ON public.messages FOR SELECT TO authenticated
USING (
  sender_id = auth.uid()
  OR recipient_id = auth.uid()
  OR (board_only AND private.is_board(auth.uid()))
  OR (recipient_id IS NULL AND department_id IS NULL AND NOT board_only)
  OR (department_id IS NOT NULL AND NOT board_only AND department_id = (SELECT profiles.department_id FROM public.profiles WHERE profiles.id = auth.uid()))
);
