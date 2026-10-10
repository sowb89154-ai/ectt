CREATE OR REPLACE FUNCTION public.block_board_points()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = NEW.member_id AND role IN ('bureau','president','admin'))
     OR EXISTS (SELECT 1 FROM public.board_members WHERE user_id = NEW.member_id AND active) THEN
    RETURN NULL;
  END IF;
  RETURN NEW;
END; $$;
REVOKE EXECUTE ON FUNCTION public.block_board_points() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER point_events_block_board BEFORE INSERT ON public.point_events
FOR EACH ROW EXECUTE FUNCTION public.block_board_points();