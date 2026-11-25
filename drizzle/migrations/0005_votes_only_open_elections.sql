DROP POLICY "own vote insert" ON public.votes;
CREATE POLICY "own vote insert" ON public.votes FOR INSERT TO authenticated
  WITH CHECK (
    voter_id = (select auth.uid())
    AND private.is_active_member((select auth.uid()))
    AND EXISTS (SELECT 1 FROM public.elections e WHERE e.id = votes.election_id AND e.active)
    AND EXISTS (SELECT 1 FROM public.candidates c WHERE c.id = votes.candidate_id AND c.election_id = votes.election_id)
  );