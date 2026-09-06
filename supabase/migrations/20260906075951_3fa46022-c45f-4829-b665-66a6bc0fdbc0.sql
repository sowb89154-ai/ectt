DROP POLICY "story views read" ON public.story_views;
CREATE POLICY "story views read"
ON public.story_views
FOR SELECT
TO authenticated
USING (
  viewer_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.stories s
    WHERE s.id = story_views.story_id
      AND s.author_id = auth.uid()
  )
  OR private.has_role(auth.uid(), 'president')
);