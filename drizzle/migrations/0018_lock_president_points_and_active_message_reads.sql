CREATE OR REPLACE FUNCTION public.guard_profile_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF pg_trigger_depth() > 1 THEN RETURN NEW; END IF;
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;

  NEW.points := OLD.points;

  IF private.is_president(auth.uid()) OR private.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;

  NEW.department_id := OLD.department_id;
  NEW.pole := OLD.pole;
  NEW.fonction := OLD.fonction;
  NEW.badge := OLD.badge;
  NEW.active := OLD.active;
  NEW.is_board := OLD.is_board;
  RETURN NEW;
END;
$$;

DROP POLICY IF EXISTS "messages read" ON public.messages;
CREATE POLICY "messages read"
ON public.messages
FOR SELECT
TO authenticated
USING (
  private.is_active_member(auth.uid())
  AND (
    sender_id = auth.uid()
    OR recipient_id = auth.uid()
    OR (board_only AND private.is_board(auth.uid()))
    OR (
      recipient_id IS NULL
      AND department_id IS NULL
      AND NOT board_only
    )
    OR (
      department_id IS NOT NULL
      AND NOT board_only
      AND department_id = (
        SELECT p.department_id
        FROM public.profiles p
        WHERE p.id = auth.uid()
      )
    )
  )
);