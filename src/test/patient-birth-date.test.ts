import { describe, it, expect } from "vitest";
import { formatPatientBirthDate, registeredBirthDate } from "@/lib/patientBirthDate";
import { ageOnDate } from "@/lib/seniorModule";

describe("registration birth date", () => {
  it("keeps Mary's January 6 in Brazil instead of shifting to January 5", () => {
    expect(formatPatientBirthDate("1948-01-06", "pt-BR")).toBe("06/01/1948");
    expect(formatPatientBirthDate("1948-01-06", "en-US")).toBe("1/6/1948");
    expect(formatPatientBirthDate("1948-01-06", "es-ES")).toBe("6/1/1948");
  });
  it("uses the registration over a conflicting manual assessment", () => {
    expect(registeredBirthDate("1948-01-06", "1948-01-05")).toBe("1948-01-06");
  });
  it("retains assessment fallback only when registration is empty", () => {
    expect(registeredBirthDate(null, "1948-01-05")).toBe("1948-01-05");
    expect(registeredBirthDate(null, null)).toBeNull();
  });
  it("does not advance age before the calendar birthday", () => {
    expect(ageOnDate("1948-01-06", new Date(2026, 0, 5, 12))).toBe(77);
    expect(ageOnDate("1948-01-06", new Date(2026, 0, 6, 12))).toBe(78);
  });
});
