import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { estimateReadingMinutes } from "@/lib/blogShare";
import { PRO_HOME, tri } from "@/constants/proHomeTexts";
import { dismissRead, isReadDismissed, readDismissedSlug, WEEKLY_READ_EVENT } from "@/lib/weeklyRead";
import { SideCard } from "./SideCards";

interface Row { slug: string; title_pt: string; title_en: string | null; content_pt: string }

/** Artigo mais recente do blog; dispensado, só volta quando sai um artigo novo. */
function useWeeklyRead() {
  const { data } = useQuery({
    queryKey: ["weekly-read"],
    staleTime: 30 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blog_posts")
        .select("slug, title_pt, title_en, content_pt")
        .eq("published", true)
        .order("published_at", { ascending: false })
        .limit(1);
      if (error) throw error;
      return ((data || [])[0] as Row | undefined) ?? null;
    },
  });
  const [dismissed, setDismissed] = useState(() => readDismissedSlug());
  useEffect(() => {
    const sync = () => setDismissed(readDismissedSlug());
    window.addEventListener(WEEKLY_READ_EVENT, sync);
    return () => window.removeEventListener(WEEKLY_READ_EVENT, sync);
  }, []);
  const post = data && !isReadDismissed(data.slug, dismissed) ? data : null;
  return { post, dismiss: () => { if (post) { dismissRead(post.slug); setDismissed(post.slug); } } };
}

/** `side`: card da coluna lateral (computador). `inline`: uma linha ao fim da lista (celular e tablet). */
export default function WeeklyReadCard({ variant }: { variant: "side" | "inline" }) {
  const { language } = useLanguage();
  const { post, dismiss } = useWeeklyRead();
  if (!post) return null;
  const title = language === "en" && post.title_en ? post.title_en : post.title_pt;
  const minutes = tri(PRO_HOME.readMinutes, language).replace("{m}", String(estimateReadingMinutes(post.content_pt)));
  const dismissLabel = tri(PRO_HOME.dismiss, language);

  if (variant === "inline") {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-card px-3 py-2" data-testid="weekly-read-inline">
        <BookOpen className="h-4 w-4 shrink-0 text-muted-foreground" />
        <Link to={`/blog/${post.slug}`} className="min-w-0 flex-1">
          <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{tri(PRO_HOME.readTitle, language)} · {minutes}</span>
          <span className="block truncate text-sm text-foreground">{title}</span>
        </Link>
        <button type="button" onClick={dismiss} aria-label={dismissLabel} title={dismissLabel} className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <SideCard
      icon={BookOpen}
      title={tri(PRO_HOME.readTitle, language)}
      testId="weekly-read"
      action={<button type="button" onClick={dismiss} className="shrink-0 text-[11px] font-medium text-muted-foreground hover:text-foreground">{dismissLabel}</button>}
    >
      <Link to={`/blog/${post.slug}`} className="group block rounded-md px-1 py-0.5 hover:bg-muted/60">
        <span className="line-clamp-2 text-sm text-foreground group-hover:text-primary">{title}</span>
        <span className="mt-0.5 block text-[11px] text-muted-foreground">{minutes}</span>
      </Link>
    </SideCard>
  );
}
