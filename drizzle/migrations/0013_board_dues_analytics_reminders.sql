CREATE TABLE public.board_dues_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 actor_id uuid,
 member_id uuid,
 transaction_id uuid,
 periode text NOT NULL CHECK (periode ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
 event_type text NOT NULL CHECK (event_type IN ('month_viewed','payment_marked','payment_cancelled')),
 montant integer NOT NULL DEFAULT 0 CHECK (montant >= 0),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.board_dues_events TO authenticated;
GRANT ALL ON public.board_dues_events TO service_role;
ALTER TABLE public.board_dues_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY dues_events_read ON public.board_dues_events FOR SELECT TO authenticated USING (private.is_active_member(auth.uid()) AND (private.in_department(auth.uid(), 'Administration') OR private.in_department(auth.uid(), 'Direction & Stratégie')));
CREATE POLICY dues_month_view_insert ON public.board_dues_events FOR INSERT TO authenticated WITH CHECK (private.is_active_member(auth.uid()) AND (private.in_department(auth.uid(), 'Administration') OR private.in_department(auth.uid(), 'Direction & Stratégie')) AND actor_id = auth.uid() AND event_type = 'month_viewed' AND montant = 0 AND member_id IS NULL AND transaction_id IS NULL);
CREATE INDEX board_dues_events_period_idx ON public.board_dues_events(periode, created_at);
INSERT INTO public.board_dues_events(actor_id,member_id,transaction_id,periode,event_type,montant,created_at)
SELECT created_by,member_id,id,periode,'payment_marked',montant,created_at FROM public.transactions WHERE categorie='Cotisation bureau' AND type='Entrée' AND member_id IS NOT NULL AND periode ~ '^[0-9]{4}-(0[1-9]|1[0-2])$';
CREATE FUNCTION public.track_board_dues_transaction() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF TG_OP IN ('DELETE','UPDATE') THEN
  IF OLD.categorie = 'Cotisation bureau' AND OLD.type = 'Entrée' AND OLD.member_id IS NOT NULL AND OLD.periode IS NOT NULL THEN
   INSERT INTO public.board_dues_events(actor_id, member_id,transaction_id,periode,event_type,montant) VALUES(auth.uid(),OLD.member_id,OLD.id,OLD.periode,'payment_cancelled',OLD.montant);
  END IF;
 END IF;
 IF TG_OP IN ('INSERT','UPDATE') THEN
  IF NEW.categorie = 'Cotisation bureau' AND NEW.type = 'Entrée' AND NEW.member_id IS NOT NULL AND NEW.periode IS NOT NULL THEN
   INSERT INTO public.board_dues_events(actor_id,member_id,transaction_id,periode,event_type,montant) VALUES(COALESCE(auth.uid(),NEW.created_by),NEW.member_id,NEW.id,NEW.periode,'payment_marked',NEW.montant);
  END IF;
 END IF;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.track_board_dues_transaction() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER board_dues_track AFTER INSERT OR DELETE OR UPDATE ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.track_board_dues_transaction();
CREATE TABLE public.board_dues_reminders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 member_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 periode text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(member_id,periode)
);
GRANT SELECT ON public.board_dues_reminders TO authenticated;
GRANT ALL ON public.board_dues_reminders TO service_role;
ALTER TABLE public.board_dues_reminders ENABLE ROW LEVEL SECURITY;
CREATE POLICY dues_reminders_own_read ON public.board_dues_reminders FOR SELECT TO authenticated USING(member_id=auth.uid() AND private.is_active_member(auth.uid()));
CREATE FUNCTION public.send_board_dues_reminders() RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE affected integer; month_key text := to_char(now() AT TIME ZONE 'UTC','YYYY-MM');
BEGIN
 WITH recipients AS (
 INSERT INTO public.board_dues_reminders(member_id,periode)
 SELECT p.id,month_key FROM public.profiles p WHERE p.active AND p.is_board AND NOT EXISTS (
 SELECT 1 FROM public.transactions t WHERE t.member_id=p.id AND t.periode=month_key AND t.categorie='Cotisation bureau' AND t.type='Entrée'
 ) ON CONFLICT (member_id,periode) DO NOTHING RETURNING member_id
 )
 INSERT INTO public.notifications(user_id,titre,contenu,link)
 SELECT member_id,'Cotisation du bureau impayée','Votre cotisation de ' || month_key || ' (1 000 FCFA) reste impayée. Veuillez contacter la trésorerie.',
 CASE WHEN private.in_department(member_id,'Administration') OR private.in_department(member_id,'Direction & Stratégie') THEN '/finances' ELSE NULL END FROM recipients;
 GET DIAGNOSTICS affected = ROW_COUNT;
 RETURN affected;
END $$;
REVOKE ALL ON FUNCTION public.send_board_dues_reminders() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.send_board_dues_reminders() TO service_role;
CREATE EXTENSION IF NOT EXISTS pg_cron;