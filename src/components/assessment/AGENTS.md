# Assessment form
- Anamnesis order lives in `buildStepSequence` (AnamnesisForm): sex/age comes right after the purpose step in every flow (self, pro link, clinic link, preventive), before any complaint question; drafts restore by step ID, never by position, so reordering stays safe.
- The pain pattern step is one compact screen of chips (pattern, weekly frequency only when intermittent, night waking); stored keys/values are unchanged because reports, PDFs and AI prompts read them.
- Render saved AI disclaimers through `formatClinicalDisclaimer` in result and summary views; presentation-only normalization preserves historical records and safety warnings.
