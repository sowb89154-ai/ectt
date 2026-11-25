CREATE OR REPLACE FUNCTION private.is_active_member(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = _user_id AND active)
$$;
REVOKE ALL ON FUNCTION private.is_active_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_active_member(uuid) TO authenticated;

DROP POLICY "profiles readable by members" ON public.profiles;
CREATE POLICY "profiles readable by members" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR private.is_active_member(auth.uid()));

DROP POLICY "points readable" ON public.point_events;
CREATE POLICY "points readable" ON public.point_events FOR SELECT TO authenticated
  USING (member_id = auth.uid() OR private.is_active_member(auth.uid()));

DROP POLICY "attendance readable" ON public.attendance;
CREATE POLICY "attendance readable" ON public.attendance FOR SELECT TO authenticated
  USING (member_id = auth.uid() OR private.is_active_member(auth.uid()));

DROP POLICY "elec readable" ON public.elections;
CREATE POLICY "elec readable" ON public.elections FOR SELECT TO authenticated
  USING (private.is_active_member(auth.uid()));

DROP POLICY "cand readable" ON public.candidates;
CREATE POLICY "cand readable" ON public.candidates FOR SELECT TO authenticated
  USING (private.is_active_member(auth.uid()));

DROP POLICY "Membres lisent les commentaires" ON public.story_comments;
CREATE POLICY "Membres lisent les commentaires" ON public.story_comments FOR SELECT TO authenticated
  USING (author_id = auth.uid() OR private.is_active_member(auth.uid()));

DROP POLICY "Membres voient les avatars" ON storage.objects;
CREATE POLICY "Membres voient les avatars" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'avatars' AND ((storage.foldername(name))[1] = auth.uid()::text OR private.is_active_member(auth.uid())));

DROP POLICY "Membres voient les medias stories" ON storage.objects;
CREATE POLICY "Membres voient les medias stories" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'stories' AND ((storage.foldername(name))[1] = auth.uid()::text OR private.is_active_member(auth.uid())));

DROP POLICY "messages media read" ON storage.objects;
CREATE POLICY "messages media read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'messages' AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR EXISTS (SELECT 1 FROM public.messages m WHERE m.media_url = storage.objects.name)
  ));