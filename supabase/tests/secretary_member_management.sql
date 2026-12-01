-- Tests des droits du secrétariat général. Tout est annulé à la fin.
-- Succès attendu : "ALL SECRETARY MEMBER MANAGEMENT TESTS PASSED".
DO $$
DECLARE
  secretary uuid;
  target uuid;
  president_id uuid;
  vice_id uuid;
  before_row public.profiles;
  after_row public.profiles;
  blocked boolean;
BEGIN
  SELECT bm.user_id INTO secretary
  FROM public.board_members bm
  WHERE bm.active AND private.is_general_secretary(bm.user_id)
  ORDER BY bm.created_at
  LIMIT 1;

  SELECT p.id INTO target
  FROM public.profiles p
  WHERE p.active
    AND p.id <> secretary
    AND NOT private.is_protected_leadership(p.id)
    AND NOT private.is_general_secretary(p.id)
    AND NOT EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = p.id AND ur.role IN ('president', 'admin', 'bureau')
    )
  LIMIT 1;

  SELECT p.id INTO president_id
  FROM public.profiles p
  WHERE EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = p.id AND ur.role = 'president'
  )
  LIMIT 1;

  SELECT p.id INTO vice_id
  FROM public.profiles p
  WHERE p.id <> president_id AND private.is_protected_leadership(p.id)
  LIMIT 1;

  -- Si tous les comptes sont au bureau, prépare temporairement un membre ordinaire.
  -- La fin du test annule également ce retrait de rôle et de fiche bureau.
  IF target IS NULL THEN
    SELECT p.id INTO target
    FROM public.profiles p
    WHERE p.active
      AND p.id <> secretary
      AND NOT private.is_protected_leadership(p.id)
      AND NOT private.is_general_secretary(p.id)
      AND NOT EXISTS (
        SELECT 1 FROM public.user_roles ur
        WHERE ur.user_id = p.id AND ur.role IN ('president', 'admin')
      )
    LIMIT 1;

    IF target IS NOT NULL THEN
      DELETE FROM public.board_members WHERE user_id = target;
      DELETE FROM public.user_roles WHERE user_id = target AND role = 'bureau';
    END IF;
  END IF;

  IF secretary IS NULL OR target IS NULL OR president_id IS NULL OR vice_id IS NULL THEN
    RAISE EXCEPTION 'SETUP FAILED: missing secretary, ordinary member, president or vice-president';
  END IF;

  SELECT * INTO before_row FROM public.profiles WHERE id = target;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', secretary, 'role', 'authenticated')::text, true);
  PERFORM set_config('role', 'authenticated', true);

  -- Le secrétaire général peut modifier un membre ordinaire.
  UPDATE public.profiles
  SET prenom = before_row.prenom || ' Test'
  WHERE id = target;
  SELECT * INTO after_row FROM public.profiles WHERE id = target;
  IF after_row.prenom <> before_row.prenom || ' Test' THEN
    RAISE EXCEPTION 'FAIL 1: secretary could not edit an ordinary member';
  END IF;

  -- Il peut attribuer le rôle bureau et créer la fiche correspondante.
  INSERT INTO public.user_roles (user_id, role) VALUES (target, 'bureau');
  INSERT INTO public.board_members (user_id, prenom, nom, email, telephone, fonction, department_id)
  SELECT id, prenom, nom, '—', '—', 'Membre du bureau', department_id
  FROM public.profiles WHERE id = target;
  IF NOT EXISTS (SELECT 1 FROM public.board_members WHERE user_id = target AND active) THEN
    RAISE EXCEPTION 'FAIL 2: secretary could not add an ordinary member to the board';
  END IF;

  -- Il ne peut pas attribuer une fonction de présidence.
  UPDATE public.profiles SET fonction = 'Président' WHERE id = target;
  SELECT * INTO after_row FROM public.profiles WHERE id = target;
  IF private.is_protected_fonction(after_row.fonction) THEN
    RAISE EXCEPTION 'FAIL 3: secretary assigned a presidency function';
  END IF;

  -- Aucune transformation de son propre compte.
  UPDATE public.profiles SET fonction = 'Président' WHERE id = secretary;
  SELECT * INTO after_row FROM public.profiles WHERE id = secretary;
  IF private.is_protected_fonction(after_row.fonction) THEN
    RAISE EXCEPTION 'FAIL 4: secretary transformed their own account';
  END IF;

  -- Aucune modification du président ou de la vice-présidente.
  UPDATE public.profiles SET prenom = 'Modification interdite' WHERE id = president_id;
  SELECT * INTO after_row FROM public.profiles WHERE id = president_id;
  IF after_row.prenom = 'Modification interdite' THEN
    RAISE EXCEPTION 'FAIL 5: secretary edited the president';
  END IF;

  UPDATE public.profiles SET prenom = 'Modification interdite' WHERE id = vice_id;
  SELECT * INTO after_row FROM public.profiles WHERE id = vice_id;
  IF after_row.prenom = 'Modification interdite' THEN
    RAISE EXCEPTION 'FAIL 6: secretary edited the vice-president';
  END IF;

  -- Aucune nomination à la présidence ou de la vice-présidente au bureau.
  blocked := false;
  BEGIN
    INSERT INTO public.user_roles (user_id, role) VALUES (president_id, 'bureau');
  EXCEPTION WHEN insufficient_privilege THEN blocked := true;
  END;
  IF NOT blocked THEN RAISE EXCEPTION 'FAIL 7: secretary changed president roles'; END IF;

  blocked := false;
  BEGIN
    INSERT INTO public.board_members (user_id, prenom, nom, email, telephone, fonction)
    VALUES (vice_id, 'Test', 'Test', '—', '—', 'Membre du bureau');
  EXCEPTION WHEN insufficient_privilege THEN blocked := true;
  END;
  IF NOT blocked THEN RAISE EXCEPTION 'FAIL 8: secretary transformed vice-president board entry'; END IF;

  RAISE EXCEPTION 'ALL SECRETARY MEMBER MANAGEMENT TESTS PASSED';
END $$;
