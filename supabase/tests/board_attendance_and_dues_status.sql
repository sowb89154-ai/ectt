-- Vérifie l'exclusion du bureau des présences et la lecture personnelle des cotisations.
-- Succès attendu : "BOARD ATTENDANCE AND DUES STATUS TESTS PASSED" (tout est annulé).
DO $$
DECLARE
  manager_id uuid;
  board_id uuid;
  member_id uuid;
  attendance_id uuid;
  own_count integer;
  blocked boolean;
BEGIN
  SELECT p.id INTO manager_id
  FROM public.profiles p
  JOIN public.user_roles r ON r.user_id = p.id
  WHERE p.active AND r.role = 'president'
  LIMIT 1;

  SELECT p.id INTO board_id
  FROM public.profiles p
  WHERE p.active AND p.is_board AND p.id <> manager_id
    AND NOT private.in_department(p.id, 'Administration')
    AND NOT private.in_department(p.id, 'Direction & Stratégie')
  ORDER BY p.id
  LIMIT 1;

  SELECT p.id INTO member_id
  FROM public.profiles p
  WHERE p.active AND p.id NOT IN (manager_id, board_id)
  ORDER BY p.id
  LIMIT 1;

  IF manager_id IS NULL OR board_id IS NULL OR member_id IS NULL THEN
    RAISE EXCEPTION 'SETUP FAILED: president, non-finance board member and another member required';
  END IF;

  -- Crée un membre ordinaire temporaire sans toucher durablement aux données.
  UPDATE public.profiles SET is_board = false WHERE id = member_id;

  INSERT INTO public.transactions (type, montant, categorie, description, member_id, periode)
  VALUES
    ('Entrée', 1000, 'Cotisation bureau', 'Automated test own', board_id, '2999-11'),
    ('Entrée', 1000, 'Cotisation bureau', 'Automated test other', manager_id, '2999-11');

  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', manager_id, 'role', 'authenticated')::text,
    true
  );
  PERFORM set_config('role', 'authenticated', true);

  blocked := false;
  BEGIN
    INSERT INTO public.attendance (member_id, session_date, status, created_by)
    VALUES (board_id, current_date + 900, 'present', manager_id);
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE NOT IN ('42501', '42514', '23514') THEN RAISE; END IF;
    blocked := true;
  END;
  IF NOT blocked THEN
    RAISE EXCEPTION 'FAIL 1: board attendance inserted';
  END IF;

  INSERT INTO public.attendance (member_id, session_date, status, created_by)
  VALUES (member_id, current_date + 900, 'present', manager_id)
  RETURNING id INTO attendance_id;

  blocked := false;
  BEGIN
    UPDATE public.attendance SET member_id = board_id WHERE id = attendance_id;
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE NOT IN ('42501', '42514', '23514') THEN RAISE; END IF;
    blocked := true;
  END;
  IF NOT blocked THEN
    RAISE EXCEPTION 'FAIL 2: attendance reassigned to board member';
  END IF;

  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', board_id, 'role', 'authenticated')::text,
    true
  );

  SELECT count(*) INTO own_count
  FROM public.transactions
  WHERE categorie = 'Cotisation bureau' AND periode = '2999-11';
  IF own_count <> 1 THEN
    RAISE EXCEPTION 'FAIL 3: board member can read another member dues';
  END IF;

  RAISE EXCEPTION 'BOARD ATTENDANCE AND DUES STATUS TESTS PASSED';
END $$;
