-- ============================================================
-- RiseUp — Block Builder & Random Group Assignments
-- Migration: 002_block_builder_and_group_assignments.sql
--
-- 1. Compatibility migration: renames legacy block type values
--    (pair_task -> pair_work, group_task -> group_work) on live
--    lesson_steps rows. Historical session_lesson_snapshots and
--    lesson_versions are immutable JSONB and are intentionally
--    left untouched — the app normalizes legacy type strings at
--    read time (see normalizeBlockType in src/types/index.ts) so
--    old sessions keep rendering correctly.
--
-- 2. New tables for live random pair/group assignment:
--    session_group_sets, session_groups, session_group_members.
--    Every reshuffle creates a new group_set version; old
--    versions are kept for history and are never deleted.
-- ============================================================

-- ─────────────────────────────────────────────────────────────
-- 1. Legacy block type compatibility migration
-- ─────────────────────────────────────────────────────────────
UPDATE public.lesson_steps SET type = 'pair_work'  WHERE type = 'pair_task';
UPDATE public.lesson_steps SET type = 'group_work' WHERE type = 'group_task';

-- ─────────────────────────────────────────────────────────────
-- session_group_sets
-- One row per (re)generation of pairs/groups for a live block.
-- Only one row per (session_id, lesson_step_id) has is_active = TRUE.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.session_group_sets (
  id                 UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id         UUID        NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  lesson_step_id     UUID        NOT NULL,   -- step UUID from the session snapshot
  assignment_type    TEXT        NOT NULL CHECK (assignment_type IN ('pair_work', 'group_work')),
  target_group_size  INTEGER,
  version_number     INTEGER     NOT NULL,
  is_active          BOOLEAN     NOT NULL DEFAULT TRUE,
  created_by         UUID        NOT NULL REFERENCES public.profiles(id),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_id, lesson_step_id, version_number)
);

CREATE INDEX idx_group_sets_session_step ON public.session_group_sets(session_id, lesson_step_id);
CREATE INDEX idx_group_sets_active       ON public.session_group_sets(session_id, lesson_step_id) WHERE is_active;

-- ─────────────────────────────────────────────────────────────
-- session_groups
-- One row per pair/group within a group_set.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.session_groups (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  group_set_id  UUID        NOT NULL REFERENCES public.session_group_sets(id) ON DELETE CASCADE,
  label         TEXT        NOT NULL,
  position      INTEGER     NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_groups_set_id ON public.session_groups(group_set_id);

-- ─────────────────────────────────────────────────────────────
-- session_group_members
-- Which participant belongs to which group.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.session_group_members (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id       UUID        NOT NULL REFERENCES public.session_groups(id) ON DELETE CASCADE,
  participant_id UUID        NOT NULL REFERENCES public.session_participants(id) ON DELETE CASCADE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (group_id, participant_id)
);

CREATE INDEX idx_group_members_group_id       ON public.session_group_members(group_id);
CREATE INDEX idx_group_members_participant_id ON public.session_group_members(participant_id);

-- ─────────────────────────────────────────────────────────────
-- Row Level Security
-- Same pattern as session_participants: hosts get full RLS-backed
-- access to their own sessions' data. Participants have no Supabase
-- auth identity, so they read their own group assignment exclusively
-- through /api/participant/group using the service-role admin client,
-- scoped server-side to their own participant_id.
-- ─────────────────────────────────────────────────────────────
ALTER TABLE public.session_group_sets     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_groups         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_group_members  ENABLE ROW LEVEL SECURITY;

-- ── session_group_sets ───────────────────────────────────────
CREATE POLICY "group_sets: host select"
  ON public.session_group_sets FOR SELECT
  USING (session_id IN (SELECT id FROM public.sessions WHERE host_id = auth.uid()));

CREATE POLICY "group_sets: host insert"
  ON public.session_group_sets FOR INSERT
  WITH CHECK (
    session_id IN (SELECT id FROM public.sessions WHERE host_id = auth.uid())
    AND created_by = auth.uid()
  );

CREATE POLICY "group_sets: host update"
  ON public.session_group_sets FOR UPDATE
  USING (session_id IN (SELECT id FROM public.sessions WHERE host_id = auth.uid()));

-- ── session_groups ───────────────────────────────────────────
CREATE POLICY "groups: host select"
  ON public.session_groups FOR SELECT
  USING (
    group_set_id IN (
      SELECT id FROM public.session_group_sets
      WHERE session_id IN (SELECT id FROM public.sessions WHERE host_id = auth.uid())
    )
  );

CREATE POLICY "groups: host insert"
  ON public.session_groups FOR INSERT
  WITH CHECK (
    group_set_id IN (
      SELECT id FROM public.session_group_sets
      WHERE session_id IN (SELECT id FROM public.sessions WHERE host_id = auth.uid())
    )
  );

-- ── session_group_members ────────────────────────────────────
CREATE POLICY "group_members: host select"
  ON public.session_group_members FOR SELECT
  USING (
    group_id IN (
      SELECT sg.id FROM public.session_groups sg
      JOIN public.session_group_sets gs ON gs.id = sg.group_set_id
      WHERE gs.session_id IN (SELECT id FROM public.sessions WHERE host_id = auth.uid())
    )
  );

CREATE POLICY "group_members: host insert"
  ON public.session_group_members FOR INSERT
  WITH CHECK (
    group_id IN (
      SELECT sg.id FROM public.session_groups sg
      JOIN public.session_group_sets gs ON gs.id = sg.group_set_id
      WHERE gs.session_id IN (SELECT id FROM public.sessions WHERE host_id = auth.uid())
    )
  );
