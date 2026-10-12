CREATE OR REPLACE FUNCTION public.attendance_points()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE pts integer;
BEGIN
  pts := CASE NEW.status WHEN 'present' THEN 3 WHEN 'retard' THEN 1 WHEN 'participation' THEN 5 ELSE 0 END;
  IF pts > 0 THEN
    INSERT INTO public.point_events (member_id, points, reason, created_by)
    VALUES (NEW.member_id, pts, 'Présence: ' || NEW.status, NEW.created_by);
  END IF;
  RETURN NULL;
END; $function$;