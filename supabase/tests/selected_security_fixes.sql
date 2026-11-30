-- Verifies the two selected security fixes using real row-level security.
-- Everything rolls back: the success message is "SELECTED SECURITY TESTS PASSED".
DO $$
DECLARE
  president_id uuid;
  inactive_id uuid;
  message_id uuid;
  before_points integer;
  after_points integer;
  visible_messages integer;
BEGIN
  SELECT p.id INTO president_id
  FROM public.profiles p
  JOIN public.user_roles r ON r.user_id = p.id
  WHERE r.role = 'president' AND p.active
  LIMIT 1;

  SELECT p.id INTO inactive_id
  FROM public.profiles p
  WHERE p.active AND p.id <> president_id
    AND NOT EXISTS (
      SELECT 1 FROM public.user_roles r
      WHERE r.user_id = p.id AND r.role IN ('president', 'admin')
    )
  LIMIT 1;

  IF president_id IS NULL OR inactive_id IS NULL THEN
    RAISE EXCEPTION 'SETUP FAILED: president and ordinary member required';
  END IF;

  INSERT INTO public.messages (sender_id, contenu)
  VALUES (president_id, 'Temporary security test message')
  RETURNING id INTO message_id;

  UPDATE public.profiles SET active = false WHERE id = inactive_id;
  SELECT points INTO before_points FROM public.profiles WHERE id = president_id;

  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', president_id, 'role', 'authenticated')::text,
    true
  );
  PERFORM set_config('role', 'authenticated', true);

  UPDATE public.profiles
  SET points = before_points + 1000
  WHERE id = president_id;

  SELECT points INTO after_points FROM public.profiles WHERE id = president_id;
  IF after_points <> before_points THEN
    RAISE EXCEPTION 'FAIL: president changed their own points';
  END IF;

  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', inactive_id, 'role', 'authenticated')::text,
    true
  );

  SELECT count(*) INTO visible_messages
  FROM public.messages
  WHERE id = message_id;

  IF visible_messages <> 0 THEN
    RAISE EXCEPTION 'FAIL: inactive member read a general message';
  END IF;

  RAISE EXCEPTION 'SELECTED SECURITY TESTS PASSED';
END $$;
