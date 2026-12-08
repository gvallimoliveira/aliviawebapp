import { useNavigate } from "react-router-dom";
import { UserPlus } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { PATIENT_ACCOUNT_LINK_TEXTS } from "@/constants/patientAccountLinkTexts";

/** Optional invitation after an assessment answered through a professional or clinic link. */
const PatientAccountInvite = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { language } = useLanguage();
  const t = (PATIENT_ACCOUNT_LINK_TEXTS[(language as keyof typeof PATIENT_ACCOUNT_LINK_TEXTS)] ?? PATIENT_ACCOUNT_LINK_TEXTS.pt).invite;
  if (user) return null;
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-border bg-muted/30 p-4 text-left">
      <p className="text-sm font-semibold text-foreground">{t.title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{t.body}</p>
      <Button className="mt-3 gap-1.5 rounded-xl" onClick={() => navigate("/auth?mode=signup&redirect=/dashboard")}>
        <UserPlus className="h-4 w-4" />{t.button}
      </Button>
    </div>
  );
};

export default PatientAccountInvite;
