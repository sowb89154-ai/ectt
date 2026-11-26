ALTER TABLE public.announcements
  ADD COLUMN attachment_path text,
  ADD COLUMN attachment_name text,
  ADD COLUMN attachment_type text;

ALTER TABLE public.resources
  ADD COLUMN attachment_path text,
  ADD COLUMN attachment_name text,
  ADD COLUMN attachment_type text;

CREATE POLICY "announcement attachments read"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'announcements'
  AND private.is_active_member(auth.uid())
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM public.announcements a
      WHERE a.attachment_path = objects.name
    )
  )
);

CREATE POLICY "announcement attachments insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'announcements'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND (
    private.in_department(auth.uid(), 'Communication & Relations')
    OR private.in_department(auth.uid(), 'Direction & Stratégie')
  )
);

CREATE POLICY "announcement attachments delete own"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'announcements'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND (
    private.in_department(auth.uid(), 'Communication & Relations')
    OR private.in_department(auth.uid(), 'Direction & Stratégie')
  )
);

CREATE POLICY "resource attachments read"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'resources'
  AND private.is_active_member(auth.uid())
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM public.resources r
      WHERE r.attachment_path = objects.name
        AND (
          r.validated
          OR private.in_department(auth.uid(), 'Pédagogique')
          OR private.in_department(auth.uid(), 'Direction & Stratégie')
        )
    )
  )
);

CREATE POLICY "resource attachments insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'resources'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND private.in_department(auth.uid(), 'Pédagogique')
);

CREATE POLICY "resource attachments delete own"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'resources'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND private.in_department(auth.uid(), 'Pédagogique')
);