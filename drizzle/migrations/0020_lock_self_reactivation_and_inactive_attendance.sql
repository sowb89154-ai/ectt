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

  -- La désactivation d'un compte ne peut pas être annulée par son titulaire.
  IF NEW.id = auth.uid() THEN
    NEW.active := OLD.active;
  END IF;

  IF private.is_president(auth.uid()) OR private.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;

  IF private.is_general_secretary(auth.uid())
     AND NEW.id <> auth.uid()
     AND NOT private.is_protected_leadership(OLD.id)
     AND NOT private.is_protected_fonction(NEW.fonction) THEN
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

DROP POLICY IF EXISTS "attendance peda insert" ON public.attendance;
CREATE POLICY "attendance peda insert"
ON public.attendance
FOR INSERT
TO authenticated
WITH CHECK (
  private.is_active_member(auth.uid())
  AND member_id <> auth.uid()
  AND (
    private.in_department(auth.uid(), 'Pédagogique')
    OR private.in_department(auth.uid(), 'Direction & Stratégie')
  )
);

DROP POLICY IF EXISTS "attendance peda update" ON public.attendance;
CREATE POLICY "attendance peda update"
ON public.attendance
FOR UPDATE
TO authenticated
USING (
  private.is_active_member(auth.uid())
  AND (
    private.in_department(auth.uid(), 'Pédagogique')
    OR private.in_department(auth.uid(), 'Direction & Stratégie')
  )
)
WITH CHECK (
  private.is_active_member(auth.uid())
  AND member_id <> auth.uid()
  AND (
    private.in_department(auth.uid(), 'Pédagogique')
    OR private.in_department(auth.uid(), 'Direction & Stratégie')
  )
);

DROP POLICY IF EXISTS "attendance peda delete" ON public.attendance;
CREATE POLICY "attendance peda delete"
ON public.attendance
FOR DELETE
TO authenticated
USING (
  private.is_active_member(auth.uid())
  AND (
    private.in_department(auth.uid(), 'Pédagogique')
    OR private.in_department(auth.uid(), 'Direction & Stratégie')
  )
);