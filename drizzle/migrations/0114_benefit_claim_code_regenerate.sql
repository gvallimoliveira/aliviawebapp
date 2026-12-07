CREATE FUNCTION public.regenerate_benefit_code(p_kind text, p_grant_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_code text := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  v_ok boolean := false;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not authenticated' USING ERRCODE = '28000';
  END IF;
  IF p_kind = 'premium' THEN
    v_ok := public.is_admin(auth.uid());
  ELSIF p_kind = 'studio_brand' THEN
    v_ok := EXISTS (SELECT 1 FROM public.studio_brand_members m
                     WHERE m.id = p_grant_id AND public.studio_brand_owner(m.brand_id) = auth.uid());
  END IF;
  IF NOT v_ok THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  UPDATE public.benefit_claim_codes SET code = v_code, failed_attempts = 0
   WHERE kind = p_kind AND grant_id = p_grant_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  RETURN v_code;
END $$;
REVOKE ALL ON FUNCTION public.regenerate_benefit_code(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.regenerate_benefit_code(text, uuid) TO authenticated, service_role;