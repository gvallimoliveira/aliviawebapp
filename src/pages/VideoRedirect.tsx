import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { videoDestination } from "@/lib/videoShortLinks";

/** aliviawebapp.com.br/v/<id>: conta o acesso e leva ao vídeo do exercício. */
const VideoRedirect = () => {
  const { id } = useParams();
  const { t } = useLanguage();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const slug = String(id || "").toLowerCase();
      if (!/^[0-9a-f]{7,14}$/.test(slug)) { setFailed(true); return; }
      try {
        const { data, error } = await (supabase as any).rpc("resolve_video_link", { _slug: slug });
        const row = Array.isArray(data) ? data[0] : data;
        const url = !error && row ? videoDestination(String(row.kind), String(row.target)) : null;
        if (cancelled) return;
        if (url) window.location.replace(url);
        else setFailed(true);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  return (
    <main className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="max-w-sm text-center space-y-3">
        <p className="text-lg font-semibold text-foreground">{failed ? t("video_link.not_found_title") : t("video_link.opening")}</p>
        {failed && <p className="text-sm text-muted-foreground">{t("video_link.not_found_text")}</p>}
      </div>
    </main>
  );
};

export default VideoRedirect;
