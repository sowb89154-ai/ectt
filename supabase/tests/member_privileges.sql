-- Automated security test: members cannot edit privileged profile fields,
-- award themselves points, or record their own attendance.
-- Runs entirely in one transaction and always rolls back (no data is changed).
-- Success message: "ALL MEMBER PRIVILEGE TESTS PASSED". Any other error = failure.
DO $$
DECLARE
  u uuid; other uuid; peda uuid; adm uuid;
  before_row public.profiles; after_row public.profiles;
  blocked boolean;
BEGIN
  SELECT id INTO peda FROM public.departments WHERE nom = 'Pédagogique';
  SELECT id INTO adm FROM public.departments WHERE nom = 'Administration';
  SELECT p.id INTO u FROM public.profiles p
   WHERE p.active AND NOT p.is_board
     AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.id AND r.role IN ('president','admin','bureau'))
   LIMIT 1;
  SELECT p.id INTO other FROM public.profiles p
   WHERE p.active AND NOT p.is_board AND p.id <> u LIMIT 1;
  IF u IS NULL THEN RAISE EXCEPTION 'SETUP FAILED: no ordinary active member'; END IF;

  -- Setup (as superuser): put the member in Pédagogique so they may manage points/attendance for others.
  UPDATE public.profiles SET department_id = peda WHERE id = u;
  SELECT * INTO before_row FROM public.profiles WHERE id = u;

  -- Become the member.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  PERFORM set_config('role', 'authenticated', true);

  -- TEST 1: privileged profile fields cannot be changed by the member.
  UPDATE public.profiles
     SET department_id = adm, points = 9999, badge = 'Platinum', active = false,
         is_board = true, fonction = 'Trésorier', prenom = before_row.prenom
   WHERE id = u;
  SELECT * INTO after_row FROM public.profiles WHERE id = u;
  IF after_row.department_id IS DISTINCT FROM before_row.department_id THEN RAISE EXCEPTION 'FAIL 1a: member changed own pole'; END IF;
  IF after_row.points <> before_row.points THEN RAISE EXCEPTION 'FAIL 1b: member changed own points'; END IF;
  IF after_row.badge <> before_row.badge THEN RAISE EXCEPTION 'FAIL 1c: member changed own badge'; END IF;
  IF after_row.active <> before_row.active THEN RAISE EXCEPTION 'FAIL 1d: member changed own active status'; END IF;
  IF after_row.is_board <> before_row.is_board THEN RAISE EXCEPTION 'FAIL 1e: member made themselves bureau'; END IF;
  IF after_row.fonction <> before_row.fonction THEN RAISE EXCEPTION 'FAIL 1f: member changed own function'; END IF;

  -- TEST 2: member cannot award themselves points.
  blocked := false;
  BEGIN
    INSERT INTO public.point_events (member_id, points, reason, created_by) VALUES (u, 50, 'test', u);
  EXCEPTION WHEN insufficient_privilege THEN blocked := true; END;
  IF NOT blocked THEN RAISE EXCEPTION 'FAIL 2: member awarded themselves points'; END IF;

  -- TEST 3: member cannot record their own attendance.
  blocked := false;
  BEGIN
    INSERT INTO public.attendance (member_id, session_date, status, created_by) VALUES (u, current_date, 'present', u);
  EXCEPTION WHEN insufficient_privilege THEN blocked := true; END;
  IF NOT blocked THEN RAISE EXCEPTION 'FAIL 3: member recorded own attendance'; END IF;

  -- TEST 4 (control): a Pédagogique member can still record attendance for someone else.
  IF other IS NOT NULL THEN
    INSERT INTO public.attendance (member_id, session_date, status, created_by) VALUES (other, current_date, 'present', u);
  END IF;

  RAISE EXCEPTION 'ALL MEMBER PRIVILEGE TESTS PASSED';
END $$;
