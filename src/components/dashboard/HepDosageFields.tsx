import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  HEP_SET_OPTIONS, HEP_REPETITION_OPTIONS, HEP_ISOMETRY_OPTIONS,
  hepSetsSchema, readHepDosage, writeHepDosage,
} from "@/lib/hepDosage";

interface Props {
  sets: string;
  reps: string;
  onChange: (field: "sets" | "reps", value: string) => void;
}

export default function HepDosageFields({ sets, reps, onChange }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const dose = readHepDosage(reps);
  const setDose = (mode: "repetitions" | "isometry", value: string) => {
    const next = writeHepDosage(mode, value);
    if (next !== null) onChange("reps", next);
  };
  const renderOptions = (values: string[], current: string, unit = "") => (
    <>
      {current && !values.includes(current) && <SelectItem value={current}>{current}{unit}</SelectItem>}
      {values.map((value) => <SelectItem key={value} value={value}>{value}{unit}</SelectItem>)}
    </>
  );

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      <div className="min-w-0 space-y-1">
        <Label htmlFor={`${id}-sets`} className="text-xs">{t("hep.dosage.sets")}</Label>
        <Select value={sets} onValueChange={(value) => {
          const parsed = hepSetsSchema.safeParse(value);
          if (parsed.success) onChange("sets", String(parsed.data));
        }}>
          <SelectTrigger id={`${id}-sets`} className="h-9 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>{renderOptions(HEP_SET_OPTIONS, sets)}</SelectContent>
        </Select>
      </div>
      <div className="min-w-0 space-y-1">
        <Label htmlFor={`${id}-reps`} className="text-xs">{t("hep.dosage.repetitions")}</Label>
        <Select value={dose.mode === "repetitions" ? dose.value : "none"} onValueChange={(value) => setDose("repetitions", value)}>
          <SelectTrigger id={`${id}-reps`} className="h-9 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            {dose.mode === "isometry" && <SelectItem value="none" disabled>{t("hep.dosage.not_applicable")}</SelectItem>}
            {renderOptions(HEP_REPETITION_OPTIONS, dose.mode === "repetitions" ? dose.value : "")}
          </SelectContent>
        </Select>
      </div>
      <div className="min-w-0 space-y-1">
        <Label htmlFor={`${id}-hold`} className="text-xs">{t("hep.dosage.isometry")}</Label>
        <Select value={dose.mode === "isometry" ? dose.value : "none"} onValueChange={(value) => {
          if (value === "none") setDose("repetitions", "10");
          else setDose("isometry", value);
        }}>
          <SelectTrigger id={`${id}-hold`} className="h-9 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">{t("hep.dosage.no_isometry")}</SelectItem>
            {renderOptions(HEP_ISOMETRY_OPTIONS, dose.mode === "isometry" ? dose.value : "", "s")}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}