-- ============================================================
-- RiseUp — Initial Schema
-- Migration: 001_initial_schema.sql
--
-- Tables: profiles, lessons, lesson_steps, lesson_versions,
--         sessions, session_lesson_snapshots, session_participants,
--         participant_responses, participant_progress,
--         session_words, session_events
--
-- Includes: updated_at triggers, RLS policies, indexes,
--           foreign keys, join_code generation helper,
--           handle_new_user trigger for profile auto-creation.
-- ============================================================

-- ─────────────────────────────────────────────────────────────
-- Shared helpers
-- ─────────────────────────────────────────────────────────────

-- Automatically maintain updated_at on every UPDATE
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ─────────────────────────────────────────────────────────────
-- profiles
-- One row per authenticated host. Created automatically on
-- auth.users INSERT via handle_new_user trigger below.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.profiles (
  id            UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name  TEXT        NOT NULL,
  role          TEXT        NOT NULL DEFAULT 'host' CHECK (role IN ('host', 'admin')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Auto-create profile when a user registers
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1), 'Host'),
    'host'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ─────────────────────────────────────────────────────────────
-- lessons
-- A lesson belongs to exactly one host (owner_id).
-- Creating Lesson A never affects Lesson B — each has its own UUID.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.lessons (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id     UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title        TEXT        NOT NULL,
  description  TEXT,
  language     TEXT        NOT NULL DEFAULT 'en',
  level        TEXT,
  status       TEXT        NOT NULL DEFAULT 'draft'
                           CHECK (status IN ('draft', 'published', 'archived')),
  cover_data   JSONB,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  archived_at  TIMESTAMPTZ,
  deleted_at   TIMESTAMPTZ   -- soft-delete; NULL = active
);

CREATE INDEX idx_lessons_owner_id   ON public.lessons(owner_id);
CREATE INDEX idx_lessons_status     ON public.lessons(status);
CREATE INDEX idx_lessons_deleted_at ON public.lessons(deleted_at) WHERE deleted_at IS NULL;

CREATE TRIGGER trg_lessons_updated_at
  BEFORE UPDATE ON public.lessons
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- lesson_steps
-- Each block inside a lesson. Reordering only changes position;
-- deleting uses soft-delete so other steps are unaffected.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.lesson_steps (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id     UUID        NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  phase         TEXT        NOT NULL CHECK (phase IN ('prepare', 'live', 'homework')),
  type          TEXT        NOT NULL,    -- see BLOCK_TYPES in src/types/index.ts
  title         TEXT        NOT NULL DEFAULT '',
  instructions  TEXT        NOT NULL DEFAULT '',
  content       JSONB       NOT NULL DEFAULT '{}',
  position      INTEGER     NOT NULL DEFAULT 0,
  is_required   BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at    TIMESTAMPTZ           -- soft-delete; NULL = active
);

CREATE INDEX idx_steps_lesson_id   ON public.lesson_steps(lesson_id);
CREATE INDEX idx_steps_phase       ON public.lesson_steps(lesson_id, phase);
CREATE INDEX idx_steps_deleted_at  ON public.lesson_steps(deleted_at) WHERE deleted_at IS NULL;

CREATE TRIGGER trg_lesson_steps_updated_at
  BEFORE UPDATE ON public.lesson_steps
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- lesson_versions
-- Revision snapshots. Created on publish, manual save, and restore.
-- NOT created on every keystroke.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.lesson_versions (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id       UUID        NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  version_number  INTEGER     NOT NULL,
  snapshot        JSONB       NOT NULL,   -- full lesson + steps at that moment
  created_by      UUID        NOT NULL REFERENCES public.profiles(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  change_summary  TEXT,
  UNIQUE (lesson_id, version_number)
);

CREATE INDEX idx_versions_lesson_id ON public.lesson_versions(lesson_id);

-- ─────────────────────────────────────────────────────────────
-- sessions
-- A session is a live event created from a lesson.
-- join_code is unique across all sessions.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.sessions (
  id                   UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id            UUID        NOT NULL REFERENCES public.lessons(id),
  host_id              UUID        NOT NULL REFERENCES public.profiles(id),
  join_code            TEXT        NOT NULL UNIQUE,
  title                TEXT,
  status               TEXT        NOT NULL DEFAULT 'scheduled'
                                   CHECK (status IN (
                                     'scheduled', 'lobby', 'live',
                                     'homework', 'completed', 'cancelled'
                                   )),
  current_step_id      UUID,       -- FK to lesson_steps; set during live phase
  started_at           TIMESTAMPTZ,
  live_ended_at        TIMESTAMPTZ,
  homework_opened_at   TIMESTAMPTZ,
  completed_at         TIMESTAMPTZ,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sessions_host_id    ON public.sessions(host_id);
CREATE INDEX idx_sessions_join_code  ON public.sessions(join_code);
CREATE INDEX idx_sessions_status     ON public.sessions(status);
CREATE INDEX idx_sessions_lesson_id  ON public.sessions(lesson_id);

CREATE TRIGGER trg_sessions_updated_at
  BEFORE UPDATE ON public.sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- session_lesson_snapshots
-- Immutable copy of the lesson structure at session creation.
-- Ensures history is correct even after the lesson is edited.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.session_lesson_snapshots (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id       UUID        NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  lesson_snapshot  JSONB       NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_id)  -- exactly one snapshot per session
);

-- ─────────────────────────────────────────────────────────────
-- session_participants
-- Participants are NOT Supabase auth users. They join anonymously
-- and are identified by a signed cookie. participant_token_hash
-- stores SHA-256 of their token so we can verify on the server.
-- UNIQUE(session_id, participant_token_hash) prevents duplicates.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.session_participants (
  id                    UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id            UUID        NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  display_name          TEXT        NOT NULL,
  participant_token_hash TEXT       NOT NULL,   -- SHA-256 hex of the signed token
  joined_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  connection_status     TEXT        NOT NULL DEFAULT 'active'
                                    CHECK (connection_status IN ('active', 'disconnected')),
  prepare_completed_at  TIMESTAMPTZ,
  homework_completed_at TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_id, participant_token_hash)
);

