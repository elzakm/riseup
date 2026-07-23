import type { Database } from './database'

// ── Row aliases ───────────────────────────────────────────────
export type Profile             = Database['public']['Tables']['profiles']['Row']
export type Lesson              = Database['public']['Tables']['lessons']['Row']
export type LessonStep          = Database['public']['Tables']['lesson_steps']['Row']
export type LessonVersion       = Database['public']['Tables']['lesson_versions']['Row']
export type Session             = Database['public']['Tables']['sessions']['Row']
export type SessionSnapshot     = Database['public']['Tables']['session_lesson_snapshots']['Row']
export type SessionParticipant  = Database['public']['Tables']['session_participants']['Row']
export type ParticipantResponse = Database['public']['Tables']['participant_responses']['Row']
export type ParticipantProgress = Database['public']['Tables']['participant_progress']['Row']
export type SessionWord         = Database['public']['Tables']['session_words']['Row']
export type SessionEvent        = Database['public']['Tables']['session_events']['Row']
export type SessionGroupSet     = Database['public']['Tables']['session_group_sets']['Row']
export type SessionGroup        = Database['public']['Tables']['session_groups']['Row']
export type SessionGroupMember  = Database['public']['Tables']['session_group_members']['Row']

// ── Domain enums ──────────────────────────────────────────────
export type LessonStatus  = 'draft' | 'published' | 'archived'
export type SessionStatus = 'scheduled' | 'lobby' | 'live' | 'homework' | 'completed' | 'cancelled'
export type StepPhase     = 'prepare' | 'live' | 'homework'
export type ProgressStatus = 'not_started' | 'viewed' | 'completed'

// All supported block types.
// NOTE: these type values are stored verbatim in lesson_steps.type and inside
// immutable session_lesson_snapshots / lesson_versions JSONB. Renaming a value
// here requires a migration for live rows AND a LEGACY_BLOCK_TYPE_MAP entry so
// old historical snapshots keep resolving to a valid BlockType at read time.
export const BLOCK_TYPES = [
  'information',
  'vocabulary',
  'question',
  'poll',
  'discussion',
  'icebreaker',
  'pair_work',
  'group_work',
  'sharing',
  'word_challenge',
  'reflection',
  'flashcards',
  'writing_task',
  'quiz',
  'feedback',
  'completion',
] as const
export type BlockType = typeof BLOCK_TYPES[number]

// Legacy type values from before the block-builder rework. Old lesson_steps
// rows are migrated by supabase/migrations/002_..., but historical JSONB
// snapshots (session_lesson_snapshots, lesson_versions) are immutable and may
// still contain these — normalizeBlockType() resolves them at read time.
export const LEGACY_BLOCK_TYPE_MAP: Record<string, BlockType> = {
  pair_task: 'pair_work',
  group_task: 'group_work',
}

export function normalizeBlockType(type: string): BlockType {
  if ((BLOCK_TYPES as readonly string[]).includes(type)) return type as BlockType
  return LEGACY_BLOCK_TYPE_MAP[type] ?? 'information'
}

// Canonical English block names — these are shown in the UI as-is per product
// requirement, even though the rest of the app's interface is in Russian.
export const BLOCK_TYPE_LABELS: Record<BlockType, string> = {
  information:    'Information',
  vocabulary:     'Vocabulary',
  question:       'Question',
  poll:           'Poll',
  discussion:     'Discussion',
  icebreaker:     'Icebreaker',
  pair_work:      'Pair Work',
  group_work:     'Group Work',
  sharing:        'Sharing',
  word_challenge: 'Word Challenge',
  reflection:     'Reflection',
  flashcards:     'Flashcards',
  writing_task:   'Writing Task',
  quiz:           'Quiz',
  feedback:       'Feedback',
  completion:     'Completion',
}

export type BlockCategory = 'warmup' | 'speaking' | 'content' | 'homework'

export const BLOCK_CATEGORY_LABELS: Record<BlockCategory, string> = {
  warmup:   'Разминка и вовлечение',
  speaking: 'Говорение',
  content:  'Материал',
  homework: 'Домашнее задание и рефлексия',
}

export const BLOCK_CATEGORY: Record<BlockType, BlockCategory> = {
  icebreaker:     'warmup',
  poll:           'warmup',
  question:       'warmup',
  discussion:     'speaking',
  pair_work:      'speaking',
  group_work:     'speaking',
  sharing:        'speaking',
  word_challenge: 'speaking',
  information:    'content',
  vocabulary:     'content',
  flashcards:     'content',
  writing_task:   'homework',
  quiz:           'homework',
  reflection:     'homework',
  feedback:       'homework',
  completion:     'homework',
}

// Which lesson phases each block type is available in. Live prioritizes
// interactive blocks, but several block types are useful across phases.
export const BLOCK_TYPE_PHASES: Record<BlockType, StepPhase[]> = {
  information:    ['prepare', 'live', 'homework'],
  vocabulary:      ['prepare', 'live', 'homework'],
  question:        ['prepare', 'live', 'homework'],
  poll:            ['live', 'homework'],
  discussion:      ['live'],
  icebreaker:      ['live'],
  pair_work:       ['live'],
  group_work:      ['live'],
  sharing:         ['live'],
  word_challenge:  ['live'],
  reflection:      ['live', 'homework'],
  flashcards:      ['prepare', 'live', 'homework'],
  writing_task:    ['homework'],
  quiz:            ['homework'],
  feedback:        ['homework'],
  completion:      ['homework'],
}

