# Inclinometer
- Use the shared device-frame sensor math for the public tool and RomTable overlay; reject stale/singular readings and require stable tare, never navigate away from clinical forms.
- Show valid live readings before tare, clearly marked uncalibrated; hold/apply still require a stable zero, so permission granted never looks like a dead display.
- Use manifest-only home-screen support, never add workers or cache around auth. Select the tool manifest synchronously in the head without changing existing app/Studio identities.
- Hold captures a fresh calibrated reading without a second stability gate: the capture tap itself can introduce motion; stable tare remains mandatory.
- Public captures keep only three anonymous measurements in tab-scoped sessionStorage with an in-memory fallback; clinical overlays never write this temporary history.
- Sensor permission is asked by tap once; returning from the background restarts listening by itself and a device that already delivered readings tries a silent start on reopening, falling back to the activate button. Backgrounding keeps the gravity-referenced inclination zero and held result but discards the rotation zero, whose reference can restart.
