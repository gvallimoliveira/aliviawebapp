import { motion } from "framer-motion";
import { ChevronRight, Info, PhoneCall } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useLanguage } from "@/contexts/LanguageContext";
import { LINK_SAFETY, linkSafetyText } from "@/constants/linkSafetyTexts";

interface Props {
  flaggedItems: Record<string, boolean>;
  professionalName?: string;
  onContinue: () => void;
  /** Encerrar é sempre escolha de quem responde; o link nunca para sozinho. */
  onEnd?: () => void;
  /** Resposta que pode pedir atendimento imediato: mostra a orientação de urgência, sem impedir de continuar. */
  urgent?: boolean;
  /** Reescreve o texto da pergunta (nome da pessoa avaliada quando um familiar responde). */
  formatQuestion?: (text: string) => string;
}

/**
 * "Sim" numa pergunta de segurança no link do profissional ou da clínica:
 * a resposta fica registrada, a equipe é avisada e o link continua.
 */
const RedFlagContinueScreen = ({ flaggedItems, professionalName, onContinue, onEnd, urgent, formatQuestion }: Props) => {
  const { t, language } = useLanguage();
  const text = (key: keyof typeof LINK_SAFETY) => linkSafetyText(LINK_SAFETY[key], language);
  const positive = Object.entries(flaggedItems).filter(([, v]) => v === true).map(([k]) => k);

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-center min-h-[60vh]" data-testid="link-safety-continue">
      <Card className="max-w-xl w-full rounded-xl">
        <CardContent className="py-8 px-6 sm:px-8 space-y-5">
          <div className="flex items-start gap-3">
            <div className="shrink-0 h-11 w-11 rounded-full bg-primary/10 flex items-center justify-center">
              <Info className="h-5 w-5 text-primary" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-foreground">{text("title")}</h2>
              <p className="text-sm text-muted-foreground mt-1">
                {professionalName ? text("introNamed").replace("{name}", professionalName) : text("intro")}
              </p>
            </div>
          </div>

          {urgent && (
            <div role="alert" data-testid="link-safety-urgent" className="flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4">
              <PhoneCall className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-foreground">{text("urgentTitle")}</p>
                <p className="text-sm text-foreground">{text("urgentBody")}</p>
              </div>
            </div>
          )}

          {positive.length > 0 && (
            <div className="rounded-lg border border-border p-4">
              <p className="text-xs uppercase tracking-wide font-semibold text-muted-foreground mb-2">{text("answered")}</p>
              <ul className="space-y-1.5">
                {positive.map((key) => (
                  <li key={key} className="text-sm flex gap-2">
                    <span className="text-primary">•</span>
                    <span>{formatQuestion ? formatQuestion(t(key)) : t(key)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-sm text-foreground">{text("keepGoing")}</p>

          <div className="flex flex-col gap-2 pt-1">
            <Button onClick={onContinue} size="lg" className="h-12 w-full gap-2 rounded-xl text-base">
              {text("continue")}
              <ChevronRight className="h-4 w-4" />
            </Button>
            {onEnd && (
              <Button onClick={onEnd} size="sm" variant="ghost" className="w-full text-muted-foreground">
                {text("end")}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};

export default RedFlagContinueScreen;
