DROP POLICY "messages media read" ON storage.objects;
CREATE POLICY "messages media read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'messages' AND (
    owner_id = (select auth.uid()::text)
    OR EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.media_url = storage.objects.name
        AND (
          m.sender_id = (select auth.uid())
          OR m.recipient_id = (select auth.uid())
          OR (m.board_only AND private.is_board((select auth.uid())))
          OR (m.recipient_id IS NULL AND m.department_id IS NULL AND NOT m.board_only AND private.is_active_member((select auth.uid())))
          OR (m.department_id IS NOT NULL AND NOT m.board_only
              AND m.department_id = (SELECT p.department_id FROM public.profiles p WHERE p.id = (select auth.uid())))
        )
    )
  ));