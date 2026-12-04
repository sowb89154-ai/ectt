-- Run with a privileged database test connection. All changes roll back.
BEGIN;
DO $$
DECLARE
  board_id uuid; member_id uuid; expected numeric; result numeric;
BEGIN
  SELECT COALESCE(SUM(CASE WHEN type='Entrée' THEN montant ELSE -montant END),0) INTO expected FROM public.transactions;
  FOR board_id IN SELECT p.id FROM public.profiles p WHERE p.active AND EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id=p.id AND r.role IN ('bureau','president','admin'))
  LOOP
    PERFORM set_config('request.jwt.claim.sub',board_id::text,true);
    result := public.club_cash_balance();
    IF result IS DISTINCT FROM expected THEN RAISE EXCEPTION 'FAIL: board balance differs from full cash total'; END IF;
  END LOOP;
  IF board_id IS NULL THEN RAISE EXCEPTION 'SETUP: active board required'; END IF;
  SELECT p.id INTO member_id FROM public.profiles p LEFT JOIN public.departments d ON d.id=p.department_id
    WHERE p.active AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id=p.id AND r.role IN ('bureau','president','admin'))
    AND COALESCE(d.nom,'') NOT IN ('Administration','Direction & Stratégie') LIMIT 1;
  IF member_id IS NULL THEN
    -- This club may currently contain board members only.
    PERFORM set_config('request.jwt.claim.sub','',true);
    member_id := board_id;
    DELETE FROM public.user_roles WHERE user_id=member_id;
    UPDATE public.profiles SET department_id=NULL WHERE id=member_id;
  END IF;
  PERFORM set_config('request.jwt.claim.sub',member_id::text,true);
  BEGIN
    PERFORM public.club_cash_balance();
    RAISE EXCEPTION 'FAIL: ordinary member can read cash balance';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub','',true);
  BEGIN
    PERFORM public.club_cash_balance();
    RAISE EXCEPTION 'FAIL: anonymous balance allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  IF has_function_privilege('anon','public.club_cash_balance()','EXECUTE') THEN RAISE EXCEPTION 'FAIL: anon execution grant'; END IF;
  RAISE NOTICE 'CASH BALANCE TESTS PASSED';
END $$;
ROLLBACK;