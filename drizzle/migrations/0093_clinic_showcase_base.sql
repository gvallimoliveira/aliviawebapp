ALTER TABLE public.patients ADD COLUMN is_demo boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.patients.is_demo IS 'Internal cleanup marker for persisted showcase patients; never a display filter.';
CREATE TABLE public.demo_patient_records (patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE RESTRICT,table_name text NOT NULL,record_id uuid NOT NULL,PRIMARY KEY(table_name,record_id));
GRANT SELECT ON public.demo_patient_records TO authenticated;
GRANT ALL ON public.demo_patient_records TO service_role;
ALTER TABLE public.demo_patient_records ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.can_manage_demo_patients(_actor uuid,_clinic uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT _actor='e428f8ef-4c84-4c6a-8fd3-7bf97ee74997'::uuid AND public.is_admin(_actor) AND EXISTS(SELECT 1 FROM clinic_members WHERE user_id=_actor AND clinic_id=_clinic AND status='active' AND role='owner'); $$;
REVOKE ALL ON FUNCTION public.can_manage_demo_patients(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.can_manage_demo_patients(uuid,uuid) TO authenticated,service_role;
CREATE POLICY demo_registry_read ON public.demo_patient_records FOR SELECT TO authenticated USING (EXISTS(SELECT 1 FROM patients p WHERE p.id=patient_id AND public.can_manage_demo_patients(auth.uid(),p.clinic_id)));
CREATE OR REPLACE FUNCTION public.guard_demo_marker() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF (TG_OP='INSERT' AND NEW.is_demo) OR (TG_OP='UPDATE' AND NEW.is_demo IS DISTINCT FROM OLD.is_demo) THEN IF coalesce(auth.role(),'') <> 'service_role' THEN RAISE EXCEPTION 'demo_marker_server_only' USING ERRCODE='42501'; END IF; END IF; RETURN NEW; END $$;
CREATE TRIGGER guard_demo_marker BEFORE INSERT OR UPDATE ON public.patients FOR EACH ROW EXECUTE FUNCTION public.guard_demo_marker();
CREATE OR REPLACE FUNCTION public.track_demo_record() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE j jsonb:=to_jsonb(NEW); pid uuid; ref uuid; ref_table text; old_pid uuid;
BEGIN
 IF j ? 'patient_id' THEN SELECT id INTO pid FROM patients WHERE id=(j->>'patient_id')::uuid AND is_demo; END IF;
 IF pid IS NULL AND j ? 'clinic_id' AND j ? 'patient_email' THEN SELECT id INTO pid FROM patients WHERE is_demo AND clinic_id=(j->>'clinic_id')::uuid AND email=j->>'patient_email'; END IF;
 IF pid IS NULL THEN FOREACH ref_table IN ARRAY ARRAY['assessments','periodization_plans','periodization_cycles','exercise_programs','professional_appointments'] LOOP
 ref:=nullif(j->>CASE ref_table WHEN 'assessments' THEN 'assessment_id' WHEN 'periodization_plans' THEN 'plan_id' WHEN 'periodization_cycles' THEN 'cycle_id' WHEN 'exercise_programs' THEN 'program_id' ELSE 'appointment_id' END,'')::uuid;
 SELECT patient_id INTO pid FROM demo_patient_records WHERE table_name=ref_table AND record_id=ref; EXIT WHEN pid IS NOT NULL; END LOOP; END IF;
 SELECT patient_id INTO old_pid FROM demo_patient_records WHERE table_name=TG_TABLE_NAME AND record_id=NEW.id;
 IF old_pid IS NOT NULL AND pid IS DISTINCT FROM old_pid THEN RAISE EXCEPTION 'demo_record_scope_locked'; END IF;
 IF pid IS NOT NULL THEN INSERT INTO demo_patient_records VALUES(pid,TG_TABLE_NAME,NEW.id) ON CONFLICT DO NOTHING; END IF; RETURN NEW;
END $$;
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['assessments','professional_appointments','periodization_plans','periodization_cycles','periodization_sessions','srpe_entries','readiness_checkins','pending_questionnaires','session_notes','exercise_programs','exercise_program_items','exercise_completions','cardio_functional_tests','clinic_feedback_surveys','patient_health_records','periodization_links','assessment_addenda','assessment_voice_notes','pain_mechanism_screenings','professional_notes','clinic_assessment_logs','clearance_items','plan_restrictions'] LOOP EXECUTE format('CREATE TRIGGER track_demo_record AFTER INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.track_demo_record()',t); END LOOP; END $$;
CREATE OR REPLACE FUNCTION public.demo_patient_inventory(_clinic uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF NOT coalesce(public.can_manage_demo_patients(auth.uid(),_clinic),false) THEN RAISE EXCEPTION 'Acesso restrito ao administrador da vitrine' USING ERRCODE='42501'; END IF; RETURN jsonb_build_object('patients',(SELECT count(*) FROM patients WHERE clinic_id=_clinic AND is_demo),'records',(SELECT count(*) FROM demo_patient_records d JOIN patients p ON p.id=d.patient_id WHERE p.clinic_id=_clinic AND p.is_demo)); END $$;
REVOKE ALL ON FUNCTION public.demo_patient_inventory(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.demo_patient_inventory(uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.clean_demo_patient_records(_patient uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r record; f record; t text; bad boolean; ids uuid[];
BEGIN
 IF NOT EXISTS(SELECT 1 FROM patients WHERE id=_patient AND is_demo) THEN RAISE EXCEPTION 'not_demo'; END IF;
 IF EXISTS(SELECT 1 FROM post_op_profiles WHERE patient_id=_patient) OR EXISTS(SELECT 1 FROM pre_op_profiles WHERE patient_id=_patient) OR EXISTS(SELECT 1 FROM patient_files WHERE patient_id=_patient) OR EXISTS(SELECT 1 FROM physiotech_reports WHERE patient_id=_patient) OR EXISTS(SELECT 1 FROM patient_photos ph JOIN patients p ON p.id=_patient WHERE ph.clinic_id=p.clinic_id AND ph.patient_email=p.email) THEN RAISE EXCEPTION 'Há arquivos ou dados especializados vinculados: limpeza automática bloqueada para revisão.'; END IF;
 FOR r IN SELECT 'patients' AS table_name,_patient AS record_id UNION ALL SELECT table_name,record_id FROM demo_patient_records WHERE patient_id=_patient LOOP
 FOR f IN SELECT c.conrelid::regclass AS child,a.attname AS col FROM pg_constraint c JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=c.conkey[1] WHERE c.contype='f' AND c.confrelid=('public.'||r.table_name)::regclass AND array_length(c.conkey,1)=1 AND c.connamespace='public'::regnamespace AND c.conrelid <> 'public.demo_patient_records'::regclass LOOP
 EXECUTE format('SELECT EXISTS(SELECT 1 FROM %s ch WHERE ch.%I=$1 AND NOT EXISTS(SELECT 1 FROM public.demo_patient_records d WHERE d.table_name=$2 AND d.record_id=ch.id AND d.patient_id=$3))',f.child,f.col) INTO bad USING r.record_id,replace(f.child::text,'public.',''),_patient;
 IF bad THEN RAISE EXCEPTION 'Dependência não rastreada em %: limpeza bloqueada',f.child; END IF; END LOOP; END LOOP;
 FOREACH t IN ARRAY ARRAY['exercise_completions','srpe_entries','readiness_checkins','periodization_links','clearance_items','plan_restrictions','periodization_sessions','periodization_cycles','periodization_plans','pending_questionnaires','session_notes','exercise_program_items','exercise_programs','clinic_feedback_surveys','cardio_functional_tests','patient_health_records','assessment_addenda','assessment_voice_notes','pain_mechanism_screenings','professional_notes','clinic_assessment_logs','professional_appointments','assessments'] LOOP
 SELECT array_agg(record_id) INTO ids FROM demo_patient_records WHERE patient_id=_patient AND table_name=t;
 IF t='assessments' THEN UPDATE assessments SET original_assessment_id=NULL WHERE id=ANY(ids); END IF;
 EXECUTE format('DELETE FROM public.%I WHERE id=ANY($1)',t) USING ids; END LOOP;
 DELETE FROM demo_patient_records WHERE patient_id=_patient;
END $$;
REVOKE ALL ON FUNCTION public.clean_demo_patient_records(uuid) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.delete_demo_patients(_clinic uuid,_expected integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE p record; n integer; BEGIN IF NOT coalesce(public.can_manage_demo_patients(auth.uid(),_clinic),false) THEN RAISE EXCEPTION 'Acesso restrito ao administrador da vitrine' USING ERRCODE='42501'; END IF; PERFORM pg_advisory_xact_lock(hashtextextended('demo-clinic:'||_clinic::text,0)); SELECT count(*) INTO n FROM patients WHERE clinic_id=_clinic AND is_demo; IF n <> _expected THEN RAISE EXCEPTION 'A quantidade mudou. Atualize a confirmação.'; END IF; FOR p IN SELECT id FROM patients WHERE clinic_id=_clinic AND is_demo FOR UPDATE LOOP PERFORM public.clean_demo_patient_records(p.id); DELETE FROM patients WHERE id=p.id AND is_demo AND clinic_id=_clinic; END LOOP; RETURN jsonb_build_object('deleted',n); END $$;
REVOKE ALL ON FUNCTION public.delete_demo_patients(uuid,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.delete_demo_patients(uuid,integer) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.seed_demo_patient(_actor uuid,_clinic uuid,_bundle jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE pid uuid; prof uuid; member uuid; t text; row jsonb; cols text; vals text; email text; k text; id uuid; n integer:=0;
BEGIN
 IF NOT coalesce(public.can_manage_demo_patients(_actor,_clinic),false) THEN RAISE EXCEPTION 'showcase_admin_only' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('demo-clinic:'||_clinic::text,0)); SELECT p.id INTO prof FROM professionals p WHERE user_id=_actor; SELECT m.id INTO member FROM clinic_members m WHERE user_id=_actor AND clinic_id=_clinic AND status='active'; IF prof IS NULL THEN RAISE EXCEPTION 'professional_required'; END IF;
 email:=lower(_bundle->'patient'->>'email'); IF email !~ '^[a-z0-9._+-]+@exemplo\.com$' THEN RAISE EXCEPTION 'fictional_email_required'; END IF;
 SELECT p.id INTO pid FROM patients p WHERE p.clinic_id=_clinic AND (lower(p.email)=email OR lower(p.full_name)=lower(_bundle->'patient'->>'full_name')) FOR UPDATE;
 IF pid IS NOT NULL THEN IF NOT EXISTS(SELECT 1 FROM patients WHERE patients.id=pid AND is_demo AND lower(patients.email)=email) THEN RAISE EXCEPTION 'Colisão com paciente existente; nenhum dado foi alterado.'; END IF; PERFORM public.clean_demo_patient_records(pid); ELSE pid:=gen_random_uuid(); END IF;
 row:=(_bundle->'patient')||jsonb_build_object('id',pid,'clinic_id',_clinic,'professional_id',prof,'is_demo',true,'cpf',NULL);
 SELECT string_agg(format('%I',key),','),string_agg(format('(jsonb_populate_record(NULL::public.patients,$1)).%I',key),',') INTO cols,vals FROM jsonb_object_keys(row) AS key;
 EXECUTE format('INSERT INTO public.patients(%s) SELECT %s ON CONFLICT(id) DO UPDATE SET full_name=EXCLUDED.full_name,email=EXCLUDED.email,birth_date=EXCLUDED.birth_date,occupation=EXCLUDED.occupation,phone=EXCLUDED.phone,load_monitoring_enabled=EXCLUDED.load_monitoring_enabled,prescribed_weekly_frequency=EXCLUDED.prescribed_weekly_frequency',cols,vals) USING row;
 FOREACH t IN ARRAY ARRAY['assessments','professional_appointments','periodization_plans','periodization_cycles','exercise_programs','exercise_program_items','periodization_sessions','srpe_entries','readiness_checkins','pending_questionnaires','session_notes','cardio_functional_tests','clinic_feedback_surveys'] LOOP
 FOR row IN SELECT value FROM jsonb_array_elements(coalesce(_bundle->'records'->t,'[]'::jsonb)) LOOP
 row:=row||jsonb_build_object('id',coalesce(row->>'id',gen_random_uuid()::text));
 FOR k IN SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=t AND column_name IN ('clinic_id','professional_id','patient_id','patient_email','patient_name') LOOP row:=row||jsonb_build_object(k,CASE k WHEN 'clinic_id' THEN _clinic::text WHEN 'professional_id' THEN prof::text WHEN 'patient_id' THEN pid::text WHEN 'patient_email' THEN email ELSE _bundle->'patient'->>'full_name' END); END LOOP;
 IF t='clinic_feedback_surveys' THEN row:=row||jsonb_build_object('clinician_member_id',member); END IF;
 IF t='assessments' THEN row:=row||jsonb_build_object('type','professional','status','completed','user_id',NULL); END IF;
 IF t IN ('cardio_functional_tests','periodization_plans') THEN row:=row||jsonb_build_object('created_by',_actor); END IF;
 IF EXISTS(SELECT 1 FROM jsonb_object_keys(row) AS key WHERE NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=t AND column_name=key)) THEN RAISE EXCEPTION 'unknown_column:%',t; END IF;
 SELECT string_agg(format('%I',key),','),string_agg(format('(jsonb_populate_record(NULL::public.%I,$1)).%I',t,key),',') INTO cols,vals FROM jsonb_object_keys(row) AS key;
 EXECUTE format('INSERT INTO public.%I(%s) SELECT %s RETURNING id',t,cols,vals) INTO id USING row;
 INSERT INTO demo_patient_records VALUES(pid,t,id) ON CONFLICT DO NOTHING; n:=n+1;
 END LOOP; END LOOP;
 RETURN jsonb_build_object('patient_id',pid,'records',n);
END $$;
REVOKE ALL ON FUNCTION public.seed_demo_patient(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.seed_demo_patient(uuid,uuid,jsonb) TO service_role;