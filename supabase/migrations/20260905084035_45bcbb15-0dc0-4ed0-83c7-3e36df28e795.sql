UPDATE public.board_members SET active = false WHERE user_id IS NULL;

UPDATE public.board_members b
SET prenom = p.prenom,
    nom = p.nom,
    fonction = p.fonction,
    department_id = p.department_id
FROM public.profiles p
WHERE b.user_id = p.id;

UPDATE public.board_members b
SET email = c.email
FROM public.profile_contacts c
WHERE b.user_id = c.user_id AND c.email <> '';