CREATE INDEX idx_participants_session_id    ON public.session_participants(session_id);
CREATE INDEX idx_participants_token_hash    ON public.session_participants(participant_token_hash);

CREATE TRIGGER trg_participants_updated_at
  BEFORE UPDATE ON public.session_participants
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- participant_responses
-- UNIQUE (participant_id, lesson_step_id) prevents accidental
-- duplicate response records. Updates overwrite the existing row.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.participant_responses (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id       UUID        NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  participant_id   UUID        NOT NULL REFERENCES public.session_participants(id) ON DELETE CASCADE,
  lesson_step_id   UUID        NOT NULL,   -- step UUID from the snapshot
  response         JSONB       NOT NULL DEFAULT '{}',
  submitted_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (participant_id, lesson_step_id)
);

CREATE INDEX idx_responses_session_id     ON public.participant_responses(session_id);
CREATE INDEX idx_responses_participant_id ON public.participant_responses(participant_id);
CREATE INDEX idx_responses_step_id        ON public.participant_responses(lesson_step_id);

CREATE TRIGGER trg_responses_updated_at
  BEFORE UPDATE ON public.participant_responses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- participant_progress
-- Tracks viewed/completed status per step per participant.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.participant_progress (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id       UUID        NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  participant_id   UUID        NOT NULL REFERENCES public.session_participants(id) ON DELETE CASCADE,
  lesson_step_id   UUID        NOT NULL,
  status           TEXT        NOT NULL DEFAULT 'not_started'
                               CHECK (status IN ('not_started', 'viewed', 'completed')),
  completed_at     TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (participant_id, lesson_step_id)
);

CREATE INDEX idx_progress_participant_id ON public.participant_progress(participant_id);
CREATE INDEX idx_progress_session_id     ON public.participant_progress(session_id);

