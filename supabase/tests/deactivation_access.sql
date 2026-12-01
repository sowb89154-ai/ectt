-- Vérifie la révocation immédiate après désactivation. Tout est annulé à la fin.
-- Succès attendu : "DEACTIVATION ACCESS TESTS PASSED".
DO $$
DECLARE
  president_id uuid;
  target_id uuid;
  attendance_id uuid;
  changed integer;
  is_active boolean;
  blocked boolean;
BEGIN
  SELECT p.id INTO president_id
  FROM public.profiles p
  JOIN public.user_roles r ON r.user_id = p.id
  WHERE r.role = 'president' AND p.active
  LIMIT 1;

  SELECT p.id INTO target_id
  FROM public.profiles p
  WHERE p.id <> president_id
  LIMIT 1;

  IF president_id IS NULL OR target_id IS NULL THEN
    RAISE EXCEPTION 'SETUP FAILED: president and another member required';
  END IF;

  INSERT INTO public.attendance (member_id, session_date, status)
  VALUES (target_id, current_date + 900, 'present')
  RETURNING id INTO attendance_id;

  -- Un administrateur désactive le président, dont la session reste ouverte.
  UPDATE public.profiles SET active = false WHERE id = president_id;

  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', president_id, 'role', 'authenticated')::text,
    true
  );
  PERFORM set_config('role', 'authenticated', true);

  -- Le titulaire du compte ne peut pas annuler lui-même sa désactivation.
  UPDATE public.profiles SET active = true WHERE id = president_id;
  SELECT active INTO is_active FROM public.profiles WHERE id = president_id;
  IF is_active THEN
    RAISE EXCEPTION 'FAIL 1: president restored their own active access';
  END IF;

  -- La même session désactivée ne peut plus modifier une présence.
  UPDATE public.attendance SET status = 'retard' WHERE id = attendance_id;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 0 THEN
    RAISE EXCEPTION 'FAIL 2: inactive staff updated attendance';
  END IF;

  -- Les autres écritures de présence sont également révoquées.
  blocked := false;
  BEGIN
    INSERT INTO public.attendance (member_id, session_date, status, created_by)
    VALUES (target_id, current_date + 901, 'present', president_id);
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE NOT IN ('42501', '42514', '23514') THEN RAISE; END IF;
    blocked := true;
  END;
  IF NOT blocked THEN
    RAISE EXCEPTION 'FAIL 3: inactive staff inserted attendance';
  END IF;

  DELETE FROM public.attendance WHERE id = attendance_id;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 0 THEN
    RAISE EXCEPTION 'FAIL 4: inactive staff deleted attendance';
  END IF;

  RAISE EXCEPTION 'DEACTIVATION ACCESS TESTS PASSED';
END $$;
