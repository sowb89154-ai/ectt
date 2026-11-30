CREATE OR REPLACE FUNCTION public.notify_pole_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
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

  SELECT d.nom INTO pole_name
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
$function$;