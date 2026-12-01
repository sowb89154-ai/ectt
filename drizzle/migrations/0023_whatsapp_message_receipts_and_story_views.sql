DROP POLICY IF EXISTS "reads own" ON public.message_reads;
CREATE POLICY "message reads visible to reader and private sender"
ON public.message_reads
FOR SELECT
TO authenticated
USING (
  user_id = auth.uid()
  OR EXISTS (
    SELECT 1
    FROM public.messages m
    WHERE m.id = message_reads.message_id
      AND m.sender_id = auth.uid()
      AND m.recipient_id = message_reads.user_id
  )
);

DROP POLICY IF EXISTS "reads insert" ON public.message_reads;
CREATE POLICY "active members mark readable incoming messages"
ON public.message_reads
FOR INSERT
TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND private.is_active_member(auth.uid())
  AND EXISTS (
    SELECT 1
    FROM public.messages m
    WHERE m.id = message_reads.message_id
      AND m.sender_id <> auth.uid()
  )
);

DROP POLICY IF EXISTS "story views insert" ON public.story_views;
CREATE POLICY "active members view active stories"
ON public.story_views
FOR INSERT
TO authenticated
WITH CHECK (
  viewer_id = auth.uid()
  AND private.is_active_member(auth.uid())
  AND EXISTS (
    SELECT 1
    FROM public.stories s
    WHERE s.id = story_views.story_id
      AND s.expires_at > now()
  )
);

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.message_reads;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;