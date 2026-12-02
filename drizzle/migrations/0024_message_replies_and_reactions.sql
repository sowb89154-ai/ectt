ALTER TABLE public.messages ADD COLUMN reply_to_id uuid REFERENCES public.messages(id) ON DELETE SET NULL;
CREATE FUNCTION public.check_message_reply() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
 IF NEW.reply_to_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.messages m WHERE m.id=NEW.reply_to_id AND m.board_only=NEW.board_only AND m.department_id IS NOT DISTINCT FROM NEW.department_id AND ((m.recipient_id IS NULL AND NEW.recipient_id IS NULL) OR (m.sender_id=NEW.sender_id AND m.recipient_id=NEW.recipient_id) OR (m.sender_id=NEW.recipient_id AND m.recipient_id=NEW.sender_id))) THEN RAISE EXCEPTION 'La réponse doit appartenir à la même conversation'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER message_reply_context BEFORE INSERT OR UPDATE ON public.messages FOR EACH ROW EXECUTE FUNCTION public.check_message_reply();
CREATE TABLE public.message_reactions (message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE, user_id uuid NOT NULL, emoji text NOT NULL CHECK (emoji IN ('👍','❤️','😂','😮','😢','🙏')), active boolean NOT NULL DEFAULT true, PRIMARY KEY(message_id,user_id));
GRANT SELECT,INSERT,UPDATE ON public.message_reactions TO authenticated;
GRANT ALL ON public.message_reactions TO service_role;
ALTER TABLE public.message_reactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read reactions on readable messages" ON public.message_reactions FOR SELECT TO authenticated USING (private.is_active_member(auth.uid()) AND EXISTS (SELECT 1 FROM public.messages m WHERE m.id=message_id));
CREATE POLICY "add own reaction" ON public.message_reactions FOR INSERT TO authenticated WITH CHECK (user_id=auth.uid() AND private.is_active_member(auth.uid()) AND EXISTS (SELECT 1 FROM public.messages m WHERE m.id=message_id));
CREATE POLICY "update own reaction" ON public.message_reactions FOR UPDATE TO authenticated USING (user_id=auth.uid() AND private.is_active_member(auth.uid()) AND EXISTS (SELECT 1 FROM public.messages m WHERE m.id=message_id)) WITH CHECK (user_id=auth.uid() AND private.is_active_member(auth.uid()) AND EXISTS (SELECT 1 FROM public.messages m WHERE m.id=message_id));
ALTER PUBLICATION supabase_realtime ADD TABLE public.message_reactions;