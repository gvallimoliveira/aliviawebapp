ALTER TABLE public.exercise_completions ALTER COLUMN exercise_item_id DROP NOT NULL;
ALTER TABLE public.exercise_completions DROP CONSTRAINT exercise_completions_exercise_item_id_fkey;
ALTER TABLE public.exercise_completions ADD CONSTRAINT exercise_completions_exercise_item_id_fkey
  FOREIGN KEY (exercise_item_id) REFERENCES public.exercise_program_items(id) ON DELETE SET NULL;