// Russian one-line descriptions shown on block picker cards.
export const BLOCK_TYPE_DESCRIPTIONS: Record<BlockType, string> = {
  information:    'Текст, объяснение темы или инструкция для участников',
  vocabulary:     'Список слов с переводом и примерами',
  question:       'Вопрос для обсуждения с подсказками для ответа',
  poll:           'Быстрый опрос с вариантами ответа',
  discussion:     'Развёрнутое обсуждение темы в группе',
  icebreaker:     'Лёгкое разминочное задание в начале встречи',
  pair_work:      'Задание в случайно сформированных парах',
  group_work:     'Задание в случайно сформированных группах',
  sharing:        'Участники делятся мыслями по кругу',
  word_challenge: 'Задание на использование целевых слов',
  reflection:     'Вопросы для рефлексии по итогам встречи',
  flashcards:     'Карточки «термин — перевод» для запоминания',
  writing_task:   'Письменное задание с минимальным объёмом',
  quiz:           'Проверочный квиз с вариантами ответа',
  feedback:       'Сбор обратной связи о встрече',
  completion:     'Финальная кнопка завершения домашней работы',
}

// Block content shapes (validated by Zod on server + client)
export interface VocabWord {
  term: string
  translation: string
  example?: string
}

export interface FlashCard {
  front: string
  back: string
  example?: string
}

export interface QuizQuestion {
  question: string
  options: string[]
  correctAnswer: number
  explanation?: string
}

// ── Random pair/group assignment ──────────────────────────────
export type AssignmentType = 'pair_work' | 'group_work'

export interface GroupMemberInfo {
  participantId: string
  displayName: string
}

export interface GroupWithMembers {
  id: string
  label: string
  position: number
  members: GroupMemberInfo[]
}

export interface GroupSetWithGroups {
  id: string
  sessionId: string
  lessonStepId: string
  assignmentType: AssignmentType
  targetGroupSize: number | null
  versionNumber: number
  isActive: boolean
  createdAt: string
  groups: GroupWithMembers[]
}

// What a participant sees for their own current assignment
export interface ParticipantGroupAssignment {
  assignmentType: AssignmentType
  groupSetId: string
  versionNumber: number
  groupId: string
  groupLabel: string
  members: GroupMemberInfo[]
}

// ── Participant session token (stored in httpOnly cookie) ─────
export interface ParticipantClaims {
  participantId: string
  sessionId: string
  exp: number
}

// ── Realtime broadcast payloads ───────────────────────────────
export type BroadcastEvent =
  | { type: 'SESSION_STATUS'; status: SessionStatus; stepId?: string | null }
  | { type: 'STEP_CHANGED'; stepId: string | null }
  | { type: 'WORD_ADDED'; word: Pick<SessionWord, 'id' | 'term' | 'translation' | 'example'> }
  | { type: 'PARTICIPANT_JOINED'; displayName: string; count: number }
  | { type: 'PARTICIPANT_DISCONNECTED'; count: number }
  | { type: 'GROUPS_UPDATED'; stepId: string; groupSetId: string }

// ── API response shapes ───────────────────────────────────────
export interface ApiError {
  error: string
  details?: string
}

export interface JoinSessionResponse {
  participantId: string
  sessionId: string
  sessionTitle: string | null
}

export interface SessionStateForParticipant {
  session: Pick<Session, 'id' | 'status' | 'current_step_id' | 'title' | 'join_code'>
  participant: Pick<SessionParticipant, 'id' | 'display_name' | 'prepare_completed_at' | 'homework_completed_at'>
  snapshot: { lesson: LessonSnapshotData } | null
  words: Pick<SessionWord, 'id' | 'term' | 'translation' | 'example'>[]
  groupAssignment: ParticipantGroupAssignment | null
  // Keyed by lesson_step_id, so a reload can restore what was already answered.
  responses: Record<string, Record<string, unknown>>
}

// ── Lesson snapshot stored in session_lesson_snapshots ────────
export interface LessonSnapshotData {
  id: string
  title: string
  description: string | null
  language: string
  level: string | null
  steps: LessonStepSnapshotData[]
}

export interface LessonStepSnapshotData {
  id: string
  phase: StepPhase
  type: string
  title: string
  instructions: string
  content: Record<string, unknown>
  position: number
  is_required: boolean
}

// ── Extended types with joins ─────────────────────────────────
export interface LessonWithStepCount extends Lesson {
  step_count: number
}

export interface SessionWithLesson extends Session {
  lesson: Pick<Lesson, 'title' | 'language' | 'level'> | null
  participant_count: number
}

export interface SessionWithDetails extends Session {
  lesson: Lesson | null
  snapshot: LessonSnapshotData | null
  participants: SessionParticipant[]
  words: SessionWord[]
  events: SessionEvent[]
}
