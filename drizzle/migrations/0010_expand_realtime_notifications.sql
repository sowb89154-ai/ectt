CREATE OR REPLACE FUNCTION public.notify_story_comment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  commenter_name text;
BEGIN
  SELECT NULLIF(trim(p.prenom || ' ' || p.nom), '')
  INTO commenter_name
  FROM public.profiles p
  WHERE p.id = NEW.author_id;

  INSERT INTO public.notifications (user_id, titre, contenu, link)
  SELECT
    s.author_id,
    'Nouveau commentaire',
    COALESCE(commenter_name, 'Un membre') || ' a commenté votre story.',
    '/stories'
  FROM public.stories s
  JOIN public.profiles p ON p.id = s.author_id
  WHERE s.id = NEW.story_id
    AND s.author_id IS DISTINCT FROM NEW.author_id
    AND p.active;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_story_comment() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER story_comments_notification
AFTER INSERT ON public.story_comments
FOR EACH ROW
EXECUTE FUNCTION public.notify_story_comment();

CREATE OR REPLACE FUNCTION public.notify_pole_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  sender_name text;
  pole_name text;
BEGIN
  IF NEW.department_id IS NULL OR NEW.recipient_id IS NOT NULL OR NEW.board_only THEN
    RETURN NEW;
  END IF;

  SELECT NULLIF(trim(p.prenom || ' ' || p.nom), '')
  INTO sender_name
  FROM public.profiles p
  WHERE p.id = NEW.sender_id;

  SELECT d.name INTO pole_name
  FROM public.departments d
  WHERE d.id = NEW.department_id;

  INSERT INTO public.notifications (user_id, titre, contenu, link)
  SELECT
    p.id,
    'Message dans votre pôle',
    COALESCE(sender_name, 'Un membre') || ' a écrit dans ' || COALESCE(pole_name, 'votre pôle') || '.',
    '/messagerie'
  FROM public.profiles p
  WHERE p.active
    AND p.department_id = NEW.department_id
    AND p.id IS DISTINCT FROM NEW.sender_id;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_pole_message() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER messages_pole_notification
AFTER INSERT ON public.messages
FOR EACH ROW
EXECUTE FUNCTION public.notify_pole_message();

CREATE OR REPLACE FUNCTION public.notify_resource()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT NEW.validated OR (TG_OP = 'UPDATE' AND OLD.validated) THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.notifications (user_id, titre, contenu, link)
  SELECT
    p.id,
    'Nouvelle ressource',
    NEW.titre,
    '/ressources'
  FROM public.profiles p
  WHERE p.active
    AND p.id IS DISTINCT FROM NEW.created_by;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_resource() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER resources_notification
AFTER INSERT OR UPDATE OF validated ON public.resources
FOR EACH ROW
EXECUTE FUNCTION public.notify_resource();

CREATE OR REPLACE FUNCTION public.notify_session()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.notifications (user_id, titre, contenu, link)
  SELECT
    p.id,
    'Nouvelle séance',
    NEW.titre || ' — ' || to_char(NEW.session_date, 'DD/MM/YYYY'),
    '/seances'
  FROM public.profiles p
  WHERE p.active
    AND p.id IS DISTINCT FROM NEW.created_by;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_session() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER sessions_notification
AFTER INSERT ON public.sessions
FOR EACH ROW
EXECUTE FUNCTION public.notify_session();