import { useEffect, useState } from "react";
import { Eye, Loader2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { useToast } from "@/hooks/use-toast";
import { setAssessmentPatientRelease } from "@/lib/assessmentRelease";

interface Props {
  open: boolean;
  assessmentId: string;
  patientName: string;
  onFinished: (released: boolean) => void;
}

/** Closing reminder: private unless the professional explicitly releases it. */
const PatientReleaseOnSaveDialog = ({ open, assessmentId, patientName, onFinished }: Props) => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (open) setFailed(false);
  }, [open, assessmentId]);

  const release = async () => {
    setSaving(true);
    setFailed(false);
    const { error } = await setAssessmentPatientRelease(assessmentId, true);
    setSaving(false);
    if (error) {
      setFailed(true);
      return;
    }
    toast({ title: t("assessment.release.released_toast") });
    onFinished(true);
  };

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !saving) onFinished(false);
      }}
    >
      <AlertDialogContent data-testid="release-after-save-dialog">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-start gap-2">
            <Eye className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <span>{t("assessment.release.after_save_title")}</span>
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t("assessment.release.after_save_desc")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="rounded-xl border border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
          <p className="font-medium text-foreground">{patientName}</p>
          <p className="mt-1">{t("assessment.release.after_save_only_this")}</p>
        </div>
        {failed && (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
            {t("assessment.release.after_save_error")}
          </p>
        )}
        <AlertDialogFooter className="flex-col gap-2 sm:flex-row sm:gap-2">
          <AlertDialogCancel disabled={saving}>
            {t("assessment.release.after_save_skip")}
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={saving}
            onClick={(event) => {
              event.preventDefault();
              void release();
            }}
          >
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t("assessment.release.after_save_confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default PatientReleaseOnSaveDialog;
