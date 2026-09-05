CREATE POLICY "messages media upload" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'messages' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "messages media read" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'messages');

CREATE POLICY "messages media delete own" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'messages' AND (storage.foldername(name))[1] = auth.uid()::text);
