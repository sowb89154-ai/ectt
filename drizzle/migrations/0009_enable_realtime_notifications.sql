ALTER TABLE public.notifications ADD COLUMN link text;

CREATE OR REPLACE FUNCTION public.notify_private_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  sender_name text;
BEGIN
  IF NEW.recipient_id IS NULL OR NEW.recipient_id = NEW.sender_id THEN
    RETURN NEW;
  END IF;

  SELECT NULLIF(trim(p.prenom || ' ' || p.nom), '')
  INTO sender_name
  FROM public.profiles p
  WHERE p.id = NEW.sender_id;

  INSERT INTO public.notifications (user_id, titre, contenu, link)
  SELECT
    NEW.recipient_id,
    'Nouveau message privé',
    COALESCE(sender_name, 'Un membre') || ' vous a envoyé un message.',
    '/messagerie'
  WHERE EXISTS (
    SELECT 1 FROM public.profiles recipient
    WHERE recipient.id = NEW.recipient_id AND recipient.active
  );

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_private_message() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER messages_private_notification
AFTER INSERT ON public.messages
FOR EACH ROW
EXECUTE FUNCTION public.notify_private_message();

CREATE OR REPLACE FUNCTION public.notify_announcement()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.notifications (user_id, titre, contenu, link)
  SELECT
    p.id,
    'Nouvelle annonce',
    NEW.title,
    '/annonces'
  FROM public.profiles p
  WHERE p.active
    AND p.id IS DISTINCT FROM NEW.published_by;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_announcement() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER announcements_notification
AFTER INSERT ON public.announcements
FOR EACH ROW
EXECUTE FUNCTION public.notify_announcement();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
END;
$$;