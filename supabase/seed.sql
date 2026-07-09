-- ============================================================
-- RiseUp — Optional Demo Seed
--
-- Run ONLY to populate demo data for development/testing.
-- This script must NEVER run automatically or in production.
--
-- Usage:
--   psql "$DATABASE_URL" < supabase/seed.sql
-- or in Supabase SQL editor.
--
-- Prerequisites: a user account must already exist.
-- Replace the UUID below with an actual profile id from auth.users.
-- ============================================================

DO $$
DECLARE
  v_host_id   UUID;
  v_lesson_id UUID;
  v_session_id UUID;
  v_code TEXT := 'DEMO01';
BEGIN
  -- ── pick the first profile available (demo only) ──────────
  SELECT id INTO v_host_id FROM public.profiles LIMIT 1;

  IF v_host_id IS NULL THEN
    RAISE EXCEPTION 'No profiles found. Register a host account first.';
  END IF;

  -- ── demo lesson ───────────────────────────────────────────
  INSERT INTO public.lessons (owner_id, title, description, language, level, status)
  VALUES (
    v_host_id,
    '[DEMO] Урок про путешествия',
    'Демо-урок для тестирования платформы. Можно удалить.',
    'en', 'B1', 'published'
  )
  RETURNING id INTO v_lesson_id;

  -- prepare block
  INSERT INTO public.lesson_steps (lesson_id, phase, type, title, instructions, content, position)
  VALUES
    (v_lesson_id, 'prepare', 'vocabulary', 'Vocabulary', 'Study these travel words before the meeting.',
     '{"words":[{"term":"journey","translation":"путешествие","example":"It was a long journey."},{"term":"destination","translation":"место назначения","example":"Our destination is Paris."}]}', 0),
    (v_lesson_id, 'live', 'discussion', 'Discussion', 'Share your favourite travel memory.',
     '{"topic":"Favourite travel memory","prompts":["Where did you go?","What was the best moment?"]}', 0),
    (v_lesson_id, 'live', 'poll', 'Quick Poll', 'Which type of travel do you prefer?',
     '{"question":"Preferred travel style?","options":["Solo","With friends","Family trip","Group tour"],"allow_multiple":false}', 1),
    (v_lesson_id, 'homework', 'writing_task', 'Write about your dream trip', 'Write 5–8 sentences.',
     '{"prompt":"Describe your dream holiday destination.","min_words":40}', 0);

  -- demo session
  INSERT INTO public.sessions (lesson_id, host_id, join_code, title, status)
  VALUES (v_lesson_id, v_host_id, v_code, '[DEMO] Пробная сессия', 'lobby')
  RETURNING id INTO v_session_id;

  -- snapshot
  INSERT INTO public.session_lesson_snapshots (session_id, lesson_snapshot)
  SELECT v_session_id, row_to_json(l)::jsonb
  FROM public.lessons l WHERE l.id = v_lesson_id;

  RAISE NOTICE 'Demo data inserted. Lesson: %, Session join code: %', v_lesson_id, v_code;
END;
$$;
