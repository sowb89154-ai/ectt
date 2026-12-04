CREATE OR REPLACE FUNCTION public.club_cash_balance()
RETURNS numeric
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_active_member(auth.uid()) OR NOT (
    private.is_board(auth.uid()) OR private.in_department(auth.uid(), 'Administration') OR private.in_department(auth.uid(), 'Direction & Stratégie')
  ) THEN
    RAISE EXCEPTION 'Accès réservé au bureau actif.' USING ERRCODE = '42501';
  END IF;
  RETURN (SELECT COALESCE(SUM(CASE WHEN type = 'Entrée' THEN montant ELSE -montant END), 0) FROM public.transactions);
END;
$$;
REVOKE ALL ON FUNCTION public.club_cash_balance() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.club_cash_balance() TO authenticated;
COMMENT ON FUNCTION public.club_cash_balance() IS 'Global cash balance only; active board and existing finance readers. Does not widen transaction RLS.';