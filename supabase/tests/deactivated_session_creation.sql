-- Vérifie qu'un membre désactivé ne peut plus créer de séance.
-- Un autre membre actif du même pôle garde ce droit. Tout est annulé à la fin.
-- Succès attendu : "DEACTIVATED SESSION CREATION TEST PASSED".
DO $$
DECLARE
  active_member_id uuid;
  inactive_member_id uuid;
  peda_department_id uuid;
  active_session_id uuid;
  blocked boolean;
BEGIN
  SELECT d.id INTO peda_department_id
  FROM public.departments d
  WHERE d.nom = 'Pédagogique'
  LIMIT 1;

  SELECT p.id INTO active_member_id
  FROM public.profiles p
  WHERE p.active
    AND NOT EXISTS (
      SELECT 1 FROM public.user_roles r
      WHERE r.user_id = p.id AND r.role = 'president'
    )
  ORDER BY p.id
  LIMIT 1;

  SELECT p.id INTO inactive_member_id
  FROM public.profiles p
  WHERE p.active AND p.id <> active_member_id
    AND NOT EXISTS (
      SELECT 1 FROM public.user_roles r
      WHERE r.user_id = p.id AND r.role = 'president'
    )
  ORDER BY p.id
  LIMIT 1;

  IF active_member_id IS NULL OR inactive_member_id IS NULL OR peda_department_id IS NULL THEN
    RAISE EXCEPTION 'SETUP FAILED: two active non-president members and Pédagogique department required';
  END IF;

  UPDATE public.profiles
  SET department_id = peda_department_id
  WHERE id IN (active_member_id, inactive_member_id);

  UPDATE public.profiles
  SET active = false
  WHERE id = inactive_member_id;

  -- Le compte désactivé conserve son identité et son ancien pôle.
  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', inactive_member_id, 'role', 'authenticated')::text,
    true
  );
  PERFORM set_config('role', 'authenticated', true);

  blocked := false;
  BEGIN
    INSERT INTO public.sessions (titre, session_date, lieu, description, created_by)
    VALUES ('Automated inactive session test', current_date + 901, 'Test', 'Temporary security test', inactive_member_id);
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE NOT IN ('42501', '42514') THEN RAISE; END IF;
    blocked := true;
  END;

  IF NOT blocked THEN
    RAISE EXCEPTION 'FAIL: deactivated department member created a session';
  END IF;

  -- Contrôle : un membre actif du même pôle conserve le droit de création.
  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', active_member_id, 'role', 'authenticated')::text,
    true
  );

  INSERT INTO public.sessions (titre, session_date, lieu, description, created_by)
  VALUES ('Automated active session test', current_date + 900, 'Test', 'Temporary security test', active_member_id)
  RETURNING id INTO active_session_id;

  RAISE EXCEPTION 'DEACTIVATED SESSION CREATION TEST PASSED';
END $$;
