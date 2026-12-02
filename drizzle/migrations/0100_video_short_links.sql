CREATE TABLE public.video_short_links (
  slug text PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('search','direct')),
  target text NOT NULL CHECK (char_length(target) BETWEEN 3 AND 300),
  clicks integer NOT NULL DEFAULT 0,
  last_click_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kind, target)
);
GRANT ALL ON public.video_short_links TO service_role;
ALTER TABLE public.video_short_links ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.register_video_links(_items jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  item jsonb;
  k text;
  tgt text;
  s text;
  len int;
  found_slug text;
  result jsonb := '[]'::jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not authenticated' USING ERRCODE = '42501'; END IF;
  IF _items IS NULL OR jsonb_typeof(_items) <> 'array' OR jsonb_array_length(_items) > 40 THEN
    RAISE EXCEPTION 'invalid items' USING ERRCODE = '22023';
  END IF;
  FOR item IN SELECT * FROM jsonb_array_elements(_items) LOOP
    k := item->>'kind';
    tgt := btrim(regexp_replace(coalesce(item->>'target',''), '\s+', ' ', 'g'));
    found_slug := NULL;
    IF k IN ('search','direct')
       AND char_length(tgt) BETWEEN 3 AND 300
       AND tgt !~* 'physio\s*tutors'
       AND (k = 'search' OR tgt ~* '^https://((www|m)\.)?(youtube\.com|youtu\.be|vimeo\.com)/[^\s]+$')
       AND (k = 'direct' OR tgt !~* '^[a-z]+://') THEN
      SELECT slug INTO found_slug FROM public.video_short_links WHERE kind = k AND target = tgt;
      IF found_slug IS NULL THEN
        FOREACH len IN ARRAY ARRAY[7, 9, 11, 14] LOOP
          s := substr(md5(k || ':' || tgt), 1, len);
          INSERT INTO public.video_short_links (slug, kind, target) VALUES (s, k, tgt)
          ON CONFLICT DO NOTHING;
          SELECT slug INTO found_slug FROM public.video_short_links WHERE kind = k AND target = tgt;
          EXIT WHEN found_slug IS NOT NULL;
        END LOOP;
      END IF;
    END IF;
    result := result || to_jsonb(found_slug);
  END LOOP;
  RETURN result;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.register_video_links(jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.register_video_links(jsonb) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.resolve_video_link(_slug text)
RETURNS TABLE (kind text, target text)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.video_short_links v
     SET clicks = v.clicks + 1, last_click_at = now()
   WHERE v.slug = _slug AND _slug ~ '^[0-9a-f]{7,14}$'
  RETURNING v.kind, v.target;
$$;
REVOKE EXECUTE ON FUNCTION public.resolve_video_link(text) FROM public;
GRANT EXECUTE ON FUNCTION public.resolve_video_link(text) TO anon, authenticated, service_role;