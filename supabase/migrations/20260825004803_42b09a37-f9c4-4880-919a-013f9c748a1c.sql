CREATE TABLE public.story_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id uuid NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  contenu text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.story_comments TO authenticated;
GRANT ALL ON public.story_comments TO service_role;

ALTER TABLE public.story_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Membres lisent les commentaires" ON public.story_comments
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Membres commentent" ON public.story_comments
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id);
CREATE POLICY "Auteur ou president supprime" ON public.story_comments
  FOR DELETE TO authenticated USING (auth.uid() = author_id OR public.is_president(auth.uid()));

CREATE INDEX idx_story_comments_story ON public.story_comments(story_id, created_at);