-- DEPARTMENTS
CREATE TABLE public.departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nom text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  responsable_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.departments TO authenticated;
GRANT ALL ON public.departments TO service_role;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;

INSERT INTO public.departments (nom, description) VALUES
  ('Direction & Stratégie', 'Pilotage du club, communications officielles et validation des opérations'),
  ('Pédagogique', 'Séances, présences, performances, classement et ressources'),
  ('Communication & Relations', 'Annonces, image du club et relations extérieures'),
  ('Administration', 'Trésorerie, cotisations et gestion administrative');

ALTER TABLE public.profiles
  ADD COLUMN telephone text NOT NULL DEFAULT '',
  ADD COLUMN photo_url text,
  ADD COLUMN fonction text NOT NULL DEFAULT 'Membre',
  ADD COLUMN department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL;

-- HELPERS
CREATE OR REPLACE FUNCTION public.user_department(_user_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT d.nom FROM public.profiles p
  JOIN public.departments d ON d.id = p.department_id
  WHERE p.id = _user_id
$$;

CREATE OR REPLACE FUNCTION public.is_president(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('president','admin'))
$$;

CREATE OR REPLACE FUNCTION public.is_board(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role IN ('president','admin','bureau')
  )
$$;

CREATE OR REPLACE FUNCTION public.in_department(_user_id uuid, _dept text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_president(_user_id)
      OR COALESCE(public.user_department(_user_id) = _dept, false)
$$;

REVOKE EXECUTE ON FUNCTION public.user_department(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.is_president(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.is_board(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.in_department(uuid, text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.user_department(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_president(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_board(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.in_department(uuid, text) TO authenticated;

CREATE POLICY "departments readable" ON public.departments FOR SELECT TO authenticated USING (true);
CREATE POLICY "departments president insert" ON public.departments FOR INSERT TO authenticated WITH CHECK (public.is_president(auth.uid()));
CREATE POLICY "departments president update" ON public.departments FOR UPDATE TO authenticated USING (public.is_president(auth.uid())) WITH CHECK (public.is_president(auth.uid()));
CREATE POLICY "departments president delete" ON public.departments FOR DELETE TO authenticated USING (public.is_president(auth.uid()));

-- ROLES managed by president
CREATE POLICY "roles president insert" ON public.user_roles FOR INSERT TO authenticated WITH CHECK (public.is_president(auth.uid()));
CREATE POLICY "roles president update" ON public.user_roles FOR UPDATE TO authenticated USING (public.is_president(auth.uid())) WITH CHECK (public.is_president(auth.uid()));
CREATE POLICY "roles president delete" ON public.user_roles FOR DELETE TO authenticated USING (public.is_president(auth.uid()));
GRANT INSERT, UPDATE, DELETE ON public.user_roles TO authenticated;

-- BOARD MEMBERS
CREATE TABLE public.board_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  prenom text NOT NULL DEFAULT '',
  nom text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  telephone text NOT NULL DEFAULT '',
  photo_url text,
  fonction text NOT NULL DEFAULT 'Membre du bureau',
  department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  date_nomination date NOT NULL DEFAULT current_date,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.board_members TO authenticated;
GRANT ALL ON public.board_members TO service_role;
ALTER TABLE public.board_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "board visible to board" ON public.board_members FOR SELECT TO authenticated USING (public.is_board(auth.uid()));
CREATE POLICY "board president insert" ON public.board_members FOR INSERT TO authenticated WITH CHECK (public.is_president(auth.uid()));
CREATE POLICY "board president update" ON public.board_members FOR UPDATE TO authenticated USING (public.is_president(auth.uid())) WITH CHECK (public.is_president(auth.uid()));
CREATE POLICY "board president delete" ON public.board_members FOR DELETE TO authenticated USING (public.is_president(auth.uid()));

INSERT INTO public.board_members (prenom, nom, fonction, department_id, date_nomination) VALUES
  ('Boubacar','SOW','Président',(SELECT id FROM public.departments WHERE nom='Direction & Stratégie'),'2008-01-01'),
  ('Adam','DIABATÉ','Vice-Présidente',(SELECT id FROM public.departments WHERE nom='Direction & Stratégie'),'2008-01-01'),
  ('Aissé','GAKOU','Responsable pédagogique',(SELECT id FROM public.departments WHERE nom='Pédagogique'),'2008-01-01'),
  ('Issiacka','SACKO','Chargé de pédagogie',(SELECT id FROM public.departments WHERE nom='Pédagogique'),'2008-01-01'),
  ('Awa','DIARRA','Chargée de communication',(SELECT id FROM public.departments WHERE nom='Communication & Relations'),'2008-01-01'),
  ('Kadidja','KONATÉ','Chargée des relations',(SELECT id FROM public.departments WHERE nom='Communication & Relations'),'2008-01-01'),
  ('Aminata','THÉRA','Chargée de communication',(SELECT id FROM public.departments WHERE nom='Communication & Relations'),'2008-01-01'),
  ('Daouda','CISSÉ','Trésorier',(SELECT id FROM public.departments WHERE nom='Administration'),'2008-01-01'),
  ('Moussa','FOFANA','Secrétaire administratif',(SELECT id FROM public.departments WHERE nom='Administration'),'2008-01-01'),
  ('Yacouba','COULIBALY','Chargé administratif',(SELECT id FROM public.departments WHERE nom='Administration'),'2008-01-01');

-- SESSIONS
CREATE TABLE public.sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  titre text NOT NULL,
  session_date date NOT NULL DEFAULT current_date,
  lieu text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sessions TO authenticated;
GRANT ALL ON public.sessions TO service_role;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sessions readable" ON public.sessions FOR SELECT TO authenticated USING (true);
CREATE POLICY "sessions peda insert" ON public.sessions FOR INSERT TO authenticated WITH CHECK (public.in_department(auth.uid(),'Pédagogique'));
CREATE POLICY "sessions peda update" ON public.sessions FOR UPDATE TO authenticated USING (public.in_department(auth.uid(),'Pédagogique')) WITH CHECK (public.in_department(auth.uid(),'Pédagogique'));
CREATE POLICY "sessions peda delete" ON public.sessions FOR DELETE TO authenticated USING (public.in_department(auth.uid(),'Pédagogique'));

ALTER TABLE public.attendance
  ADD COLUMN session_id uuid REFERENCES public.sessions(id) ON DELETE CASCADE;
ALTER TABLE public.attendance DROP CONSTRAINT IF EXISTS attendance_member_id_session_date_key;

DROP POLICY "attendance admin write" ON public.attendance;
DROP POLICY "attendance admin update" ON public.attendance;
DROP POLICY "attendance admin delete" ON public.attendance;
CREATE POLICY "attendance peda insert" ON public.attendance FOR INSERT TO authenticated WITH CHECK (public.in_department(auth.uid(),'Pédagogique'));
CREATE POLICY "attendance peda update" ON public.attendance FOR UPDATE TO authenticated USING (public.in_department(auth.uid(),'Pédagogique')) WITH CHECK (public.in_department(auth.uid(),'Pédagogique'));
CREATE POLICY "attendance peda delete" ON public.attendance FOR DELETE TO authenticated USING (public.in_department(auth.uid(),'Pédagogique'));

CREATE OR REPLACE FUNCTION public.attendance_points()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pts integer;
BEGIN
  pts := CASE NEW.status WHEN 'present' THEN 1 WHEN 'retard' THEN 2 WHEN 'participation' THEN 5 ELSE 0 END;
  IF pts > 0 THEN
    INSERT INTO public.point_events (member_id, points, reason, created_by)
    VALUES (NEW.member_id, pts, 'Présence: ' || NEW.status, NEW.created_by);
  END IF;
  RETURN NULL;
END; $$;
REVOKE EXECUTE ON FUNCTION public.attendance_points() FROM anon, authenticated, public;
CREATE TRIGGER attendance_points_trg AFTER INSERT ON public.attendance
FOR EACH ROW EXECUTE FUNCTION public.attendance_points();

CREATE OR REPLACE FUNCTION public.sync_points()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE mid uuid; total integer;
BEGIN
  mid := COALESCE(NEW.member_id, OLD.member_id);
  SELECT COALESCE(SUM(points),0) INTO total FROM public.point_events WHERE member_id = mid;
  UPDATE public.profiles SET points = total,
    badge = CASE WHEN total >= 50 THEN 'Platinum' WHEN total >= 30 THEN 'Gold' WHEN total >= 15 THEN 'Silver' WHEN total >= 5 THEN 'Bronze' ELSE 'Débutant' END
  WHERE id = mid;
  RETURN NULL;
END; $$;

-- TRESORERIE
DROP POLICY "tx readable" ON public.transactions;
DROP POLICY "tx admin insert" ON public.transactions;
DROP POLICY "tx admin delete" ON public.transactions;
CREATE POLICY "tx finance read" ON public.transactions FOR SELECT TO authenticated
  USING (public.in_department(auth.uid(),'Administration') OR public.in_department(auth.uid(),'Direction & Stratégie'));
CREATE POLICY "tx admin dept insert" ON public.transactions FOR INSERT TO authenticated
  WITH CHECK (public.in_department(auth.uid(),'Administration'));
CREATE POLICY "tx admin dept update" ON public.transactions FOR UPDATE TO authenticated
  USING (public.in_department(auth.uid(),'Administration')) WITH CHECK (public.in_department(auth.uid(),'Administration'));
CREATE POLICY "tx admin dept delete" ON public.transactions FOR DELETE TO authenticated
  USING (public.in_department(auth.uid(),'Administration'));
GRANT UPDATE ON public.transactions TO authenticated;

-- ANNONCES
DROP POLICY "ann admin insert" ON public.announcements;
DROP POLICY "ann admin delete" ON public.announcements;
ALTER TABLE public.announcements ADD COLUMN archived boolean NOT NULL DEFAULT false;
CREATE POLICY "ann comm insert" ON public.announcements FOR INSERT TO authenticated
  WITH CHECK (public.in_department(auth.uid(),'Communication & Relations') OR public.in_department(auth.uid(),'Direction & Stratégie'));
CREATE POLICY "ann comm update" ON public.announcements FOR UPDATE TO authenticated
  USING (public.in_department(auth.uid(),'Communication & Relations') OR public.in_department(auth.uid(),'Direction & Stratégie'))
  WITH CHECK (public.in_department(auth.uid(),'Communication & Relations') OR public.in_department(auth.uid(),'Direction & Stratégie'));
CREATE POLICY "ann comm delete" ON public.announcements FOR DELETE TO authenticated
  USING (public.in_department(auth.uid(),'Communication & Relations') OR public.in_department(auth.uid(),'Direction & Stratégie'));
GRANT UPDATE ON public.announcements TO authenticated;

-- POINTS
DROP POLICY "points admin write" ON public.point_events;
DROP POLICY "points admin delete" ON public.point_events;
CREATE POLICY "points peda write" ON public.point_events FOR INSERT TO authenticated WITH CHECK (public.in_department(auth.uid(),'Pédagogique'));
CREATE POLICY "points peda delete" ON public.point_events FOR DELETE TO authenticated USING (public.in_department(auth.uid(),'Pédagogique'));

-- RESSOURCES
CREATE TABLE public.resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  titre text NOT NULL,
  categorie text NOT NULL DEFAULT 'Grammaire',
  format text NOT NULL DEFAULT 'PDF',
  url text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  validated boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.resources TO authenticated;
GRANT ALL ON public.resources TO service_role;
ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;
CREATE POLICY "resources read" ON public.resources FOR SELECT TO authenticated
  USING (validated OR public.in_department(auth.uid(),'Pédagogique') OR public.in_department(auth.uid(),'Direction & Stratégie'));
CREATE POLICY "resources peda insert" ON public.resources FOR INSERT TO authenticated WITH CHECK (public.in_department(auth.uid(),'Pédagogique'));
CREATE POLICY "resources update" ON public.resources FOR UPDATE TO authenticated
  USING (public.in_department(auth.uid(),'Pédagogique') OR public.in_department(auth.uid(),'Direction & Stratégie'))
  WITH CHECK (public.in_department(auth.uid(),'Pédagogique') OR public.in_department(auth.uid(),'Direction & Stratégie'));
CREATE POLICY "resources peda delete" ON public.resources FOR DELETE TO authenticated USING (public.in_department(auth.uid(),'Pédagogique'));

-- STORIES
CREATE TABLE public.stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  texte text NOT NULL DEFAULT '',
  media_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '24 hours'
);
GRANT SELECT, INSERT, DELETE ON public.stories TO authenticated;
GRANT ALL ON public.stories TO service_role;
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "stories read" ON public.stories FOR SELECT TO authenticated USING (expires_at > now());
CREATE POLICY "stories insert" ON public.stories FOR INSERT TO authenticated WITH CHECK (author_id = auth.uid());
CREATE POLICY "stories delete" ON public.stories FOR DELETE TO authenticated USING (author_id = auth.uid() OR public.is_president(auth.uid()));

CREATE TABLE public.story_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id uuid NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
  viewer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (story_id, viewer_id)
);
GRANT SELECT, INSERT ON public.story_views TO authenticated;
GRANT ALL ON public.story_views TO service_role;
ALTER TABLE public.story_views ENABLE ROW LEVEL SECURITY;
CREATE POLICY "story views read" ON public.story_views FOR SELECT TO authenticated USING (true);
CREATE POLICY "story views insert" ON public.story_views FOR INSERT TO authenticated WITH CHECK (viewer_id = auth.uid());

-- MESSAGES
CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  department_id uuid REFERENCES public.departments(id) ON DELETE CASCADE,
  board_only boolean NOT NULL DEFAULT false,
  contenu text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "messages read" ON public.messages FOR SELECT TO authenticated USING (
  sender_id = auth.uid()
  OR recipient_id = auth.uid()
  OR (board_only AND public.is_board(auth.uid()))
  OR (department_id IS NOT NULL AND NOT board_only AND department_id = (SELECT department_id FROM public.profiles WHERE id = auth.uid()))
);
CREATE POLICY "messages insert" ON public.messages FOR INSERT TO authenticated WITH CHECK (
  sender_id = auth.uid() AND (NOT board_only OR public.is_board(auth.uid()))
);

CREATE TABLE public.message_reads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (message_id, user_id)
);
GRANT SELECT, INSERT ON public.message_reads TO authenticated;
GRANT ALL ON public.message_reads TO service_role;
ALTER TABLE public.message_reads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "reads own" ON public.message_reads FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "reads insert" ON public.message_reads FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

-- NOTIFICATIONS
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  titre text NOT NULL,
  contenu text NOT NULL DEFAULT '',
  lu boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif own read" ON public.notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "notif board insert" ON public.notifications FOR INSERT TO authenticated WITH CHECK (public.is_board(auth.uid()));
CREATE POLICY "notif own update" ON public.notifications FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());