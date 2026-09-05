INSERT INTO public.board_members (user_id, prenom, nom, email, telephone, fonction, department_id, date_nomination, active)
SELECT p.id, p.prenom, p.nom, COALESCE(c.email,'—'), '—', p.fonction, p.department_id, CURRENT_DATE, true
FROM public.profiles p
LEFT JOIN public.profile_contacts c ON c.user_id = p.id
WHERE p.id = '3acfee7d-732b-49bd-8583-bfe1596268b5'
  AND NOT EXISTS (SELECT 1 FROM public.board_members b WHERE b.user_id = p.id AND b.active);