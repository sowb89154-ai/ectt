-- Real database regression tests. The success exception rolls back every test change.
DO $$
DECLARE
 paid_member uuid; unpaid_member uuid; inactive_member uuid; payment uuid;
 month_key text := to_char(now() AT TIME ZONE 'UTC','YYYY-MM');
 before_events integer; after_events integer; first_run integer; second_run integer;
BEGIN
 SELECT id INTO paid_member FROM public.profiles WHERE active AND is_board ORDER BY id LIMIT 1;
 SELECT id INTO unpaid_member FROM public.profiles WHERE active AND is_board AND id<>paid_member ORDER BY id LIMIT 1;
 SELECT id INTO inactive_member FROM public.profiles WHERE active AND is_board AND id NOT IN (paid_member,unpaid_member) ORDER BY id LIMIT 1;
 IF paid_member IS NULL OR unpaid_member IS NULL OR inactive_member IS NULL THEN RAISE EXCEPTION 'SETUP FAILED: three board members required'; END IF;
 DELETE FROM public.transactions WHERE member_id IN (paid_member,unpaid_member) AND periode=month_key;
 DELETE FROM public.board_dues_reminders WHERE periode=month_key;
 UPDATE public.profiles SET active=false WHERE id=inactive_member;

 SELECT count(*) INTO before_events FROM public.board_dues_events WHERE member_id=paid_member AND periode=month_key AND event_type='payment_marked';
 INSERT INTO public.transactions(type,montant,categorie,description,member_id,periode)
 VALUES('Entrée',1000,'Cotisation bureau','Automated test',paid_member,month_key) RETURNING id INTO payment;
 SELECT count(*) INTO after_events FROM public.board_dues_events WHERE member_id=paid_member AND periode=month_key AND event_type='payment_marked';
 IF after_events<>before_events+1 THEN RAISE EXCEPTION 'FAIL: payment not tracked exactly once'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.board_dues_events WHERE transaction_id=payment AND event_type='payment_marked' AND montant=1000) THEN RAISE EXCEPTION 'FAIL: wrong collected amount'; END IF;

 first_run := public.send_board_dues_reminders();
 IF first_run<1 OR NOT EXISTS(SELECT 1 FROM public.board_dues_reminders WHERE member_id=unpaid_member AND periode=month_key) THEN RAISE EXCEPTION 'FAIL: unpaid member not reminded'; END IF;
 IF EXISTS(SELECT 1 FROM public.board_dues_reminders WHERE member_id IN (paid_member,inactive_member) AND periode=month_key) THEN RAISE EXCEPTION 'FAIL: paid or inactive member reminded'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.notifications WHERE user_id=unpaid_member AND titre='Cotisation du bureau impayée' AND contenu LIKE '%'||month_key||'%') THEN RAISE EXCEPTION 'FAIL: missing in-app notification'; END IF;
 second_run := public.send_board_dues_reminders();
 IF second_run<>0 THEN RAISE EXCEPTION 'FAIL: duplicate monthly reminders'; END IF;

 DELETE FROM public.transactions WHERE id=payment;
 IF NOT EXISTS(SELECT 1 FROM public.board_dues_events WHERE transaction_id=payment AND event_type='payment_cancelled' AND montant=1000) THEN RAISE EXCEPTION 'FAIL: cancellation missing'; END IF;
 IF (SELECT sum(CASE WHEN event_type='payment_marked' THEN montant ELSE -montant END) FROM public.board_dues_events WHERE transaction_id=payment)<>0 THEN RAISE EXCEPTION 'FAIL: cancellation did not reverse collected amount'; END IF;
 IF (SELECT count(*) FROM public.board_dues_events WHERE transaction_id=payment)<>2 THEN RAISE EXCEPTION 'FAIL: payment history lost'; END IF;
 IF EXISTS(SELECT 1 FROM public.transactions WHERE id=payment) THEN RAISE EXCEPTION 'FAIL: payment still exists'; END IF;
 RAISE EXCEPTION 'ALL BOARD DUES TESTS PASSED (changes rolled back)';
END $$;