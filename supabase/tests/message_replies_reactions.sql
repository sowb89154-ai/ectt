-- Deliberate success exception rolls back every temporary message and reaction.
DO $$
DECLARE
  author uuid;
  other_member uuid;
  outsider uuid;
  private_message uuid;
  general_message uuid;
  visible_count integer;
BEGIN
  SELECT id INTO author FROM public.profiles WHERE active ORDER BY id LIMIT 1;
  SELECT id INTO other_member FROM public.profiles WHERE active AND id <> author ORDER BY id LIMIT 1;
  SELECT id INTO outsider FROM public.profiles WHERE active AND id NOT IN (author, other_member) ORDER BY id LIMIT 1;
  IF outsider IS NULL THEN RAISE EXCEPTION 'SETUP FAILED: three active members required'; END IF;
  INSERT INTO public.messages(sender_id,recipient_id,contenu) VALUES(author,other_member,'Temporary reply test') RETURNING id INTO private_message;
  INSERT INTO public.messages(sender_id,contenu) VALUES(author,'Temporary general test') RETURNING id INTO general_message;
  -- Rule: replies must stay in the same conversation.
  BEGIN
    INSERT INTO public.messages(sender_id,contenu,reply_to_id) VALUES(author,'Invalid general reply',private_message);
    RAISE EXCEPTION 'FAIL: cross-conversation reply accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE 'La réponse doit appartenir%' THEN RAISE; END IF;
  END;
  INSERT INTO public.messages(sender_id,recipient_id,contenu,reply_to_id) VALUES(other_member,author,'Valid private reply',private_message);
  PERFORM set_config('request.jwt.claims',json_build_object('sub',other_member,'role','authenticated')::text,true);
  PERFORM set_config('role','authenticated',true);
  INSERT INTO public.message_reactions(message_id,user_id,emoji) VALUES(private_message,other_member,'👍');
  UPDATE public.message_reactions SET active=false WHERE message_id=private_message AND user_id=other_member;
  IF NOT EXISTS(SELECT 1 FROM public.message_reactions WHERE message_id=private_message AND NOT active) THEN RAISE EXCEPTION 'FAIL: own reaction cannot be removed'; END IF;
  UPDATE public.message_reactions SET active=true WHERE message_id=private_message AND user_id=other_member;
  -- Rule: a third person cannot read private reactions.
  PERFORM set_config('request.jwt.claims',json_build_object('sub',outsider,'role','authenticated')::text,true);
  SELECT count(*) INTO visible_count FROM public.message_reactions WHERE message_id=private_message;
  IF visible_count <> 0 THEN RAISE EXCEPTION 'FAIL: outsider read private reaction'; END IF;
  -- Rule: a member cannot write a reaction for someone else.
  BEGIN
    INSERT INTO public.message_reactions(message_id,user_id,emoji) VALUES(general_message,author,'❤️');
    RAISE EXCEPTION 'FAIL: forged reaction accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RAISE EXCEPTION 'MESSAGE REPLIES AND REACTIONS TESTS PASSED';
END $$;