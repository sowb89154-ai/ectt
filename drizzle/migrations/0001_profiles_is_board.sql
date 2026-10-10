ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_board boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION public.refresh_is_board()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE uid uuid;
BEGIN
  uid := COALESCE(NEW.user_id, OLD.user_id);
  IF uid IS NOT NULL THEN
    UPDATE public.profiles SET is_board = (
      EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = uid AND role IN ('bureau','president','admin'))
      OR EXISTS (SELECT 1 FROM public.board_members WHERE user_id = uid AND active)
    ) WHERE id = uid;
  END IF;
  RETURN NULL;
END; $$;
REVOKE EXECUTE ON FUNCTION public.refresh_is_board() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER user_roles_is_board AFTER INSERT OR UPDATE OR DELETE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.refresh_is_board();
CREATE TRIGGER board_members_is_board AFTER INSERT OR UPDATE OR DELETE ON public.board_members FOR EACH ROW EXECUTE FUNCTION public.refresh_is_board();
UPDATE public.profiles p SET is_board = (
  EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p.id AND role IN ('bureau','president','admin'))
  OR EXISTS (SELECT 1 FROM public.board_members WHERE user_id = p.id AND active));