CREATE TRIGGER trg_progress_updated_at
  BEFORE UPDATE ON public.participant_progress
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- session_words
-- Words added by the host during live. Available in homework.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.session_words (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  UUID        NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  term        TEXT        NOT NULL,
  translation TEXT,
  example     TEXT,
  notes       TEXT,
  created_by  UUID        NOT NULL REFERENCES public.profiles(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_words_session_id ON public.session_words(session_id);

CREATE TRIGGER trg_session_words_updated_at
  BEFORE UPDATE ON public.session_words
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- session_events
-- Immutable audit log of session actions.
-- actor_id is host profile ID or participant ID depending on actor_type.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.session_events (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  UUID        NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  event_type  TEXT        NOT NULL,
  actor_type  TEXT        NOT NULL CHECK (actor_type IN ('host', 'participant', 'system')),
  actor_id    UUID,               -- nullable: profile UUID or participant UUID
  payload     JSONB       NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_events_session_id  ON public.session_events(session_id);
CREATE INDEX idx_events_event_type  ON public.session_events(event_type);

-- ─────────────────────────────────────────────────────────────
-- Row Level Security
-- All participant operations are handled server-side via API routes
-- using the service role key, so we use host-only RLS here.
-- Participants access data exclusively through /api/* routes.
-- ─────────────────────────────────────────────────────────────

ALTER TABLE public.profiles                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_steps             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_versions          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_lesson_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_participants     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participant_responses    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participant_progress     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_words            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_events           ENABLE ROW LEVEL SECURITY;

-- ── profiles ─────────────────────────────────────────────────
-- A host can read and update only their own profile.
CREATE POLICY "profiles: owner read"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "profiles: owner insert"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles: owner update"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ── lessons ──────────────────────────────────────────────────
-- A host can only access their own lessons (never another host's).
CREATE POLICY "lessons: owner select"
  ON public.lessons FOR SELECT
  USING (owner_id = auth.uid() AND deleted_at IS NULL);

CREATE POLICY "lessons: owner insert"
  ON public.lessons FOR INSERT
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "lessons: owner update"
  ON public.lessons FOR UPDATE
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "lessons: owner delete"
  ON public.lessons FOR DELETE
  USING (owner_id = auth.uid());

-- ── lesson_steps ─────────────────────────────────────────────
-- Only accessible to the owner of the parent lesson.
CREATE POLICY "lesson_steps: owner select"
  ON public.lesson_steps FOR SELECT
  USING (
    deleted_at IS NULL
    AND lesson_id IN (SELECT id FROM public.lessons WHERE owner_id = auth.uid())
  );

CREATE POLICY "lesson_steps: owner insert"
  ON public.lesson_steps FOR INSERT
  WITH CHECK (
    lesson_id IN (SELECT id FROM public.lessons WHERE owner_id = auth.uid())
  );

CREATE POLICY "lesson_steps: owner update"
  ON public.lesson_steps FOR UPDATE
  USING (
    lesson_id IN (SELECT id FROM public.lessons WHERE owner_id = auth.uid())
  );

CREATE POLICY "lesson_steps: owner delete"
  ON public.lesson_steps FOR DELETE
  USING (
    lesson_id IN (SELECT id FROM public.lessons WHERE owner_id = auth.uid())
  );

-- ── lesson_versions ──────────────────────────────────────────
CREATE POLICY "lesson_versions: owner select"
  ON public.lesson_versions FOR SELECT
  USING (
    lesson_id IN (SELECT id FROM public.lessons WHERE owner_id = auth.uid())
  );

CREATE POLICY "lesson_versions: owner insert"
  ON public.lesson_versions FOR INSERT
  WITH CHECK (
    lesson_id IN (SELECT id FROM public.lessons WHERE owner_id = auth.uid())
    AND created_by = auth.uid()
  );

-- ── sessions ─────────────────────────────────────────────────
-- Only the host can see and modify their sessions.
CREATE POLICY "sessions: host select"
  ON public.sessions FOR SELECT
  USING (host_id = auth.uid());

CREATE POLICY "sessions: host insert"
  ON public.sessions FOR INSERT
  WITH CHECK (host_id = auth.uid());

CREATE POLICY "sessions: host update"
  ON public.sessions FOR UPDATE
  USING (host_id = auth.uid())
  WITH CHECK (host_id = auth.uid());

-- ── session_lesson_snapshots ─────────────────────────────────
CREATE POLICY "snapshots: host select"
  ON public.session_lesson_snapshots FOR SELECT
  USING (
    session_id IN (SELECT id FROM public.sessions WHERE host_id = auth.uid())
  );

CREATE POLICY "snapshots: host insert"
  ON public.session_lesson_snapshots FOR INSERT
  WITH CHECK (
    session_id IN (SELECT id FROM public.sessions WHERE host_id = auth.uid())
  );

-- ── session_participants ─────────────────────────────────────
-- Host can see participants in their sessions.
-- Participants access their own records through API routes (service role).
CREATE POLICY "participants: host select"
  ON public.session_participants FOR SELECT
  USING (
    session_id IN (SELECT id FROM public.sessions WHERE host_id = auth.uid())
  );

-- ── participant_responses ────────────────────────────────────
-- Host can see all responses for their sessions.
-- Participants submit responses through API routes (service role).
CREATE POLICY "responses: host select"
  ON public.participant_responses FOR SELECT
  USING (
    session_id IN (SELECT id FROM public.sessions WHERE host_id = auth.uid())
  );

-- ── participant_progress ─────────────────────────────────────
CREATE POLICY "progress: host select"
  ON public.participant_progress FOR SELECT
  USING (
    session_id IN (SELECT id FROM public.sessions WHERE host_id = auth.uid())
  );

-- ── session_words ────────────────────────────────────────────
CREATE POLICY "words: host select"
  ON public.session_words FOR SELECT
  USING (
    session_id IN (SELECT id FROM public.sessions WHERE host_id = auth.uid())
  );

CREATE POLICY "words: host insert"
  ON public.session_words FOR INSERT
  WITH CHECK (
    session_id IN (SELECT id FROM public.sessions WHERE host_id = auth.uid())
    AND created_by = auth.uid()
  );

CREATE POLICY "words: host update"
  ON public.session_words FOR UPDATE
  USING (
    session_id IN (SELECT id FROM public.sessions WHERE host_id = auth.uid())
  );

CREATE POLICY "words: host delete"
  ON public.session_words FOR DELETE
  USING (
    session_id IN (SELECT id FROM public.sessions WHERE host_id = auth.uid())
  );

-- ── session_events ───────────────────────────────────────────
CREATE POLICY "events: host select"
  ON public.session_events FOR SELECT
  USING (
    session_id IN (SELECT id FROM public.sessions WHERE host_id = auth.uid())
  );

CREATE POLICY "events: host insert"
  ON public.session_events FOR INSERT
  WITH CHECK (
    session_id IN (SELECT id FROM public.sessions WHERE host_id = auth.uid())
    AND actor_type = 'host'
  );
