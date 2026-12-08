-- Removes the fictitious demo data created on 2026-12-08 for marketing prints
-- (professional Paula Mendes, patients Marina Duarte and Carla Nunes). Every row is
-- addressed by its deterministic id; the three sign-in accounts are removed separately in Admin.
DELETE FROM public.patient_announcements WHERE id = md5('demo:paula:notice')::uuid;
DELETE FROM public.appointment_requests WHERE id = md5('demo:marina:req')::uuid;
DELETE FROM public.readiness_checkins WHERE patient_id = md5('demo:marina-duarte')::uuid;
DELETE FROM public.periodization_links WHERE patient_id IN (md5('demo:marina-duarte')::uuid, md5('demo:carla-nunes')::uuid);
DELETE FROM public.periodization_cycles WHERE plan_id IN (md5('demo:marina:plan')::uuid, md5('demo:carla:plan')::uuid);
DELETE FROM public.periodization_plans WHERE id IN (md5('demo:marina:plan')::uuid, md5('demo:carla:plan')::uuid);
DELETE FROM public.exercise_program_items WHERE program_id IN (md5('demo:marina:hep')::uuid, md5('demo:carla:hep')::uuid);
DELETE FROM public.exercise_programs WHERE id IN (md5('demo:marina:hep')::uuid, md5('demo:carla:hep')::uuid);
DELETE FROM public.assessments WHERE professional_id = md5('demo:paula-mendes')::uuid;
DELETE FROM public.patient_link_preauthorizations WHERE professional_id = md5('demo:paula-mendes')::uuid;
DELETE FROM public.patients WHERE professional_id = md5('demo:paula-mendes')::uuid;
DELETE FROM public.professionals WHERE id = md5('demo:paula-mendes')::uuid;
