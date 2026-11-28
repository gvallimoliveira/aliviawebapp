# Persisted clinic showcase
- Seeds use the existing clinical tables through one transactional service-only RPC; the technical registry tracks exact IDs so cleanup never relies on names.
- Only the designated platform administrator who owns the selected clinic may seed/clean; ordinary demo mode remains in memory.
- Inputs use local day offsets and internal keys, never existing row IDs, SQL, credentials or billing fields; reject invalid references before replacement.
- Post-op, pre-op, uploads and identity-less pain diaries are not generated; cleanup refuses untracked/specialized dependencies instead of cascading into them.
