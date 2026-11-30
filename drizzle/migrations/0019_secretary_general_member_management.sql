CREATE OR REPLACE FUNCTION private.normalized_board_fonction(_fonction text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT regexp_replace(
    translate(lower(coalesce(_fonction, '')), 'àâäçéèêëîïôöùûü', 'aaaceeeeiioouuu'),
    '[^a-z0-9]+', ' ', 'g'
  );
$$;

CREATE OR REPLACE FUNCTION private.is_general_secretary(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.board_members bm
    JOIN public.profiles p ON p.id = bm.user_id
    WHERE bm.user_id = _user_id
      AND bm.active
      AND p.active
      AND position('secretaire general' in private.normalized_board_fonction(bm.fonction)) > 0
  );
$$;

CREATE OR REPLACE FUNCTION private.is_protected_fonction(_fonction text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT position('president' in private.normalized_board_fonction(_fonction)) > 0;
$$;

CREATE OR REPLACE FUNCTION private.is_protected_leadership(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role IN ('president', 'admin')
  ) OR EXISTS (
    SELECT 1 FROM public.board_members
    WHERE user_id = _user_id AND active
      AND private.is_protected_fonction(fonction)
  ) OR EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = _user_id AND private.is_protected_fonction(fonction)
  );
$$;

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

CREATE POLICY "secretary general profile update"
ON public.profiles
FOR UPDATE
TO authenticated
USING (
  private.is_general_secretary(auth.uid())
  AND id <> auth.uid()
  AND NOT private.is_protected_leadership(id)
)
WITH CHECK (
  private.is_general_secretary(auth.uid())
  AND id <> auth.uid()
  AND NOT private.is_protected_leadership(id)
  AND NOT private.is_protected_fonction(fonction)
);

CREATE POLICY "roles secretary general insert bureau"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (
  private.is_general_secretary(auth.uid())
  AND role = 'bureau'
  AND user_id <> auth.uid()
  AND NOT private.is_protected_leadership(user_id)
);

CREATE POLICY "board secretary general insert member"
ON public.board_members
FOR INSERT
TO authenticated
WITH CHECK (
  private.is_general_secretary(auth.uid())
  AND user_id IS NOT NULL
  AND user_id <> auth.uid()
  AND NOT private.is_protected_leadership(user_id)
  AND NOT private.is_protected_fonction(fonction)
);