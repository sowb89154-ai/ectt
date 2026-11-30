DROP POLICY IF EXISTS "resources peda insert" ON public.resources;
CREATE POLICY "resources member insert"
ON public.resources
FOR INSERT
TO authenticated
WITH CHECK (
  private.is_active_member(auth.uid())
  AND created_by = auth.uid()
  AND (
    validated = false
    OR private.in_department(auth.uid(), 'Pédagogique')
  )
);

CREATE POLICY "resources own pending read"
ON public.resources
FOR SELECT
TO authenticated
USING (
  private.is_active_member(auth.uid())
  AND created_by = auth.uid()
  AND validated = false
);

DROP POLICY IF EXISTS "resource attachments insert" ON storage.objects;
CREATE POLICY "resource attachments insert"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'resources'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND private.is_active_member(auth.uid())
);

CREATE POLICY "resource attachments delete pending own"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'resources'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND private.is_active_member(auth.uid())
  AND NOT EXISTS (
    SELECT 1
    FROM public.resources r
    WHERE r.attachment_path = objects.name
      AND r.validated
  )
);