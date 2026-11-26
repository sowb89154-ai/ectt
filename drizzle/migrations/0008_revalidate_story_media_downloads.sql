DROP POLICY IF EXISTS "Membres voient les medias stories" ON storage.objects;

CREATE POLICY "Membres voient les medias stories"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'stories'
  AND private.is_active_member(auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.stories s
    WHERE s.media_url = objects.name
      AND s.expires_at > now()
  )
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR private.is_active_member(auth.uid())
  )
);